#!/usr/bin/env bash
# Poll outbox API for ~25 minutes; enqueue pending items for the agent.
QUEUE_DIR="/tmp/espacio-outbox-queue"
LOG="/tmp/espacio-outbox-poller.log"
END=$(( $(date +%s) + 1500 ))
mkdir -p "$QUEUE_DIR"
: > "$LOG"

while [ "$(date +%s)" -lt "$END" ]; do
  if ! resp=$(curl -s -S -m 30 "http://127.0.0.1:4317/api/outbox?pdf=1" 2>>"$LOG"); then
    echo "$(date -Iseconds) API_DOWN" >>"$LOG"
    sleep 20
    continue
  fi
  count=$(echo "$resp" | jq -r '.items | length' 2>/dev/null || echo 0)
  if [ "$count" != "0" ] && [ -n "$count" ]; then
    echo "$resp" | jq -c '.items[]' | while read -r item; do
      id=$(echo "$item" | jq -r '.id')
      marker="$QUEUE_DIR/${id}.json"
      if [ ! -f "$marker" ]; then
        echo "$item" >"$marker"
        echo "$(date -Iseconds) ENQUEUED $id" >>"$LOG"
      fi
    done
  fi
  sleep 20
done
echo "$(date -Iseconds) POLLER_DONE" >>"$LOG"