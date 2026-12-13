#!/bin/bash
# Gives cloud Claude Code sessions live Firebase access for CLI and MCP tools.
# The cloud environment stores the service account base64-encoded, because its
# settings only take single-line values, while Google tooling wants a key file.
# GOOGLE_APPLICATION_CREDENTIALS is not read by the app (lib/firebase/admin-credential.ts
# uses FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY), so tests keep using the emulators.
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ] || [ -z "${FIREBASE_SERVICE_ACCOUNT_JSON:-}" ]; then
  exit 0
fi

key_dir="${HOME}/.config/studio-artemis"
key_file="${key_dir}/firebase-service-account.json"

umask 077
mkdir -p "$key_dir"

# Accept raw JSON too, in case the variable is ever stored unencoded.
if [[ "$FIREBASE_SERVICE_ACCOUNT_JSON" == "{"* ]]; then
  printf '%s' "$FIREBASE_SERVICE_ACCOUNT_JSON" > "$key_file"
elif ! printf '%s' "$FIREBASE_SERVICE_ACCOUNT_JSON" | base64 -d > "$key_file" 2>/dev/null; then
  rm -f "$key_file"
  echo "session-start: FIREBASE_SERVICE_ACCOUNT_JSON is not valid base64; skipping Firebase credentials." >&2
  exit 0
fi

if ! command -v node >/dev/null; then
  rm -f "$key_file"
  echo "session-start: node not found; skipping Firebase credentials." >&2
  exit 0
fi

if ! node -e 'const k = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); if (k.type !== "service_account") process.exit(1);' "$key_file" 2>/dev/null; then
  rm -f "$key_file"
  echo "session-start: FIREBASE_SERVICE_ACCOUNT_JSON is not a service account key; skipping Firebase credentials." >&2
  exit 0
fi

export_line="export GOOGLE_APPLICATION_CREDENTIALS=\"${key_file}\""
# The hook reruns on resume, clear and compact; don't stack duplicate lines.
if [ -n "${CLAUDE_ENV_FILE:-}" ] && ! grep -qxF "$export_line" "$CLAUDE_ENV_FILE" 2>/dev/null; then
  echo "$export_line" >> "$CLAUDE_ENV_FILE"
fi
