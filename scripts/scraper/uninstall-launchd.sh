#!/bin/bash
# Remove the daily Facebook scraper launchd agent (YOW-0026).
set -euo pipefail

PLIST="$HOME/Library/LaunchAgents/com.yowrealty.scraper.plist"

launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true
rm -f "$PLIST"

echo "Removed $PLIST"
