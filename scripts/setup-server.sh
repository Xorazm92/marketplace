#!/usr/bin/env bash
# Toza Ubuntu 22.04/24.04 serverni noldan ishlab turgan do'konga aylantiradi:
# Docker → .env.prod → TLS sertifikat → deploy → hududlar va admin → cron → tekshirish.
#
#   sudo mkdir -p /opt/inbola && sudo chown "$USER" /opt/inbola
#   git clone https://github.com/Xorazm92/marketplace.git /opt/inbola && cd /opt/inbola
#   sudo bash scripts/setup-server.sh
#
# Savollarga javob beriladi, qolganini skript qiladi. Yarmida uzilsa, qayta ishga tushirish xavfsiz:
# mavjud .env.prod, sertifikat va admin qayta yaratilmaydi. Keyingi yangilanishlar — scripts/deploy.sh.
#
# Savolsiz ishlatish uchun javoblar muhitdan ham olinadi: avval `export`, so'ng nomlari
#   sudo --preserve-env=DOMAIN,ESKIZ_EMAIL,ESKIZ_PASSWORD,... bash scripts/setup-server.sh
# Parol va kalitlarni `sudo env PAROL=...` ko'rinishida bermang: buyruq satri sudo jurnalida va ps'da qoladi.
# SELF_SIGNED=1 — Let's Encrypt o'rniga o'z sertifikati: faqat sinov (CI) uchun.
# TUNNEL=1 — 80/443 band yoki NAT ortidagi server: sayt faqat 127.0.0.1:18443 da, tashqariga Cloudflare tunneli chiqaradi.
# CATALOG=backups/kochirish — bo'sh bazaga tayyor katalogni tiklaydi (admin undan keyin yaratiladi).
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
# apt ishlaganda Ubuntu boshqa xizmatlarni o'zicha qayta ishga tushirmasin: serverda boshqa loyiha bo'lishi mumkin.
export NEEDRESTART_SUSPEND=1

