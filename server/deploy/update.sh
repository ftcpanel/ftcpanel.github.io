#!/usr/bin/env bash
# Updates the server checkout to origin/main and rebuilds the ingest job, if main moved.
# Run nightly by ftcpanel-update.timer, or now with: sudo systemctl start ftcpanel-update
# Pass --force to rebuild even when main has not moved.
#
# Nothing needs stopping or restarting: the ingest is a oneshot started by a timer, so the next run
# simply uses the new build, and the query proxy (ftcpanel-api) restarts itself when dist/api.js changes.
# Holding the ingest lock keeps a run from starting mid-update.
set -euo pipefail
# Under systemd, "<3>" marks the line as an error in the journal.
trap 'echo "<3>update failed (line $LINENO); the previous build keeps running" >&2' ERR

APP=${FTCPANEL_APP:-/srv/ftcpanel/app}
LOCK=${FTCPANEL_LOCK:-/srv/ftcpanel/data/ingest.lock}
BRANCH=${FTCPANEL_BRANCH:-main}

cd "$APP"
git fetch --quiet origin "$BRANCH"
current=$(git rev-parse HEAD)
target=$(git rev-parse "origin/$BRANCH")
if [[ "$current" == "$target" && "${1:-}" != "--force" ]]; then
	echo "Up to date at ${current:0:7}"
	exit 0
fi

exec 9>"$LOCK"
flock --wait 900 9

echo "Updating ${current:0:7} -> ${target:0:7}"
git log --oneline "$current..$target" | head -20
git reset --hard --quiet "$target"
cd server
echo "Installing dependencies"
npm ci --no-audit --no-fund
echo "Building"
npm run build
echo "Re-exporting stats"
# Refresh the JSON from the existing database right away, so stat changes show without waiting.
FTCPANEL_DB=${FTCPANEL_DB:-/srv/ftcpanel/data/stats.db} \
FTCPANEL_OUT=${FTCPANEL_OUT:-/srv/ftcpanel/public-api/v1} \
	node --enable-source-maps dist/ingest.js --export-only
echo "Now at ${target:0:7}"
