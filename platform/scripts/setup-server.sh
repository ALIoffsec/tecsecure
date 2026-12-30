#!/usr/bin/env bash
# TechSecure: yangi Ubuntu serverni noldan sozlash (Ubuntu 26.04 uchun yozilgan).
#
# Ishga tushirish (root sifatida, serverda):
#   sudo DOMAIN=tecsecure.uz CERTBOT_EMAIL=siz@misol.uz bash setup-server.sh
#
# Skriptni qayta ishga tushirish xavfsiz: tayyor bo'lgan qadamlar o'tkazib yuboriladi.
# Bu faylda parol, token yoki kalit yo'q va bo'lmasligi kerak.
#   - Baza paroli ishga tushganda so'raladi (yoki DB_PASSWORD muhit o'zgaruvchisi orqali beriladi).
#   - Ilova sirlari /var/www/tecsecure/platform/.env.production faylida turadi, uni siz to'ldirasiz.
#
# Qadamlar:
#   1. Tizim paketlari, swap, ufw
#   2. Node.js 22 (NodeSource)
#   3. PostgreSQL, tecsecure roli va bazasi
#   4. Repo klon, .env.production tekshiruvi
#   5. tecsecure-web, tecsecure-worker systemd xizmatlari
#   6. Nginx + HTTPS (certbot)
#   7. Auto-deploy: har 60 soniyada GitHub main tekshiriladi, yangi commit bo'lsa scripts/deploy.sh ishlaydi
#   8. Birinchi deploy (ixtiyoriy zaxira tiklash bilan)
set -Eeuo pipefail

# ---------- Sozlamalar (muhit o'zgaruvchisi bilan almashtirsa bo'ladi) ----------
DOMAIN="${DOMAIN:-tecsecure.uz}"
EXTRA_DOMAINS="${EXTRA_DOMAINS:-www.tecsecure.uz}"   # bo'sh qoldirsa faqat DOMAIN
CERTBOT_EMAIL="${CERTBOT_EMAIL:-}"                     # Let's Encrypt ogohlantirishlari uchun
APP_USER="${APP_USER:-ubuntu}"
APP_ROOT="${APP_ROOT:-/var/www/tecsecure}"
PLATFORM_DIR="$APP_ROOT/platform"
REPO_URL="${REPO_URL:-https://github.com/ALIoffsec/tecsecure.git}"
BRANCH="${BRANCH:-main}"
SWAP_SIZE="${SWAP_SIZE:-2G}"
DB_NAME="${DB_NAME:-tecsecure}"
DB_USER="${DB_USER:-tecsecure}"
APP_PORT=3001                                          # tecsecure-web.service bilan bir xil
RESTORE_DUMP="${RESTORE_DUMP:-}"                       # eski baza zaxirasi: .dump yoki .sql.gz
SKIP_FIRST_DEPLOY="${SKIP_FIRST_DEPLOY:-0}"

STATE_DIR=/var/lib/tecsecure-deploy

