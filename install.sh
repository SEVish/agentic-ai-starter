#!/usr/bin/env bash
# Installs agentic-ai-starter. Usage:
#   curl -fsSL https://raw.githubusercontent.com/SEVish/agentic-ai-starter/main/install.sh | bash
# Optional: INSTALL_DIR=~/apps/agent REPO_REF=v1.0.0 bash install.sh
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/SEVish/agentic-ai-starter.git}"
REPO_REF="${REPO_REF:-main}"          # branch or tag; pin a tag for teams
INSTALL_DIR="${INSTALL_DIR:-$HOME/agentic-ai-starter}"

die() { echo "ERROR: $*" >&2; exit 1; }

command -v git  >/dev/null || die "git is not installed. Install it from https://git-scm.com"
command -v node >/dev/null || die "Node.js is not installed. Install Node 20+ from https://nodejs.org"
command -v npm  >/dev/null || die "npm is not installed (it ships with Node.js)."
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 20 ] || die "Node 20+ required, found $(node -v)."

if [ -d "$INSTALL_DIR/.git" ]; then
  echo "Updating existing install in $INSTALL_DIR"
  git -C "$INSTALL_DIR" fetch --depth 1 origin "$REPO_REF"
  git -C "$INSTALL_DIR" checkout -q FETCH_HEAD
else
  [ -e "$INSTALL_DIR" ] && die "$INSTALL_DIR exists and is not a git checkout. Set INSTALL_DIR to another path."
  echo "Cloning into $INSTALL_DIR"
  git clone --depth 1 --branch "$REPO_REF" "$REPO_URL" "$INSTALL_DIR"
fi

cd "$INSTALL_DIR"
npm ci --no-audit --no-fund

# Never overwrite an existing .env: it holds the team's key.
if [ ! -f .env ]; then
  cp .env.example .env
  KEY="${OPENAI_API_KEY:-}"
  if [ -z "$KEY" ] && [ -r /dev/tty ]; then
    read -rsp "Enter your OpenAI API key (leave blank to add later): " KEY < /dev/tty; echo
  fi
  # Replace the whole line so no key from the example file survives.
  grep -v '^OPENAI_API_KEY=' .env > .env.tmp && mv .env.tmp .env
  echo "OPENAI_API_KEY=$KEY" >> .env
  chmod 600 .env
  [ -n "$KEY" ] || echo "NOTE: add OPENAI_API_KEY to $INSTALL_DIR/.env before starting."
fi

echo
echo "Installed. To run:"
echo "  cd \"$INSTALL_DIR\" && npm start"
echo "Then open http://localhost:3000 (or the PORT set in .env)"