die() { echo "XATO: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die "root kerak: sudo bash scripts/setup-server.sh"
command -v apt-get >/dev/null || die "faqat Ubuntu/Debian uchun"

# Repo egasi: deploy va zaxira uning nomidan ishlaydi. Aks holda backups/ root'niki bo'lib qoladi va
# keyingi oddiy `git pull && bash scripts/deploy.sh` ruxsat xatosi bilan yiqiladi.
OWNER="$(stat -c %U .)"
as_owner() { sudo -u "$OWNER" -H "$@"; }

# ask <O'ZGARUVCHI> <savol> [standart] — muhitda berilgan bo'lsa (bo'sh bo'lsa ham) so'ralmaydi.
ask() {
  [ -z "${!1+x}" ] || return 0
  local answer
  read -r -p "$2${3:+ [$3]}: " answer || die "javob yo'q: $1 ni muhitdan bering"
  printf -v "$1" '%s' "${answer:-${3:-}}"
}
ask_secret() {
  [ -z "${!1+x}" ] || return 0
  local answer
  read -r -s -p "$2 (ekranda ko'rinmaydi): " answer || die "javob yo'q: $1 ni muhitdan bering"
  echo
  printf -v "$1" '%s' "$answer"
}
ask_admin() {
  ask ADMIN_PHONE "Admin telefoni (+998XXXXXXXXX)"
  [[ "$ADMIN_PHONE" =~ ^\+998[0-9]{9}$ ]] || die "admin telefoni +998XXXXXXXXX ko'rinishida bo'lsin"
  if [ -n "${ADMIN_PASSWORD+x}" ]; then
    [ "${#ADMIN_PASSWORD}" -ge 12 ] || die "admin paroli kamida 12 belgi bo'lsin"
    return 0
  fi
  # Parol ekranda ko'rinmaydi: xato terilsa, hisob egasi bilmagan parol bilan ochilardi. To'xtatilmaydi,
  # qayta so'raladi — oldingi javoblar yo'qolmasin.
  local first
  while true; do
    unset first ADMIN_PASSWORD
    ask_secret first "Admin paroli, kamida 12 belgi"
    if [ "${#first}" -lt 12 ]; then echo "Parol qisqa: ${#first} belgi. Qayta kiriting."; continue; fi
    ask_secret ADMIN_PASSWORD "Shu parolni yana bir marta"
    [ "$first" != "$ADMIN_PASSWORD" ] || return 0
    echo "Ikki parol bir xil emas. Qayta kiriting."
  done
}

[ -z "${CATALOG:-}" ] || [ -s "$CATALOG/db.dump" ] || die "$CATALOG/db.dump topilmadi"

echo "== 1/7 Sozlamalar"
if [ -f .env.prod ]; then
  echo ".env.prod bor — o'zgartirilmaydi"
else
  # Volume saqlanib, .env.prod yo'qolgan bo'lsa, yangi parol eski bazaga mos kelmaydi.
  if command -v docker >/dev/null && docker volume inspect inbola_pgdata >/dev/null 2>&1; then
    die "baza (inbola_pgdata) bor, .env.prod yo'q. Eski .env.prod ni qaytaring — yangi parol bazani ocholmaydi"
  fi
  ask DOMAIN "Domen (https:// siz)" inbola.uz
  [[ "$DOMAIN" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]] || die "domen noto'g'ri: $DOMAIN"
  ask SUPPORT_PHONE "Saytdagi aloqa telefoni (bo'sh — ko'rsatilmaydi)"
  ask ESKIZ_EMAIL "Eskiz (SMS) email"
  ask_secret ESKIZ_PASSWORD "Eskiz paroli"
  [ -n "$ESKIZ_EMAIL" ] && [ -n "$ESKIZ_PASSWORD" ] || die "Eskiz majburiy: usiz SMS kod ketmaydi va backend ishga tushmaydi"
  ask SMS_FROM "Eskiz jo'natuvchi nomi" 4546
  ask SHIPPING_FLAT_FEE "Yetkazish narxi, so'm" 0
  ask FREE_SHIPPING_FROM "Shu summadan yetkazish bepul, so'm (0 — chegara yo'q)" 0
  [[ "$SHIPPING_FLAT_FEE" =~ ^[0-9]+$ && "$FREE_SHIPPING_FROM" =~ ^[0-9]+$ ]] || die "yetkazish narxi butun son bo'lsin"
  ask PAYME_MERCHANT_ID "Payme merchant id (bo'sh — Payme o'chiq)"
  PAYME_SECRET_KEY="${PAYME_SECRET_KEY-}"
  if [ -n "$PAYME_MERCHANT_ID" ] && [ -z "$PAYME_SECRET_KEY" ]; then
    unset PAYME_SECRET_KEY; ask_secret PAYME_SECRET_KEY "Payme kaliti"
    [ -n "$PAYME_SECRET_KEY" ] || die "Payme kaliti bo'sh"
  fi
  ask CLICK_SERVICE_ID "Click service id (bo'sh — Click o'chiq)"
  CLICK_MERCHANT_ID="${CLICK_MERCHANT_ID-}" CLICK_SECRET_KEY="${CLICK_SECRET_KEY-}"
  if [ -n "$CLICK_SERVICE_ID" ]; then
    [ -n "$CLICK_MERCHANT_ID" ] || { unset CLICK_MERCHANT_ID; ask CLICK_MERCHANT_ID "Click merchant id"; }
    [ -n "$CLICK_SECRET_KEY" ] || { unset CLICK_SECRET_KEY; ask_secret CLICK_SECRET_KEY "Click kaliti"; }
    [ -n "$CLICK_MERCHANT_ID" ] && [ -n "$CLICK_SECRET_KEY" ] || die "Click merchant id yoki kaliti bo'sh"
  fi
  ask_admin

  command -v openssl >/dev/null || { apt-get update -q; apt-get install -yq openssl; }
  # Bir tirnoq: faylni ham docker compose, ham bash (backup.sh) o'qiydi. Tirnoqsiz paroldagi `$`, `#`,
  # `&` yoki bo'sh joy ikkalasida turlicha buziladi.
  line() {
    case "$2" in *"'"*) die "$1 ichida bir tirnoq (') bo'lmasin" ;; esac
    printf "%s='%s'\n" "$1" "$2"
  }
  tmp="$(umask 077; mktemp .env.prod.XXXXXX)"
  trap 'rm -f "$tmp"' EXIT
  {
    line DOMAIN "$DOMAIN"
    line SUPPORT_PHONE "$SUPPORT_PHONE"
    line POSTGRES_DB inbola_marketplace
    line POSTGRES_USER inbola
    line POSTGRES_PASSWORD "$(openssl rand -hex 24)"
    line JWT_ACCESS_SECRET "$(openssl rand -hex 32)"
    line JWT_REFRESH_SECRET "$(openssl rand -hex 32)"
    line JWT_OTP_SECRET "$(openssl rand -hex 32)"
    line ESKIZ_EMAIL "$ESKIZ_EMAIL"
    line ESKIZ_PASSWORD "$ESKIZ_PASSWORD"
    line SMS_FROM "$SMS_FROM"
    line OTP_IP_PHONES_PER_HOUR 10
    line OTP_GLOBAL_PER_HOUR 300
    line OTP_GLOBAL_PER_DAY 2000
    line PAYME_MERCHANT_ID "$PAYME_MERCHANT_ID"
    line PAYME_SECRET_KEY "$PAYME_SECRET_KEY"
    line PAYME_CHECKOUT_URL "${PAYME_CHECKOUT_URL:-https://checkout.paycom.uz}"
    line CLICK_SERVICE_ID "$CLICK_SERVICE_ID"
    line CLICK_MERCHANT_ID "$CLICK_MERCHANT_ID"
    line CLICK_SECRET_KEY "$CLICK_SECRET_KEY"
    line CASH_ON_DELIVERY_ENABLED "${CASH_ON_DELIVERY_ENABLED:-true}"
    line SHIPPING_FLAT_FEE "$SHIPPING_FLAT_FEE"
    line FREE_SHIPPING_FROM "$FREE_SHIPPING_FROM"
    [ "${TUNNEL:-0}" != 1 ] || line COMPOSE_OVERRIDE docker-compose.tunnel.yml
  } > "$tmp"
  chown "$OWNER": "$tmp"
  mv "$tmp" .env.prod
  trap - EXIT
  echo ".env.prod yaratildi (faqat $OWNER o'qiy oladi)"