log()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m[!] %s\033[0m\n' "$*" >&2; }
die()  { printf '\033[1;31m[x] %s\033[0m\n' "$*" >&2; exit 1; }
as_app() { sudo -u "$APP_USER" -H "$@"; }

[[ $EUID -eq 0 ]] || die "Root sifatida ishga tushiring: sudo bash $0"
. /etc/os-release
[[ "${ID:-}" == "ubuntu" ]] || warn "Bu skript Ubuntu uchun yozilgan, topilgani: ${PRETTY_NAME:-noma'lum}"
id "$APP_USER" >/dev/null 2>&1 || die "$APP_USER foydalanuvchisi yo'q. APP_USER=... bilan boshqasini bering yoki avval yarating."
APP_HOME="$(getent passwd "$APP_USER" | cut -d: -f6)"

# ---------- 1. Tizim paketlari, swap, firewall ----------
log "1/8 Tizim paketlari"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y ca-certificates curl gnupg git build-essential nginx certbot python3-certbot-nginx \
  postgresql postgresql-contrib ufw rsync
timedatectl set-timezone Asia/Tashkent || true

log "Swap ($SWAP_SIZE)"
if swapon --show --noheadings | grep -q .; then
  echo "Swap allaqachon bor, o'tkazib yuborildi:"; swapon --show
else
  fallocate -l "$SWAP_SIZE" /swapfile || dd if=/dev/zero of=/swapfile bs=1M count="$(( ${SWAP_SIZE%G} * 1024 ))"
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl -w vm.swappiness=10 >/dev/null
  echo 'vm.swappiness=10' > /etc/sysctl.d/90-tecsecure-swap.conf
fi

log "Firewall (ufw): faqat SSH va 443 (80 faqat certbot ishlayotganda ochiladi)"
ufw allow OpenSSH >/dev/null
ufw allow 'Nginx HTTPS' >/dev/null
ufw delete allow 'Nginx Full' >/dev/null 2>&1 || true
ufw --force enable >/dev/null
ufw status | head -n 8

# ---------- 2. Node.js 22 ----------
log "2/8 Node.js 22"
if command -v node >/dev/null && [[ "$(node -v)" == v22.* ]]; then
  echo "Node $(node -v) allaqachon o'rnatilgan."
else
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" \
    > /etc/apt/sources.list.d/nodesource.list
  printf 'Package: nodejs\nPin: origin deb.nodesource.com\nPin-Priority: 600\n' > /etc/apt/preferences.d/nodesource
  apt-get update -y
  apt-get install -y nodejs
fi
[[ "$(node -v)" == v22.* ]] || die "Node 22 o'rnatilmadi (topildi: $(node -v 2>/dev/null || echo topilmadi))."
[[ -x /usr/bin/node && -x /usr/bin/npm ]] || die "/usr/bin/node yoki /usr/bin/npm yo'q; systemd unitlar shu yo'lni kutadi."
echo "node $(node -v), npm $(npm -v)"

# ---------- 3. PostgreSQL ----------
log "3/8 PostgreSQL: $DB_USER roli va $DB_NAME bazasi"
systemctl enable --now postgresql
psql_root() { sudo -u postgres psql -v ON_ERROR_STOP=1 -qtA "$@"; }
if [[ "$(psql_root -c "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'")" == 1 ]]; then
  echo "$DB_USER roli bor, parol o'zgartirilmadi."
else
  if [[ -z "${DB_PASSWORD:-}" ]]; then
    read -r -s -p "Yangi $DB_USER baza paroli (faqat harf/raqam tavsiya etiladi): " DB_PASSWORD; echo
    read -r -s -p "Parolni qayta kiriting: " DB_PASSWORD2; echo
    [[ "$DB_PASSWORD" == "$DB_PASSWORD2" ]] || die "Parollar mos emas."
  fi
  [[ ${#DB_PASSWORD} -ge 16 ]] || die "Parol kamida 16 belgi bo'lsin."
  # Parol buyruq qatoriga emas, stdin orqali beriladi (ps va shell tarixida ko'rinmaydi).
  printf "CREATE ROLE \"%s\" LOGIN PASSWORD '%s';\n" "$DB_USER" "${DB_PASSWORD//\'/\'\'}" | psql_root
  unset DB_PASSWORD DB_PASSWORD2
fi
if [[ "$(psql_root -c "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'")" != 1 ]]; then
  sudo -u postgres createdb -O "$DB_USER" -E UTF8 -T template0 "$DB_NAME"
fi
echo "Baza tayyor. DATABASE_URL shakli: postgresql://$DB_USER:<parol>@127.0.0.1:5432/$DB_NAME?schema=public"

# ---------- 4. Repo va .env.production ----------
log "4/8 Repo: $REPO_URL ($BRANCH) -> $APP_ROOT"
install -d -o "$APP_USER" -g "$APP_USER" -m 0755 "$(dirname "$APP_ROOT")"
if [[ ! -d "$APP_ROOT/.git" ]]; then
  install -d -o "$APP_USER" -g "$APP_USER" -m 0755 "$APP_ROOT"
  if ! as_app git clone --branch "$BRANCH" "$REPO_URL" "$APP_ROOT"; then
    warn "Klon bo'lmadi. Repo yopiq (private) bo'lsa, deploy kalit kerak:"
    warn "  sudo -u $APP_USER ssh-keygen -t ed25519 -N '' -f $APP_HOME/.ssh/tecsecure_deploy"
    warn "  Ochiq kalitni GitHub -> Settings -> Deploy keys ga qo'shing (faqat o'qish)."
    warn "  Keyin: REPO_URL=git@github.com:ALIoffsec/tecsecure.git bilan qayta ishga tushiring."
    exit 1
  fi
else
  echo "Repo bor: $(as_app git -C "$APP_ROOT" rev-parse --short HEAD)"
fi
as_app install -d -m 0755 "$PLATFORM_DIR/learning-media"

ENV_FILE="$PLATFORM_DIR/.env.production"
if [[ ! -f "$ENV_FILE" ]]; then
  as_app cp "$PLATFORM_DIR/.env.example" "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  cat >&2 <<EOF

[!] $ENV_FILE yaratildi (.env.example nusxasi, qiymatlarsiz).
    Uni to'ldiring:  sudo -u $APP_USER nano $ENV_FILE
    Majburiy:
      DATABASE_URL=postgresql://$DB_USER:<parol>@127.0.0.1:5432/$DB_NAME?schema=public
      NEXT_PUBLIC_APP_URL=https://$DOMAIN
      NEXTAUTH_URL=https://$DOMAIN
      NEXTAUTH_SECRET=...                 (eski serverdagi qiymat bo'lsa, o'shani qo'ying)
      INTEGRATION_CREDENTIALS_KEY=...     (eski baza tiklansa, ESKI qiymat shart: aks holda
                                           admin integratsiya sozlamalari o'qilmaydi)
      LEARNING_MEDIA_DIR=$PLATFORM_DIR/learning-media
    Keyin skriptni qayta ishga tushiring.
EOF
  exit 0
fi
chmod 600 "$ENV_FILE"; chown "$APP_USER:$APP_USER" "$ENV_FILE"
missing=()
for key in DATABASE_URL NEXT_PUBLIC_APP_URL NEXTAUTH_URL NEXTAUTH_SECRET INTEGRATION_CREDENTIALS_KEY LEARNING_MEDIA_DIR; do
  grep -Eq "^${key}=.+" "$ENV_FILE" || missing+=("$key")
done
(( ${#missing[@]} == 0 )) || die ".env.production da bo'sh: ${missing[*]}. To'ldirib, qayta ishga tushiring."
echo ".env.production majburiy kalitlari to'ldirilgan (qiymatlar ko'rsatilmaydi)."

# deploy.sh sudo orqali unit o'rnatadi va xizmatni qayta ishga tushiradi; parolsiz sudo kerak.
if ! sudo -u "$APP_USER" sudo -n true 2>/dev/null; then
  warn "$APP_USER parolsiz sudo qila olmaydi. deploy.sh va auto-deploy ishlamaydi."
  warn "Ubuntu cloud image'larda odatda bor (/etc/sudoers.d/90-cloud-init-users). Qo'lda tekshiring."
fi

# ---------- 5. systemd xizmatlari ----------
log "5/8 systemd: tecsecure-web, tecsecure-worker"
install -d -o root -g root -m 0755 /usr/local/libexec /etc/systemd/system/tecsecure-web.service.d
install -o root -g root -m 0755 "$PLATFORM_DIR/scripts/ensure-standalone-build.sh" /usr/local/libexec/tecsecure-ensure-standalone-build
install -o root -g root -m 0644 "$PLATFORM_DIR/scripts/tecsecure-web.service" /etc/systemd/system/tecsecure-web.service
install -o root -g root -m 0644 "$PLATFORM_DIR/scripts/tecsecure-web-recovery.conf" /etc/systemd/system/tecsecure-web.service.d/standalone-recovery.conf
# Repo unit fayli User=ubuntu va /var/www/tecsecure ni yozib qo'ygan; boshqa qiymat berilsa moslaymiz.
sed -i -e "s#^User=.*#User=$APP_USER#" -e "s#/var/www/tecsecure/platform#$PLATFORM_DIR#g" /etc/systemd/system/tecsecure-web.service

cat > /etc/systemd/system/tecsecure-worker.service <<EOF
[Unit]
Description=Tecsecure background worker
After=network.target postgresql.service
StartLimitIntervalSec=120
StartLimitBurst=5

[Service]
Type=simple
User=$APP_USER
WorkingDirectory=$PLATFORM_DIR
EnvironmentFile=$ENV_FILE
Environment=NODE_ENV=production
ExecStart=/usr/bin/npm run worker
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable tecsecure-web tecsecure-worker >/dev/null

# ---------- 6. Nginx + HTTPS ----------
log "6/8 Nginx: $DOMAIN $EXTRA_DOMAINS -> 127.0.0.1:$APP_PORT"
cat > /etc/nginx/conf.d/tecsecure-upgrade.conf <<'EOF'
map $http_upgrade $connection_upgrade {
  default upgrade;
  ''      close;
}
EOF
SITE=/etc/nginx/sites-available/tecsecure
if [[ -f "$SITE" ]] && grep -q 'managed by Certbot' "$SITE"; then
  echo "Nginx sayti certbot tomonidan o'zgartirilgan, ustidan yozilmadi."
else
  cat > "$SITE" <<EOF
server {
  listen 80;
  listen [::]:80;
  server_name $DOMAIN $EXTRA_DOMAINS;

  # Do'kon, chek va media yuklash chegarasi (ilova 32 MB gacha qabul qiladi).
  client_max_body_size 33M;

  location / {
    proxy_pass http://127.0.0.1:$APP_PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    # Ilova (lib/client-ip.ts) oxirgi yozuvni oladi: nginx haqiqiy manzilni oxiriga qo'shadi.
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection \$connection_upgrade;
    proxy_read_timeout 120s;
    proxy_buffering off;
  }
}
EOF
fi
ln -sf "$SITE" /etc/nginx/sites-enabled/tecsecure
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx >/dev/null
systemctl reload nginx || systemctl restart nginx

log "HTTPS (Let's Encrypt)"
server_ip="$(curl -fsS -4 --max-time 10 https://api.ipify.org || true)"
domain_ip="$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}')"
if [[ -z "$CERTBOT_EMAIL" ]]; then
  warn "CERTBOT_EMAIL berilmagan, HTTPS o'tkazib yuborildi. Keyin: CERTBOT_EMAIL=... bilan qayta ishga tushiring."
elif [[ -z "$server_ip" || "$domain_ip" != "$server_ip" ]]; then
  warn "$DOMAIN hali bu serverga qaramaydi (DNS: ${domain_ip:-topilmadi}, server: ${server_ip:-aniqlanmadi})."
  warn "DNS A yozuvini yangilang, tarqalishini kuting va qayta ishga tushiring."
else
  domains=(-d "$DOMAIN"); for d in $EXTRA_DOMAINS; do domains+=(-d "$d"); done
  # Let's Encrypt 80-port orqali tekshiradi: port faqat certbot ishlayotganda ochiladi.
  install -d -m 0755 /etc/letsencrypt/renewal-hooks/pre /etc/letsencrypt/renewal-hooks/post
  printf '#!/bin/sh\nufw allow 80/tcp comment certbot-renew >/dev/null\n' > /etc/letsencrypt/renewal-hooks/pre/open-80.sh
  printf '#!/bin/sh\nufw delete allow 80/tcp >/dev/null 2>&1 || true\n' > /etc/letsencrypt/renewal-hooks/post/close-80.sh
  chmod 755 /etc/letsencrypt/renewal-hooks/pre/open-80.sh /etc/letsencrypt/renewal-hooks/post/close-80.sh
  ufw allow 80/tcp >/dev/null
  certbot --nginx --non-interactive --agree-tos --redirect -m "$CERTBOT_EMAIL" "${domains[@]}" --keep-until-expiring || cert_failed=1
  ufw delete allow 80/tcp >/dev/null 2>&1 || true
  [[ -z "${cert_failed:-}" ]] || die "certbot sertifikat ololmadi."
  systemctl list-timers --all | grep -q certbot || warn "certbot avtomatik yangilash timeri topilmadi."
fi

# ---------- 7. Auto-deploy ----------
log "7/8 Auto-deploy: GitHub $BRANCH har 60 soniyada"
install -d -o "$APP_USER" -g "$APP_USER" -m 0755 "$STATE_DIR"
cat > /usr/local/sbin/tecsecure-auto-deploy <<EOF
#!/usr/bin/env bash
# GitHub'da yangi commit bo'lsa scripts/deploy.sh ni ishga tushiradi. setup-server.sh o'rnatgan.
set -Eeuo pipefail
APP_ROOT="$APP_ROOT"
BRANCH="$BRANCH"
STATE_DIR="$STATE_DIR"
APP_PORT="$APP_PORT"
EOF
cat >> /usr/local/sbin/tecsecure-auto-deploy <<'EOF'
OK_MARK="$STATE_DIR/successful-commit"
BAD_MARK="$STATE_DIR/failed-commit"

exec 9>"$STATE_DIR/deploy.lock"
flock -n 9 || { echo "Boshqa deploy ishlayapti, o'tkazib yuborildi."; exit 0; }

healthy() {
  systemctl is-active --quiet tecsecure-web &&
    systemctl is-active --quiet tecsecure-worker &&
    curl -fsS -o /dev/null --max-time 10 "http://127.0.0.1:$APP_PORT/api/health"
}

cd "$APP_ROOT"
[[ "$(git branch --show-current)" == "$BRANCH" ]] || { echo "Server checkout $BRANCH da emas." >&2; exit 1; }
# npm ci package-lock.json ni qayta yozishi mumkin; faqat shu faylni tiklaymiz.
git restore --worktree -- platform/package-lock.json 2>/dev/null || true
if [[ -n "$(git status --porcelain --untracked-files=all)" ]]; then
  echo "Deploy to'xtatildi: serverda kutilmagan o'zgarishlar bor:" >&2
  git status --short --untracked-files=all >&2
  exit 1
fi

git fetch --quiet --prune origin "$BRANCH"
TARGET="$(git rev-parse "origin/$BRANCH")"
if [[ "$(cat "$OK_MARK" 2>/dev/null || true)" == "$TARGET" ]] && healthy; then
  exit 0
fi
# Bir commit muvaffaqiyatsiz bo'lsa, har daqiqada qayta qurmaymiz: yangi push yoki marker o'chirilishini kutamiz.
if [[ "$(cat "$BAD_MARK" 2>/dev/null || true)" == "$TARGET" ]]; then
  echo "$TARGET avval muvaffaqiyatsiz bo'lgan. Tuzatishni push qiling yoki $BAD_MARK ni o'chiring."
  exit 0
fi

echo "Deploy boshlandi: $TARGET"
if bash "$APP_ROOT/platform/scripts/deploy.sh"; then
  git rev-parse HEAD > "$OK_MARK"
  rm -f "$BAD_MARK"
  echo "Deploy tugadi: $(cat "$OK_MARK")"
else
  echo "$TARGET" > "$BAD_MARK"
  echo "Deploy muvaffaqiyatsiz: $TARGET (journalctl -u tecsecure-deploy)" >&2
  exit 1
fi
EOF
chmod 0755 /usr/local/sbin/tecsecure-auto-deploy
bash -n /usr/local/sbin/tecsecure-auto-deploy

cat > /etc/systemd/system/tecsecure-deploy.service <<EOF
[Unit]
Description=Deploy Tecsecure from GitHub $BRANCH
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
Type=oneshot
User=$APP_USER
ExecStart=/usr/local/sbin/tecsecure-auto-deploy
TimeoutStartSec=20min
Nice=10
EOF
cat > /etc/systemd/system/tecsecure-deploy.timer <<'EOF'
[Unit]
Description=Check Tecsecure GitHub repository for deployments

[Timer]
OnBootSec=60s
OnUnitActiveSec=60s
Unit=tecsecure-deploy.service
Persistent=true

[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload

# ---------- 8. Zaxira tiklash va birinchi deploy ----------
log "8/8 Birinchi deploy"
if [[ -n "$RESTORE_DUMP" ]]; then
  [[ -f "$RESTORE_DUMP" ]] || die "RESTORE_DUMP topilmadi: $RESTORE_DUMP"
  tables="$(psql_root -d "$DB_NAME" -c "SELECT count(*) FROM pg_tables WHERE schemaname='public'")"
  [[ "$tables" == 0 ]] || die "$DB_NAME bo'sh emas ($tables jadval). Ustidan tiklash qilinmaydi."
  echo "Zaxira tiklanmoqda: $RESTORE_DUMP"
  # Hamma obyekt ilova roli nomidan yaratiladi; eski egalik (OWNER TO) qatorlari tashlanadi.
  plain_restore() {
    { printf 'SET ROLE "%s";\n' "$DB_USER"; sed -E '/^ALTER .* OWNER TO /d'; } |
      sudo -u postgres psql -v ON_ERROR_STOP=1 -q -d "$DB_NAME"
  }
  case "$RESTORE_DUMP" in
    *.sql.gz) gunzip -c "$RESTORE_DUMP" | plain_restore ;;
    *.sql)    plain_restore < "$RESTORE_DUMP" ;;
    *)        sudo -u postgres pg_restore --no-owner --role="$DB_USER" --exit-on-error -d "$DB_NAME" < "$RESTORE_DUMP" ;;
  esac
  echo "Tiklandi: $(psql_root -d "$DB_NAME" -c "SELECT count(*) FROM pg_tables WHERE schemaname='public'") jadval."
fi

if [[ "$SKIP_FIRST_DEPLOY" == 1 ]]; then
  warn "SKIP_FIRST_DEPLOY=1: deploy qilinmadi, auto-deploy timer yoqilmadi."
  warn "Tayyor bo'lganda: sudo systemctl enable --now tecsecure-deploy.timer"
else
  # Timer orqali emas, to'g'ridan-to'g'ri: chiqishni shu yerda ko'rasiz.
  sudo -u "$APP_USER" -H /usr/local/sbin/tecsecure-auto-deploy
  systemctl enable --now tecsecure-deploy.timer
fi

log "Tayyor"
systemctl is-active tecsecure-web tecsecure-worker tecsecure-deploy.timer nginx postgresql || true
cat <<EOF

Tekshirish:
  curl -fsS http://127.0.0.1:$APP_PORT/api/health
  journalctl -u tecsecure-deploy -n 30 --no-pager
  systemctl list-timers tecsecure-deploy.timer
Dars videolari repo'da yo'q (gitignore): kompyuterdan $PLATFORM_DIR/learning-media/ ga scp bilan yuklang.
Zaxira: deploy oldidan $APP_HOME/backups ga yoziladi, lekin u shu diskda. Nusxani serverdan tashqariga ham oling.
EOF
