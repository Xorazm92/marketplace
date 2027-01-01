#!/usr/bin/env bash
# Deploy'dan keyingi tutun sinovi: ishlab turgan saytni tashqaridan tekshiradi, hech narsa yozmaydi.
#   bash scripts/smoke.sh https://inbola.uz
# INSECURE=1 — o'zi imzolagan sertifikatli sinov muhiti uchun.
# LOCAL_PORTS=18080:18443 — DNS o'rniga shu mashinadagi portlar (tunnel rejimi, domen hali ulanmagan).
set -uo pipefail
SITE="${1:?Manzilni bering: bash scripts/smoke.sh https://<domen>}"
SITE="${SITE%/}"
[[ "$SITE" == https://* ]] || { echo "XATO: manzil https:// bilan boshlansin" >&2; exit 2; }

CURL=(curl -sS --max-time 15)
[ "${INSECURE:-0}" = 1 ] && CURL+=(-k)
[ -z "${LOCAL_PORTS:-}" ] || CURL+=(--connect-to "${SITE#https://}:80:127.0.0.1:${LOCAL_PORTS%:*}" --connect-to "${SITE#https://}:443:127.0.0.1:${LOCAL_PORTS#*:}")
FAILED=0
check() { # <nom> <kutilgan> <haqiqiy>
  if [ "$2" = "$3" ]; then echo "  ok    $1"; else echo "  XATO  $1: kutilgan '$2', keldi '$3'"; FAILED=1; fi
}
contains() { # <nom> <matn> <qayerda>
  if [[ "$3" == *"$2"* ]]; then echo "  ok    $1"; else echo "  XATO  $1: '$2' topilmadi"; FAILED=1; fi
}
status() { "${CURL[@]}" -o /dev/null -w '%{http_code}' "$@" 2>/dev/null; }

# deploy.sh faqat backend'ni kutadi — web bir necha soniya keyin ko'tarilishi mumkin.
for _ in $(seq 1 30); do [ "$(status "$SITE/")" = 200 ] && break; sleep 2; done

echo "Tutun sinovi: $SITE"
for path in / /catalog /delivery /privacy /login /admin/login /sitemap.xml /robots.txt /api/v1/products; do
  check "$path" 200 "$(status "$SITE$path")"
done
contains "/health: baza ishlayapti" '"database":"up"' "$("${CURL[@]}" "$SITE/health")"
contains "sitemap haqiqiy domen bilan" "<loc>$SITE" "$("${CURL[@]}" "$SITE/sitemap.xml")"
contains "bo'limlar kiritilgan (seed:prod)" '"slug"' "$("${CURL[@]}" "$SITE/api/v1/category")"
check "yo'q sahifa 404" 404 "$(status "$SITE/bunday-sahifa-yoq")"
check "Swagger yopiq" 404 "$(status "$SITE/api/docs")"
check "/ready tashqariga yopiq" 404 "$(status "$SITE/ready")"
check "admin API kirishsiz yopiq" 401 "$(status "$SITE/api/v1/admin/orders")"
check "http → https" "301 $SITE/" "$("${CURL[@]}" -o /dev/null -w '%{http_code} %{redirect_url}' "http://${SITE#https://}/")"

headers="$("${CURL[@]}" -o /dev/null -D - "$SITE/" | tr '[:upper:]' '[:lower:]')"
for header in strict-transport-security content-security-policy x-frame-options; do
  contains "sarlavha $header" "$header:" "$headers"
done
contains "Payme kalitsiz so'rovni rad etadi" '"code":-32504' "$("${CURL[@]}" -X POST -H 'content-type: application/json' \
  -d '{"id":1,"method":"CheckTransaction","params":{"id":"x"}}' "$SITE/api/v1/payments/payme")"

[ "$FAILED" = 0 ] && echo "HAMMASI O'TDI" || echo "XATOLAR BOR — docs/RUNBOOK.md" >&2
exit "$FAILED"
