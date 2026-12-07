#!/usr/bin/env bash
id="$1"
result="$2"
curl -s -S -m 30 -X POST "http://127.0.0.1:4317/api/outbox" \
  -H 'Content-Type: application/json' \
  -d "{\"action\":\"done\",\"id\":\"$id\",\"result\":$result}"