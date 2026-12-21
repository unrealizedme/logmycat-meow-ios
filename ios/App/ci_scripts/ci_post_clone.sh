#!/bin/sh
# Apple Xcode Cloud post-clone script for LogMyCat-meow! (Capacitor 8 + SPM)
# Runs automatically on Apple's Xcode Cloud servers right after cloning GitHub repo.
set -euo pipefail

echo "=== LogMyCat-meow! Xcode Cloud ci_post_clone.sh ==="

# Ensure Homebrew is on PATH (Apple Silicon & Intel macOS runners)
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

# Install Node.js if not preinstalled on the Xcode Cloud runner
if ! command -v node >/dev/null 2>&1; then
  echo "Installing Node.js via Homebrew..."
  brew install node@22
  export PATH="/opt/homebrew/opt/node@22/bin:/usr/local/opt/node@22/bin:$PATH"
fi

echo "Node version: $(node -v)"
echo "NPM version: $(npm -v)"

# Move to repository root (CI_PRIMARY_REPOSITORY_PATH is set by Xcode Cloud)
REPO_ROOT="${CI_PRIMARY_REPOSITORY_PATH:-$(cd "$(dirname "$0")/../../.." && pwd)}"
cd "$REPO_ROOT"

echo "Installing npm dependencies..."
npm ci

echo "Building offline web assets + Tailwind CSS..."
npm run build

echo "Syncing Capacitor iOS project (Swift Package Manager)..."
npx cap sync ios

echo "=== ci_post_clone.sh completed cleanly ==="
