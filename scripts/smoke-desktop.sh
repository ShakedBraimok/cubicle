#!/usr/bin/env bash
# Launch test for the desktop app: starts it, waits, checks that it is still
# running with a Cubicle window, and saves a screenshot.
# Linux only. Run inside a display, for example:  xvfb-run scripts/smoke-desktop.sh src-tauri/target/debug/cubicle
set -u
BIN=${1:-src-tauri/target/debug/cubicle}
SHOT=${2:-smoke.png}
"$BIN" > smoke.log 2>&1 &
PID=$!
for i in $(seq 1 30); do
  sleep 1
  if ! kill -0 "$PID" 2>/dev/null; then echo "The app exited after ${i}s:"; cat smoke.log; exit 1; fi
  if xdotool search --name '^Cubicle$' >/dev/null 2>&1; then break; fi
done
sleep 4
if ! kill -0 "$PID" 2>/dev/null; then echo "The app exited:"; cat smoke.log; exit 1; fi
if ! xdotool search --name '^Cubicle$' >/dev/null 2>&1; then echo "No Cubicle window appeared"; kill "$PID"; exit 1; fi
import -window root "$SHOT" || true
kill "$PID"
echo "The desktop app started and showed its window."
