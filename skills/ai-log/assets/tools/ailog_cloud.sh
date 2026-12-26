#!/bin/sh
# Switches on the automatic AI log upload in one thread of a Claude project in the cloud. Run it once in the thread:
#   R=/home/user/{{REPO_NAME}}; git -C $R fetch -q origin main && git -C $R show origin/main:tools/ailog_cloud.sh | sh
# It prints what goes up and switches nothing on. After the member's yes, the same line ending in: | sh -s -- --agreed
# (Threads listed in conversations/sources.js need no second run: their member chose them there.)
# The new messages then go up after each answer, without AI. The whole guide: conversations/FOR-LLM.md, section F.
# The scripts are copied out of the repository's main branch, so the thread's branch and working files stay as they are.
# {{REPO_NAME}}: the name part of {{REPO}} (owner/name); a cloud environment clones it to /home/user/<name>.
# Off again: node ~/.config/{{PAGES_PROJECT}}-ai-log/app/tools/ailog_push.mjs off
set -e
[ "$CLAUDE_CODE_REMOTE" = true ] || { echo "only in a cloud thread"; exit 1; }
repo=${AILOG_REPO:-/home/user/{{REPO_NAME}}}
ref=${AILOG_REF:-origin/main}
app=$HOME/.config/{{PAGES_PROJECT}}-ai-log/app
rm -rf "$app"
mkdir -p "$app"
git -C "$repo" archive "$ref" tools/ailog_push.mjs tools/ailog_read.mjs site/js/ailog-parse.js conversations/sources.js | tar -x -C "$app"
node "$app/tools/ailog_push.mjs" on --tool cloud "$@"
