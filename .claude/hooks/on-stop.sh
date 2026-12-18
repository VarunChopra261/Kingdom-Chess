#!/bin/bash
# Stop hook: Claude may only finish when scripts/check.sh passes.
# Exit 0 lets Claude stop. Exit 2 sends the failures back to Claude.
# After three failed tries in one session it lets Claude stop, so an impossible check can't loop forever.
cd "$CLAUDE_PROJECT_DIR" || exit 2
id=$(sed -n 's/.*"session_id" *: *"\([^"]*\)".*/\1/p' | head -1)
tries="${TMPDIR:-/tmp}/fourfold-stop-${id:-none}"

if out=$(bash scripts/check.sh 2>&1); then rm -f "$tries"; exit 0; fi

n=$(( $(cat "$tries" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$tries"
if [ "$n" -ge 3 ]; then
  echo "Checks still fail after 3 tries. Stopping: tell the user what is failing." >&2
  echo "$out" | tail -20 >&2
  exit 0
fi
echo "$out" | tail -40 >&2
echo "Checks failed (try $n of 3). Fix them before finishing." >&2
exit 2