fi
# Haqiqat manbai — fayl: qayta ishga tushirishda muhitdagi boshqa DOMAIN e'tiborga olinmaydi.
DOMAIN="$(set -a; . ./.env.prod; printf '%s' "$DOMAIN")"
[ -n "$DOMAIN" ] || die ".env.prod da DOMAIN bo'sh"
# Rejim ham fayldan: qayta ishga tushirishda TUNNEL=1 unutilsa, skript band 80/443 portga urinmasin.
OVERRIDE="$(set -a; . ./.env.prod; printf '%s' "${COMPOSE_OVERRIDE:-}")"
if [ "$OVERRIDE" = docker-compose.tunnel.yml ]; then TUNNEL=1
elif [ "${TUNNEL:-0}" = 1 ]; then die ".env.prod tunnelsiz yaratilgan: unga COMPOSE_OVERRIDE='docker-compose.tunnel.yml' qatorini qo'shing"
else TUNNEL=0; fi

echo "== 2/7 Xotira"
# 2 GB serverda `next build` xotiraga sig'may, sababi ko'rinmasdan ("Killed") yiqilishi mumkin.
memory_mb=$(awk '/^(MemTotal|SwapTotal):/ { sum += $2 } END { print int(sum / 1024) }' /proc/meminfo)
if [ "$memory_mb" -lt 3500 ] && [ ! -e /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "2 GB swap qo'shildi (bor edi: ${memory_mb} MB)"
else
  echo "yetarli: ${memory_mb} MB"
fi

echo "== 3/7 Docker"
if ! docker compose version >/dev/null 2>&1; then
  command -v curl >/dev/null || { apt-get update -q; apt-get install -yq curl ca-certificates; }
  installer="$(mktemp)"
  curl -fsSL https://get.docker.com -o "$installer"
  sh "$installer"
  rm -f "$installer"
fi
[ "$OWNER" = root ] || usermod -aG docker "$OWNER"
docker compose version

echo "== 4/7 TLS sertifikat ($DOMAIN)"
live="/etc/letsencrypt/live/$DOMAIN"
mkdir -p /var/www/certbot
if [ -f "$live/fullchain.pem" ]; then
  echo "bor"
elif [ "${SELF_SIGNED:-0}" = 1 ] || [ "$TUNNEL" = 1 ]; then
  # Tunnel rejimida bu sertifikat faqat cloudflared bilan nginx orasida (shu mashina ichida); xaridor Cloudflare'nikini ko'radi.
  mkdir -p "$live"
  openssl req -x509 -newkey rsa:2048 -nodes -days "$([ "$TUNNEL" = 1 ] && echo 3650 || echo 30)" -subj "/CN=$DOMAIN" -addext "subjectAltName=DNS:$DOMAIN" \
    -keyout "$live/privkey.pem" -out "$live/fullchain.pem" 2>/dev/null
  [ "$TUNNEL" = 1 ] && echo "ichki sertifikat (tunnel)" || echo "o'zi imzolagan sertifikat — FAQAT SINOV UCHUN"
else
  getent ahostsv4 "$DOMAIN" >/dev/null || die "$DOMAIN topilmadi: DNS'da A-yozuvni shu server IP'siga yo'naltiring va qayta ishga tushiring"
  command -v certbot >/dev/null || { apt-get update -q; apt-get install -yq certbot; }
  certbot certonly --standalone --non-interactive --agree-tos --register-unsafely-without-email -d "$DOMAIN" \
    || die "sertifikat olinmadi: A-yozuv shu serverga qaraydimi, 80-port ochiqmi va bo'shmi"
fi

echo "== 5/7 Deploy"
as_owner bash scripts/deploy.sh

echo "== 6/7 Hududlar, bo'limlar va admin"
C=(docker compose -f docker-compose.prod.yml ${OVERRIDE:+-f "$OVERRIDE"} --env-file .env.prod)
if [ -n "${CATALOG:-}" ]; then
  # restore.sh bazani to'liq almashtiradi: faqat mahsulot ham, buyurtma ham yo'q bazada.
  used="$("${C[@]}" run --rm -T backend node -e '
    const db = new (require("@prisma/client").PrismaClient)();
    Promise.all([db.product.count(), db.order.count()]).then(([p, o]) => { console.log(p + o); return db.$disconnect(); });' </dev/null | tail -n 1)"
  if [ "$used" = 0 ]; then
    as_owner bash scripts/restore.sh "$CATALOG" <<<tiklash
  else
    echo "bazada mahsulot yoki buyurtma bor ($used) — katalog tiklanmadi"
  fi
fi
"${C[@]}" run --rm -T backend npm run seed:prod </dev/null
admins="$("${C[@]}" run --rm -T backend node -e '
  const db = new (require("@prisma/client").PrismaClient)();
  db.admin.count().then((n) => { console.log(n); return db.$disconnect(); });' </dev/null | tail -n 1)"
[[ "$admins" =~ ^[0-9]+$ ]] || die "adminlar sonini o'qib bo'lmadi: $admins"
if [ "$admins" = 0 ]; then
  ask_admin
  # Qiymatsiz `-e`: parol buyruq satriga (ps, tarix) chiqmaydi.
  export ADMIN_PHONE ADMIN_PASSWORD
  "${C[@]}" run --rm -T -e ADMIN_PHONE -e ADMIN_PASSWORD backend node create-admin.js </dev/null
else
  echo "admin bor ($admins) — yangisi yaratilmadi"
fi

echo "== 7/7 Kunlik zaxira va sertifikat yangilanishi"
as_owner install -d -m 700 backups
cat > /etc/cron.d/inbola <<CRON
# scripts/setup-server.sh yozadi
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 3 * * * $OWNER cd $ROOT && bash scripts/backup.sh >> backups/backup.log 2>&1
CRON
if [ "${SELF_SIGNED:-0}" != 1 ] && [ "$TUNNEL" != 1 ]; then
  # Sertifikat standalone rejimda olingan, endi 80-port nginx'da: yangilash webroot orqali bo'lishi shart.
  # Ubuntu'ning o'z certbot taymeri standalone bilan urinib, har kuni yiqilardi.
  systemctl disable --now certbot.timer >/dev/null 2>&1 || true
  echo "0 4 * * * root certbot renew --quiet --webroot -w /var/www/certbot --deploy-hook 'docker exec inbola-nginx-1 nginx -s reload'" >> /etc/cron.d/inbola
fi
chmod 644 /etc/cron.d/inbola

if [ "$TUNNEL" = 1 ]; then
  INSECURE=1 LOCAL_PORTS=18080:18443 bash scripts/smoke.sh "https://$DOMAIN"
  echo
  echo "Server tayyor. Endi Cloudflare'da tunnelga $DOMAIN -> https://localhost:18443 (No TLS Verify) qo'shing — docs/DEPLOYMENT.md."
else
  INSECURE="${SELF_SIGNED:-0}" bash scripts/smoke.sh "https://$DOMAIN"
fi

echo
echo "Do'kon ochiq: https://$DOMAIN   Admin: https://$DOMAIN/admin"
echo "Zaxira har kuni 03:30 da shu serverda saqlanadi — nusxasini tashqariga ham ko'chiring (docs/DEPLOYMENT.md, 5-bo'lim)."
