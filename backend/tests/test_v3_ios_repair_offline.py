"""Offline regression tests for the V3 iOS diagnostics repair (no network, no DB)."""
import importlib
import os
import sys

import httpx
import openai
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))


def load_server(cors):
    os.environ.setdefault("MONGO_URL", "mongodb://127.0.0.1:1")
    os.environ.setdefault("DB_NAME", "offline_test")
    os.environ.setdefault("JWT_SECRET", "offline-test-only")
    if cors is None:
        os.environ.pop("CORS_ORIGINS", None)
    else:
        os.environ["CORS_ORIGINS"] = cors
    import server
    return importlib.reload(server)


def preflight(srv, origin):
    c = TestClient(srv.app)
    return c.options("/api/health", headers={"Origin": origin, "Access-Control-Request-Method": "POST",
                                             "Access-Control-Request-Headers": "authorization,content-type"})


@pytest.mark.parametrize("cors", [None, "https://app.example.com"])
def test_ios_origin_allowed(cors):
    r = preflight(load_server(cors), "capacitor://localhost")
    assert r.status_code == 200
    assert r.headers.get("access-control-allow-origin") in ("*", "capacitor://localhost")


def test_unlisted_origin_still_rejected_with_explicit_list():
    r = preflight(load_server("https://app.example.com"), "https://evil.example")
    assert "access-control-allow-origin" not in r.headers


def _err(cls, status, msg="x"):
    req = httpx.Request("POST", "https://api.openai.com/v1/chat/completions")
    return cls(msg, response=httpx.Response(status, request=req), body=None)


def test_classify_llm_error():
    srv = load_server(None)
    assert srv.classify_llm_error(_err(openai.AuthenticationError, 401)) == "auth"
    assert srv.classify_llm_error(_err(openai.RateLimitError, 429)) == "rate_limit"
    assert srv.classify_llm_error(_err(openai.NotFoundError, 404)) == "model_unavailable"
    assert srv.classify_llm_error(_err(openai.BadRequestError, 400, "The model foo does not exist")) == "model_unavailable"
    assert srv.classify_llm_error(RuntimeError("boom")) == "unknown"
    for k in ("auth", "rate_limit", "model_unavailable", "timeout", "unknown"):
        assert k in srv.LLM_ERROR_MESSAGES


def test_model_list_only_contains_default_and_no_unverified_ids():
    srv = load_server(None)
    assert srv.DEFAULT_MODEL in srv.ALLOWED_MODEL_IDS
    assert "gpt-5.6-terra" not in srv.ALLOWED_MODEL_IDS
