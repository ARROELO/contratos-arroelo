#!/usr/bin/env bash
QUEUE_DIR="/tmp/espacio-outbox-queue"
END=$(( $(date +%s) + 1500 ))
mkdir -p "$QUEUE_DIR"
START=$(date +%s)

while [ "$(date +%s)" -lt "$END" ]; do
  if resp=$(curl -s -S -m 30 "http://127.0.0.1:4317/api/outbox?pdf=1" 2>/dev/null); then
    echo "$resp" | jq -c '.items[]?' 2>/dev/null | while read -r item; do
      id=$(echo "$item" | jq -r '.id')
      echo "$item" >"$QUEUE_DIR/${id}.json"
    done
  fi
  shopt -s nullglob
  files=("$QUEUE_DIR"/*.json)
  if [ "${#files[@]}" -gt 0 ]; then
    echo "WORK ${#files[@]}"
    exit 0
  fi
  sleep 20
done
echo "TIMEOUT"
exit 1