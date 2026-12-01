#!/usr/bin/env bash
# YOW-0014 production verification. Run after YOW-0017 deploys behind Cloudflare.
#
# Usage:
#   BASE_URL=https://example.com \
#   CDN_ASSET_URL=https://cdn.example.com/listings/example-1600.avif \
#   TILES_URL=https://tiles.example.com/vietnam-2026-11.pmtiles \
#   bash scripts/verify-production.sh
set -euo pipefail

BASE_URL="${BASE_URL:?Set BASE_URL, e.g. https://example.com}"
CDN_ASSET_URL="${CDN_ASSET_URL:-}"
TILES_URL="${TILES_URL:-}"

failures=0

pass() { printf 'PASS  %s\n' "$1"; }
fail() {
  printf 'FAIL  %s\n' "$1"
  failures=$((failures + 1))
}

headers="$(curl -sS -D - -o /dev/null "$BASE_URL/vi/buy")"
cache_headers="$(curl -sS -D - -o /dev/null "$BASE_URL/vi/buy" || true)"

if grep -qi '^strict-transport-security:' <<<"$headers"; then
  pass "HSTS present"
else
  fail "HSTS missing"
fi

if grep -qi '^content-security-policy:' <<<"$headers"; then
  pass "Content-Security-Policy present"
else
  fail "Content-Security-Policy missing"
fi

if grep -qi '^x-content-type-options: *nosniff' <<<"$headers"; then
  pass "X-Content-Type-Options present"
else
  fail "X-Content-Type-Options missing"
fi

if grep -qi '^x-powered-by:' <<<"$headers"; then
  fail "X-Powered-By leaked"
else
  pass "X-Powered-By disabled"
fi

if grep -qi '^cf-cache-status:' <<<"$headers"; then
  status="$(grep -i '^cf-cache-status:' <<<"$headers" | tr -d '\r' | awk '{print $2}')"
  pass "Cloudflare cache header present ($status)"
else
  fail "cf-cache-status missing (is the request going through Cloudflare?)"
fi

if grep -qi '^cf-cache-status: *hit' <<<"$cache_headers"; then
  pass "Repeat /vi/buy request is a cache HIT"
else
  fail "Repeat /vi/buy request is not a cache HIT yet (check cache rules)"
fi

if curl -sS -o /dev/null -w '%{http_code}' "$BASE_URL/vi/buy?beds=2" | grep -q '^200$'; then
  pass "Filtered /vi/buy?beds=2 responds 200"
else
  fail "Filtered /vi/buy?beds=2 did not return 200"
fi

home_html="$(mktemp)"
buy_html="$(mktemp)"
trap 'rm -f "$home_html" "$buy_html"' EXIT

curl -sS "$BASE_URL/vi" -o "$home_html"
curl -sS "$BASE_URL/vi/buy" -o "$buy_html"

if grep -q '/_next/image' "$home_html"; then
  fail "Home HTML references /_next/image (custom loader missing)"
else
  pass "Home HTML makes no /_next/image requests"
fi

if grep -q '/_next/image' "$buy_html"; then
  fail "Results HTML references /_next/image (custom loader missing)"
else
  pass "Results HTML makes no /_next/image requests"
fi

admin_headers="$(curl -sS -D - -o /dev/null "$BASE_URL/admin" || true)"
if grep -qi '^cache-control:.*no-store' <<<"$admin_headers"; then
  pass "/admin bypasses the cache"
else
  fail "/admin does not send no-store (configure YOW-0015 auth before launch)"
fi

if grep -qi '^x-robots-tag:.*noindex' <<<"$admin_headers"; then
  pass "/admin is noindex"
else
  fail "/admin is missing X-Robots-Tag: noindex"
fi

if [[ -n "$CDN_ASSET_URL" ]]; then
  cdn_headers="$(curl -sS -D - -o /dev/null "$CDN_ASSET_URL" || true)"

  if grep -qi '^cache-control:.*immutable' <<<"$cdn_headers"; then
    pass "CDN asset has immutable caching"
  else
    fail "CDN asset is missing immutable Cache-Control metadata"
  fi

  if grep -qi 'content-type: *image/avif' <<<"$cdn_headers"; then
    pass "CDN asset is AVIF"
  else
    fail "CDN asset is not served as AVIF"
  fi
else
  printf 'SKIP  CDN_ASSET_URL not set\n'
fi

if [[ -n "$TILES_URL" ]]; then
  range_status="$(curl -sS -o /dev/null -w '%{http_code}' -H 'Range: bytes=0-1' "$TILES_URL" || true)"

  if [[ "$range_status" == "206" ]]; then
    pass "Tiles support HTTP range requests (206)"
  else
    fail "Tiles returned $range_status for a Range request"
  fi

  range_headers="$(curl -sS -D - -o /dev/null -H 'Range: bytes=0-1' -H "Origin: $BASE_URL" "$TILES_URL" || true)"
  if grep -qi '^access-control-allow-origin:' <<<"$range_headers"; then
    pass "Tiles CORS header present"
  else
    fail "Tiles CORS header missing"
  fi
else
  printf 'SKIP  TILES_URL not set\n'
fi

if [[ -d .next ]]; then
  if grep -RIl "r2.dev" .next >/dev/null 2>&1; then
    fail "r2.dev URL found in the build output"
  else
    pass "No r2.dev URLs in the build output"
  fi
fi

if [[ "$failures" -gt 0 ]]; then
  printf '\n%d check(s) failed.\n' "$failures"
  exit 1
fi

printf '\nAll checks passed.\n'
