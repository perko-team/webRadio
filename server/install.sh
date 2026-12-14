#!/usr/bin/env bash
# התקנת שרת "רדיו להכל" על Ubuntu (למשל שרת חינמי של Oracle Cloud)
# שימוש:  sudo DOMAIN=myradio.duckdns.org bash install.sh
set -euo pipefail
DOMAIN="${DOMAIN:?צריך להגדיר DOMAIN, למשל DOMAIN=myradio.duckdns.org}"
NAME="${STATION_NAME:-רדיו להכל}"
gen() { openssl rand -hex 8; }
SRC_PASS=$(gen); ADMIN_PASS=$(gen); LIVE_PASS=$(gen)

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y icecast2 liquidsoap caddy iptables-persistent openssl

# --- Icecast: מפיץ את השידור, מאזין רק מקומית (Caddy מוציא אותו החוצה) ---
X=/etc/icecast2/icecast.xml
sed -i "s|<source-password>.*</source-password>|<source-password>$SRC_PASS</source-password>|;
        s|<relay-password>.*</relay-password>|<relay-password>$(gen)</relay-password>|;
        s|<admin-password>.*</admin-password>|<admin-password>$ADMIN_PASS</admin-password>|;
        s|<hostname>.*</hostname>|<hostname>$DOMAIN</hostname>|;
        s|<clients>.*</clients>|<clients>500</clients>|" $X
[ -f /etc/default/icecast2 ] && sed -i 's/ENABLE=false/ENABLE=true/' /etc/default/icecast2
systemctl enable --now icecast2 && systemctl restart icecast2

# --- תיקיות תוכן ---
id radio &>/dev/null || useradd -r -m -d /srv/radio radio
mkdir -p /srv/radio/{music,shows}
cp "$(dirname "$0")/radio.liq" /srv/radio/radio.liq
sed -i "s|__SRC_PASS__|$SRC_PASS|; s|__LIVE_PASS__|$LIVE_PASS|; s|__NAME__|$NAME|" /srv/radio/radio.liq
chown -R radio:radio /srv/radio

# --- Liquidsoap: פלייליסט 24/7 + מעבר אוטומטי לשידור חי ---
cat > /etc/systemd/system/radio.service <<UNIT
[Unit]
Description=Radio Lehakol (Liquidsoap)
After=network.target icecast2.service
[Service]
User=radio
ExecStart=/usr/bin/liquidsoap /srv/radio/radio.liq
Restart=always
RestartSec=5
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload && systemctl enable --now radio

# --- Caddy: HTTPS חינמי + הרשאת גישה לממשק שלך ---
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
  header Access-Control-Allow-Origin *
  reverse_proxy localhost:8000
}
CADDY
systemctl restart caddy

# --- חומת אש (בתמונות של Oracle יש חסימה מובנית) ---
for p in 80 443 8005; do
  iptables -C INPUT -p tcp --dport $p -j ACCEPT 2>/dev/null || iptables -I INPUT 5 -p tcp --dport $p -j ACCEPT
done
netfilter-persistent save

cat > /root/radio-passwords.txt <<INFO
כתובת השידור:      https://$DOMAIN/radio
שידור חי (BUTT):  שרת $DOMAIN | פורט 8005 | Mount: live | משתמש: source | סיסמה: $LIVE_PASS
ניהול Icecast:     https://$DOMAIN/admin  | משתמש admin | סיסמה: $ADMIN_PASS
INFO
chmod 600 /root/radio-passwords.txt
echo; echo "=== ההתקנה הסתיימה ==="; cat /root/radio-passwords.txt
echo "(הפרטים נשמרו ב-/root/radio-passwords.txt)"
