"""Squawk King IA - Billing / Stripe subscription regression tests.

Covers:
- GET /api/billing/plans (monthly/annual full-access plans, trial_days=7)
- GET /api/billing/status for fresh user (trial), admin (full), and after DB backdate (paywall)
- POST /api/sessions/{id}/message returns 402 for expired trial (paywall detail text)
- POST /api/payments/checkout returns a real Stripe Checkout URL (checkout.stripe.com)
- GET /api/payments/status/{session_id} returns pending/paid shape
- Active full subscriber remains unlimited
- /payment/cancel is a frontend route (no backend endpoint) — skipped here.
"""
import os
import re
import time
import uuid
import json
import requests
import pytest
from datetime import datetime, timedelta, timezone
from pymongo import MongoClient
from bson import ObjectId

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

DEMO_EMAIL = os.environ["DEMO_EMAIL"]
DEMO_PASSWORD = os.environ["DEMO_PASSWORD"]

MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "test_database")

mongo = MongoClient(MONGO_URL)
db = mongo[DB_NAME]


# --- session helpers --------------------------------------------------------
@pytest.fixture(scope="module")
def http():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def admin_token(http):
    r = http.post(f"{API}/auth/login",
                  json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()["token"]


def _register(http, email, password="pass1234"):
    r = http.post(f"{API}/auth/register",
                  json={"email": email, "password": password, "name": "TestUser"})
    assert r.status_code == 200, r.text
    return r.json()["token"]


# --- 1. /billing/plans public ------------------------------------------------
def test_plans_public_shape(http):
    r = http.get(f"{API}/billing/plans")
    assert r.status_code == 200
    body = r.json()
    assert body["trial_days"] == 7
    plans = body["plans"]
    assert len(plans) == 2
    by_key = {p["lookup_key"]: p for p in plans}
    assert by_key["sk_full_monthly"]["price"] == 19
    assert by_key["sk_full_monthly"]["period"] == "month"
    assert by_key["sk_full_annual"]["price"] == 190
    assert by_key["sk_full_annual"]["period"] == "year"
    assert all(p["tier"] == "full" and p["tokens"] is None for p in plans)


# --- 2. Admin billing status is full ----------------------------------------
def test_admin_billing_full(http, admin_token):
    r = http.get(f"{API}/billing/status",
                 headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 200
    st = r.json()
    assert st["plan"] == "full"
    assert st["allowed"] is True
    assert st["status"] == "active"


# --- 3. Fresh user is trial + allowed ---------------------------------------
def test_new_user_trial_status_and_can_chat(http):
    email = f"trial_{uuid.uuid4().hex[:8]}@example.com"
    tok = _register(http, email)
    r = http.get(f"{API}/billing/status", headers={"Authorization": f"Bearer {tok}"})
    assert r.status_code == 200
    st = r.json()
    assert st["plan"] == "trial"
    assert st["trial_active"] is True
    assert st["allowed"] is True
    assert 1 <= st["trial_days_left"] <= 7
    # can send a chat message (no paywall)
    sess = http.post(f"{API}/sessions", json={"title": "TEST_billing_trial"},
                     headers={"Authorization": f"Bearer {tok}"})
    assert sess.status_code == 200
    sid = sess.json()["id"]
    with requests.post(f"{API}/sessions/{sid}/message",
                       headers={"Authorization": f"Bearer {tok}",
                                "Content-Type": "application/json"},
                       json={"text": "quick ping"},
                       stream=True, timeout=60) as r2:
        assert r2.status_code == 200, r2.text
        # consume a bit
        chunks = 0
        for _ in r2.iter_lines():
            chunks += 1
            if chunks > 5:
                break
    # cleanup
    http.delete(f"{API}/sessions/{sid}", headers={"Authorization": f"Bearer {tok}"})
    db.users.delete_one({"email": email})


# --- 4. Paywall: expired trial => 402 ----------------------------------------
def test_expired_trial_returns_402(http):
    email = f"exp_{uuid.uuid4().hex[:8]}@example.com"
    tok = _register(http, email)
    # backdate created_at beyond the seven-day trial
    past = (datetime.now(timezone.utc) - timedelta(days=8)).isoformat()
    db.users.update_one({"email": email}, {"$set": {"created_at": past}})
    # billing_status should now show expired
    st = http.get(f"{API}/billing/status", headers={"Authorization": f"Bearer {tok}"}).json()
    assert st["plan"] == "none"
    assert st["allowed"] is False
    # message returns 402
    sess = http.post(f"{API}/sessions", json={"title": "TEST_paywall"},
                     headers={"Authorization": f"Bearer {tok}"})
    sid = sess.json()["id"]
    r = requests.post(f"{API}/sessions/{sid}/message",
                      headers={"Authorization": f"Bearer {tok}",
                               "Content-Type": "application/json"},
                      json={"text": "will this work?"},
                      timeout=30)
    assert r.status_code == 402, f"expected 402 got {r.status_code}: {r.text}"
    body = r.json()
    detail = body.get("detail", "")
    assert "free trial has ended" in detail.lower(), detail
    # cleanup
    http.delete(f"{API}/sessions/{sid}", headers={"Authorization": f"Bearer {tok}"})
    db.users.delete_one({"email": email})


# --- 5. Full subscriber has unlimited access --------------------------------
def test_full_subscriber_is_allowed(http):
    email = f"full_{uuid.uuid4().hex[:8]}@example.com"
    tok = _register(http, email)
    # simulate the active full-access subscription
    now = datetime.now(timezone.utc).isoformat()
    db.users.update_one({"email": email},
                        {"$set": {"tier": "full", "subscription_status": "active",
                                  "tokens_used": 0, "period_start": now}})
    st = http.get(f"{API}/billing/status", headers={"Authorization": f"Bearer {tok}"}).json()
    assert st["plan"] == "full"
    assert st["allowed"] is True
    assert st["remaining"] is None
    db.users.delete_one({"email": email})


# --- 6. Checkout returns real Stripe Checkout URL ---------------------------
@pytest.mark.parametrize("lookup", ["sk_full_monthly", "sk_full_annual"])
def test_checkout_creates_real_stripe_session(http, lookup):
    email = f"ck_{uuid.uuid4().hex[:8]}@example.com"
    tok = _register(http, email)
    r = http.post(f"{API}/payments/checkout",
                  json={"lookup_key": lookup, "origin_url": BASE_URL},
                  headers={"Authorization": f"Bearer {tok}"})
    assert r.status_code == 200, r.text
    body = r.json()
    url = body["checkout_url"]
    sid = body["session_id"]
    assert url.startswith("https://checkout.stripe.com/"), url
    assert sid.startswith("cs_"), sid
    # status endpoint should return pending shape
    st = http.get(f"{API}/payments/status/{sid}",
                  headers={"Authorization": f"Bearer {tok}"})
    assert st.status_code == 200
    j = st.json()
    assert j["session_id"] == sid
    assert j["payment_status"] in ("pending", "paid", "unpaid", "no_payment_required")
    db.users.delete_one({"email": email})


# --- 7. Unknown plan lookup returns 400 -------------------------------------
def test_checkout_unknown_lookup_400(http, admin_token):
    r = http.post(f"{API}/payments/checkout",
                  json={"lookup_key": "sk_bogus", "origin_url": BASE_URL},
                  headers={"Authorization": f"Bearer {admin_token}"})
    assert r.status_code == 400


# --- 8. Checkout requires auth ----------------------------------------------
def test_checkout_requires_auth(http):
    r = http.post(f"{API}/payments/checkout",
                  json={"lookup_key": "sk_full_monthly", "origin_url": BASE_URL})
    assert r.status_code == 401
