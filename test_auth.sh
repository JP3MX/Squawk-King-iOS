#!/bin/bash
set -e
cd /home/user/workspace/jp3aviation

# Kill any prior server
kill $(lsof -ti:5000) 2>/dev/null || true
sleep 1

# Start server
node dist/index.cjs &
SERVER_PID=$!
echo "Server PID: $SERVER_PID"

# Wait for server to be ready
for i in $(seq 1 15); do
  if curl -s http://localhost:5000/api/auth/me > /dev/null 2>&1; then
    echo "Server ready after ${i}s"
    break
  fi
  sleep 1
done

BASE="http://localhost:5000"
PASS=0
FAIL=0

check() {
  local name="$1"
  local expected="$2"
  local actual="$3"
  if echo "$actual" | grep -q "$expected"; then
    echo "✓ $name"
    PASS=$((PASS+1))
  else
    echo "✗ $name — expected '$expected', got: $actual"
    FAIL=$((FAIL+1))
  fi
}

echo ""
echo "=== AUTH ACCEPTANCE TESTS ==="

# T1: Register new user
REG=$(curl -s -c /tmp/ck1.txt -X POST "$BASE/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"newpilot@test.com","password":"Pass123!","name":"New Pilot"}')
check "T1: Register new user" '"email"' "$REG"

# T2: /api/auth/me while logged in
ME=$(curl -s -b /tmp/ck1.txt "$BASE/api/auth/me")
check "T2: /api/auth/me returns user" '"email":"newpilot@test.com"' "$ME"

# T3: Protected logbook accessible when authenticated
LOGBOOK=$(curl -s -b /tmp/ck1.txt "$BASE/api/logbook")
check "T3: Logbook accessible when logged in" '\[' "$LOGBOOK"

# T4: Add a logbook entry
ADD=$(curl -s -b /tmp/ck1.txt -X POST "$BASE/api/logbook" \
  -H "Content-Type: application/json" \
  -d '{"tailNumber":"N12345","aircraftType":"Cessna 172","date":"2026-06-21","entryType":"inspection","system":"engine","workPerformed":"Annual inspection completed","laborHours":4,"mechanicName":"New Pilot"}')
check "T4: Add logbook entry" '"id"' "$ADD"
ENTRY_ID=$(echo "$ADD" | grep -o '"id":[0-9]*' | head -1 | grep -o '[0-9]*')

# T5: Logbook now has the entry
LOGBOOK2=$(curl -s -b /tmp/ck1.txt "$BASE/api/logbook")
check "T5: Logbook entry persists" 'N12345' "$LOGBOOK2"

# T6: Logout
LOGOUT=$(curl -s -b /tmp/ck1.txt -c /tmp/ck1.txt -X POST "$BASE/api/auth/logout")
check "T6: Logout succeeds" 'ok\|success\|message' "$LOGOUT"

# T7: /api/auth/me after logout should be 401
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b /tmp/ck1.txt "$BASE/api/auth/me")
check "T7: /api/auth/me 401 after logout" '401' "$STATUS"

# T8: Logbook blocked after logout
BLOCKED=$(curl -s -o /dev/null -w "%{http_code}" -b /tmp/ck1.txt "$BASE/api/logbook")
check "T8: Logbook 401 after logout" '401' "$BLOCKED"

# T9: Login with correct credentials
LOGIN=$(curl -s -c /tmp/ck2.txt -X POST "$BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"newpilot@test.com","password":"Pass123!"}')
check "T9: Login correct credentials" '"email":"newpilot@test.com"' "$LOGIN"

# T10: /api/auth/me after re-login
ME2=$(curl -s -b /tmp/ck2.txt "$BASE/api/auth/me")
check "T10: /api/auth/me returns user after re-login" 'newpilot@test.com' "$ME2"

# T11: Logbook entries scoped to user (not empty, and has our entry)
LOGBOOK3=$(curl -s -b /tmp/ck2.txt "$BASE/api/logbook")
check "T11: Logbook entries scoped to user after re-login" 'N12345' "$LOGBOOK3"

# T12: Wrong password fails
WRONG=$(curl -s -X POST "$BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"newpilot@test.com","password":"WrongPassword999"}')
check "T12: Wrong password rejected" 'Invalid\|invalid\|error\|Error\|Unauthorized\|401' "$WRONG"

# T13: Duplicate email registration fails
DUP=$(curl -s -X POST "$BASE/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"newpilot@test.com","password":"Pass123!","name":"Dupe"}')
check "T13: Duplicate email rejected" 'error\|Error\|exists\|conflict' "$DUP"

# T14: Second user can't see first user's entries
REG2=$(curl -s -c /tmp/ck3.txt -X POST "$BASE/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"pilot2@test.com","password":"Pass123!","name":"Pilot Two"}')
check "T14a: Register second user" '"email"' "$REG2"

LOGBOOK_U2=$(curl -s -b /tmp/ck3.txt "$BASE/api/logbook")
if echo "$LOGBOOK_U2" | grep -q 'N12345'; then
  echo "✗ T14b: User isolation FAILED — second user sees first user's entries"
  FAIL=$((FAIL+1))
else
  echo "✓ T14b: User isolation PASSED — second user sees no entries from user 1"
  PASS=$((PASS+1))
fi

echo ""
echo "=== RESULTS: $PASS passed, $FAIL failed ==="

# Cleanup test users from DB (optional)
kill $SERVER_PID 2>/dev/null
