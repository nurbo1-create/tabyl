#!/usr/bin/env bash
# Retry dependency/browser downloads. Keep the original output and final exit status.
set -u

max_attempts=3
for ((attempt = 1; attempt <= max_attempts; attempt++)); do
  echo "Download step: attempt ${attempt}/${max_attempts}: $*"
  if "$@"; then
    echo "Download step succeeded on attempt ${attempt}/${max_attempts}."
    exit 0
  else
    status=$?
  fi

  echo "Download step failed with exit code ${status} on attempt ${attempt}/${max_attempts}." >&2
  if ((attempt == max_attempts)); then
    echo "All download attempts failed; see the command output above for diagnostics." >&2
    exit "$status"
  fi

  delay=$((attempt * 5))
  echo "Retrying in ${delay} seconds (possible network or registry failure)." >&2
  sleep "$delay"
done
