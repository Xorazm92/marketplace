#!/usr/bin/env bash
# Prod deploy: zaxira → build → migratsiya → ishga tushirish → tekshirish.
#   bash scripts/deploy.sh
# Muvaffaqiyatsiz bo'lsa: kod `git checkout <oldingi-commit>` bilan qaytariladi va
# skript qayta ishga tushiriladi; migratsiya faqat oldinga yuradi (docs/DEPLOYMENT.md, Rollback).
set -euo pipefail
cd "$(dirname "$0")/.."

# Standart: .env.prod va docker-compose.prod.yml. Sinov uchun (staging, lokal) almashtirish mumkin:
#   ENV_FILE=/yo'l/env COMPOSE_OVERRIDE=/yo'l/override.yml COMPOSE_PROJECT_NAME=nom bash scripts/...
ENV_FILE="${ENV_FILE:-.env.prod}"
export ENV_FILE
# Tunnel rejimida override nomi .env.prod da turadi: unutilib, 80/443 portga urinib saytni to'xtatib qo'ymasin.
COMPOSE_OVERRIDE="${COMPOSE_OVERRIDE-$(sed -n "s/^COMPOSE_OVERRIDE='\(.*\)'$/\1/p" "$ENV_FILE" 2>/dev/null || true)}"
COMPOSE="docker compose -f docker-compose.prod.yml${COMPOSE_OVERRIDE:+ -f $COMPOSE_OVERRIDE} --env-file $ENV_FILE"
[ -f "$ENV_FILE" ] || { echo "XATO: $ENV_FILE yo'q (namuna: .env.prod.example)" >&2; exit 1; }

echo "== 1/5 Zaxira"
# "Postgres ishlamayapti" hali birinchi deploy degani emas: baza to'xtab qolgan yoki `down` qilingan bo'lsa,
# migratsiya zaxirasiz ketardi. Birinchi deploy belgisi — baza volume'i yo'qligi.
project="$($COMPOSE config | awk '/^name:/ { print $2 }')"
volumes="$(docker volume ls -q)"
if $COMPOSE ps --status running postgres | grep -q postgres; then
  bash scripts/backup.sh
elif grep -qx "${project}_pgdata" <<<"$volumes"; then
  echo "postgres to'xtagan, bazasi bor — zaxira uchun ishga tushiriladi"
  $COMPOSE up -d --wait postgres || {
    echo "XATO: baza ko'tarilmadi, zaxirasiz deploy qilinmaydi. Log: $COMPOSE logs --tail=50 postgres" >&2
    exit 1
  }
  bash scripts/backup.sh
else
  echo "baza hali yo'q — birinchi deploy, zaxira kerak emas"
fi

echo "== 2/5 Build ($(git rev-parse --short HEAD))"
$COMPOSE build backend web

echo "== 3/5 Migratsiya"
$COMPOSE up -d postgres
$COMPOSE run --rm backend npx prisma migrate deploy

echo "== 4/5 Ishga tushirish"
$COMPOSE up -d backend web
# nginx sozlamasi bind mount: fayl o'zgarganini compose sezmaydi, eski sozlama bilan ishlayverardi.
$COMPOSE up -d --force-recreate --no-deps nginx

echo "== 5/5 Tekshirish"
for i in $(seq 1 30); do
  if $COMPOSE exec -T backend node -e "fetch('http://127.0.0.1:4000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
    echo "Tayyor: backend sog'lom"
    $COMPOSE ps
    exit 0
  fi
  sleep 2
done
echo "XATO: backend 60 soniyada sog'lom holatga kelmadi. Log: $COMPOSE logs --tail=100 backend" >&2
exit 1
