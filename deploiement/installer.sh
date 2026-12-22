#!/usr/bin/env bash
# Installe Tourneo sur un serveur Ubuntu ou Debian qui a déjà nginx.
#
#   sudo bash deploiement/installer.sh
#
# Vérifie d'abord que rien n'entre en conflit, et s'arrête avant d'avoir écrit
# quoi que ce soit si c'est le cas. Se relance sans danger.
set -euo pipefail

DOMAINE="${DOMAINE:-tourneo.fmpinfo.ca}"
PORT="${PORT:-8765}"
BRANCHE="${BRANCHE:-dev}"
DEPOT="${DEPOT:-https://github.com/Fredi125/tourneo.git}"
ICI="$(cd "$(dirname "$0")" && pwd)"
BASE=/opt/tourneo
SITE="/etc/nginx/sites-available/$DOMAINE"
ACTIF="/etc/nginx/sites-enabled/$DOMAINE"

dire() { printf '\n\033[1m%s\033[0m\n' "$1"; }
non()  { printf '\nArrêt, rien n'\''a été modifié : %s\n' "$1" >&2; exit 1; }

[ "$(id -u)" = 0 ] || non "lancez la commande avec sudo."

dire "1. Vérifications"
for c in git python3 curl nginx systemctl runuser flock tar; do command -v "$c" >/dev/null || non "« $c » n'est pas installé."; done
python3 -c 'import sys; sys.exit(sys.version_info < (3, 8))' || non "il faut Python 3.8 ou plus récent."
nginx -t 2>/dev/null || non "la configuration de nginx a déjà une erreur. Voyez « sudo nginx -t »."
if [ -f /etc/tourneo.conf ]; then
  # Une relance garde le port et le domaine de la première fois.
  . /etc/tourneo.conf
  SITE="/etc/nginx/sites-available/$DOMAINE"; ACTIF="/etc/nginx/sites-enabled/$DOMAINE"
else
  [ ! -e "$BASE" ] || non "$BASE existe déjà."
  ! getent passwd tourneo >/dev/null || non "l'utilisateur « tourneo » existe déjà."
  [ ! -e /usr/local/bin/tourneo ] || non "/usr/local/bin/tourneo existe déjà."
  [ ! -e /etc/systemd/system/tourneo.service ] || non "un service « tourneo » existe déjà."
  [ -z "$(ss -tlnH "sport = :$PORT")" ] || non "le port $PORT est pris. Relancez avec PORT=8766, par exemple."
fi
# Pas de « grep -q » derrière un tube : il raccroche au premier trouvé, et
# avec pipefail la commande d'avant, coupée net, ferait passer un oui pour un non.
if [ ! -e "$SITE" ] && [ -n "$(nginx -T 2>/dev/null | grep -E '(^|[[:space:];{])server_name[[:space:]]' | grep -Fw -- "$DOMAINE")" ]; then
  non "nginx sert déjà $DOMAINE dans un autre fichier."
fi
echo "Rien n'entre en conflit."

dire "2. L'utilisateur et les fichiers"
getent passwd tourneo >/dev/null || useradd --system --user-group --no-create-home --home-dir /var/lib/tourneo --shell /usr/sbin/nologin tourneo
install -d -m 755 "$BASE"
install -d -m 755 -o tourneo -g tourneo "$BASE/versions"
[ -d "$BASE/depot.git" ] || install -d -m 755 -o tourneo -g tourneo "$BASE/depot.git"
[ -f "$BASE/depot.git/HEAD" ] || runuser -u tourneo -- env -i PATH=/usr/bin:/bin HOME="$BASE/versions" git init -q --bare "$BASE/depot.git"
install -d -m 700 -o tourneo -g tourneo /var/lib/tourneo
printf 'DOMAINE=%q\nPORT=%q\nBRANCHE=%q\nDEPOT=%q\n' "$DOMAINE" "$PORT" "$BRANCHE" "$DEPOT" > /etc/tourneo.conf
chmod 600 /etc/tourneo.conf
install -m 755 "$ICI/tourneo" /usr/local/bin/tourneo
sed -e "s|@DOMAINE@|$DOMAINE|g" -e "s|@PORT@|$PORT|g" "$ICI/tourneo.service" > /etc/systemd/system/tourneo.service
install -m 644 "$ICI/tourneo-deploiement.service" "$ICI/tourneo-deploiement.timer" /etc/systemd/system/
systemctl daemon-reload

# Les tests du moteur demandent Node. Celui du serveur s'il y en a un ; sinon
# une copie rangée dans /opt/tourneo, invisible pour vos autres sites.
VERSION_NODE=v22.24.0
node_du_serveur() { local n; for n in /usr/bin/node /usr/local/bin/node "$BASE/node"; do
  if [ -x "$n" ] && [ "$("$n" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 18 ]; then return 0; fi; done; return 1; }
if ! node_du_serveur; then
  case "$(uname -m)" in
    x86_64)  a=x64;   somme=d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2 ;;
    aarch64) a=arm64; somme=2c80687029b236cb3db838be270e061391b6cee0bf32ac9aa303a3f15c405152 ;;
    *) echo "Node manque et cette machine n'est pas prévue : installez Node 18 ou plus récent." >&2; exit 1 ;;
  esac
  echo "Node est absent : copie privée dans $BASE/node."
  t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
  curl -fsSL -o "$t/node.tar.xz" "https://nodejs.org/dist/$VERSION_NODE/node-$VERSION_NODE-linux-$a.tar.xz"
  echo "$somme  $t/node.tar.xz" | sha256sum -c --quiet
  tar -xJf "$t/node.tar.xz" -C "$t" --strip-components=2 "node-$VERSION_NODE-linux-$a/bin/node"
  install -m 755 "$t/node" "$BASE/node"
fi

dire "3. La première version"
systemctl enable -q tourneo.service
/usr/local/bin/tourneo deployer
case "$(/usr/local/bin/tourneo etat)" in *"Répond      : oui"*) ;; *) false ;; esac || { echo "Tourneo ne répond pas. Voyez : journalctl -u tourneo -n 30" >&2; exit 1; }

dire "4. Le site dans nginx"
if [ -e "$SITE" ]; then
  echo "$SITE existe déjà : laissé tel quel."
else
  sed -e "s|@DOMAINE@|$DOMAINE|g" -e "s|@PORT@|$PORT|g" "$ICI/nginx.conf" > "$SITE"
  [ -e /proc/net/if_inet6 ] || sed -i '/listen \[::\]/d' "$SITE"
  ln -s "$SITE" "$ACTIF"
  if ! erreur="$(nginx -t 2>&1)"; then
    rm -f "$ACTIF" "$SITE"
    echo "$erreur" | grep emerg >&2 || true
    echo "nginx refuse le nouveau site : il a été retiré, vos autres sites n'ont pas bougé." >&2; exit 1
  fi
  systemctl reload nginx
  echo "Ajouté. Vos autres sites n'ont pas été interrompus."
fi

dire "5. L'auto-deploy"
systemctl enable -q --now tourneo-deploiement.timer
echo "Chaque push sur « $BRANCHE » arrive ici en une minute environ, si les tests passent."

dire "Reste à faire"
if [ -e "/etc/letsencrypt/live/$DOMAINE/fullchain.pem" ]; then
  echo "Rien. Votre lien d'organisateur : sudo tourneo lien"
else
  echo "1. Chez votre hébergeur DNS, un enregistrement A : $DOMAINE vers l'adresse de ce serveur."
  echo "2. sudo certbot --nginx --redirect -d $DOMAINE"
  echo "3. sudo tourneo lien"
fi
