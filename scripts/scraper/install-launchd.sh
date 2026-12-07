#!/bin/bash
# Install the daily Facebook scraper as a launchd agent (YOW-0026).
#
#   npm run scrape:install
#   launchctl kickstart -k gui/$(id -u)/com.yowrealty.scraper   # run now
#   launchctl print gui/$(id -u)/com.yowrealty.scraper          # inspect
#
# Runs at 06:00 local time from the repo checkout. If the Mac is asleep at
# 06:00, launchd runs the job when the machine wakes.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
PLIST="$HOME/Library/LaunchAgents/com.yowrealty.scraper.plist"
LOG_DIR="$HOME/Library/Logs"
NPM_BIN="$(command -v npm)"
NODE_BIN_DIR="$(dirname "$(command -v node)")"

mkdir -p "$HOME/Library/LaunchAgents" "$LOG_DIR"

cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.yowrealty.scraper</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>-lc</string>
    <string>cd "$REPO_DIR" &amp;&amp; "$NPM_BIN" run scrape</string>
  </array>
  <key>WorkingDirectory</key>
  <string>$REPO_DIR</string>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key>
    <integer>6</integer>
    <key>Minute</key>
    <integer>0</integer>
  </dict>
  <key>RunAtLoad</key>
  <false/>
  <key>StandardOutPath</key>
  <string>$LOG_DIR/yowrealty-scraper.log</string>
  <key>StandardErrorPath</key>
  <string>$LOG_DIR/yowrealty-scraper.err.log</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>$NODE_BIN_DIR:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
    <!-- Set SCRAPER_HEADLESS to false only if Facebook blocks headless runs. -->
    <key>SCRAPER_HEADLESS</key>
    <string>true</string>
  </dict>
</dict>
</plist>
EOF

launchctl bootout "gui/$(id -u)" "$PLIST" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
launchctl enable "gui/$(id -u)/com.yowrealty.scraper"

echo "Installed $PLIST"
echo "It will run daily at 06:00. Run it now with:"
echo "  launchctl kickstart -k gui/$(id -u)/com.yowrealty.scraper"
echo "Logs:"
echo "  $LOG_DIR/yowrealty-scraper.log"
echo "  $LOG_DIR/yowrealty-scraper.err.log"
