#!/bin/bash
# Start server and keep it running
cd /home/user/workspace/jp3aviation

# Kill any existing
kill $(cat /tmp/server.pid 2>/dev/null) 2>/dev/null || true
lsof -ti:5000 | xargs kill -9 2>/dev/null || true
sleep 1

# Start with nohup, disown
nohup node dist/index.cjs > /tmp/sq_server.log 2>&1 &
SERVER_PID=$!
disown $SERVER_PID
echo $SERVER_PID > /tmp/server.pid
echo "Server started PID=$SERVER_PID"

# Wait for ready
for i in $(seq 1 15); do
  sleep 1
  if curl -sf http://localhost:5000/api/auth/me > /dev/null 2>&1; then
    echo "Server ready after ${i}s"
    break
  fi
done

curl -s http://localhost:5000/api/auth/me
echo ""
echo "Server is running"
