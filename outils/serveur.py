#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Le relais de la soirée : il met les téléphones du salon en lien avec l'écran
principal, sur le réseau de la maison et nulle part ailleurs.

    python3 outils/serveur.py

Il ne connaît aucune règle du tournoi. L'écran principal lui dépose l'état de
la soirée, les téléphones viennent le lire ; les téléphones lui déposent des
demandes, l'écran principal vient les chercher, les applique ou les refuse, et
répond. Un seul arbitre, donc jamais deux versions de la vérité.

Rien n'est écrit sur le disque, rien ne part vers Internet, et la bibliothèque
standard de Python suffit : c'est la contrepartie de l'invariant « rien ne
sort de la maison ». Éteindre le relais n'efface rien : la soirée vit dans le
navigateur de l'ordinateur qui la tient.
"""
import argparse, ipaddress, json, os, pathlib, secrets, socket, sys, threading, time, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

RACINE = pathlib.Path(__file__).resolve().parent.parent

# Un port fixe : le navigateur range les soirées par adresse, port compris.
# En changer d'une fois à l'autre donnerait l'impression d'avoir tout perdu.
PORT = 8765

ATTENTE = 20          # secondes : une écoute sans nouvelles se renouvelle
REPONSE = 8           # secondes laissées à l'écran principal pour trancher
PRESENCE = 28         # un téléphone muet depuis plus longtemps n'est plus là
LIMITE_HOTE = 12 * 1024 * 1024
LIMITE_JOUEUR = 8 * 1024
GESTES_EN_ATTENTE = 200


class Relais:
    """Ce que le relais retient, en mémoire vive. Un seul verrou pour tout."""

    def __init__(self):
        self.verrou = threading.Condition()
        self.instance = secrets.token_hex(6)   # change à chaque démarrage
        self.session = None                    # la fenêtre qui tient la soirée
        self.hote_vu = 0.0
        self.hote_ecoute = 0                   # écoutes de l'hôte en cours
        self.etat, self.codes, self.direct = None, {}, {}
        self.v_etat, self.v_direct, self.v_hote = 0, 0, 0
        self.gestes, self.reponses, self.numero = [], {}, 0
        self.attendus = set()                  # gestes dont un téléphone attend la réponse
        self.bravos = {}                       # {(joueur, jeu): combien}
        self.vus = {}                          # {joueur: dernière nouvelle}

    def hote_present(self):
        return self.hote_ecoute > 0 or time.monotonic() - self.hote_vu < 6

    def presents(self):
        t = time.monotonic()
        actuels = set(self.codes.values())
        return sorted(j for j, vu in self.vus.items() if t - vu < PRESENCE and j in actuels)

    # ── côté écran principal ────────────────────────────────────────────
    def publier(self, corps):
        with self.verrou:
            session = str(corps.get("session", ""))
            if corps.get("prise") or self.session is None:
                self.session = session
                self.v_hote += 1               # réveille la fenêtre relevée
            if session != self.session:
                return {"releve": True}
            self.hote_vu = time.monotonic()
            if "etat" in corps:
                self.etat = corps["etat"]
                self.codes = {str(c): str(j) for c, j in (corps.get("codes") or {}).items()}
                self.v_etat += 1
            if "direct" in corps:
                self.direct = corps["direct"]
                self.v_direct += 1
            self.verrou.notify_all()
            return {"ok": True}

    def ecouter_hote(self, session, connu):
        with self.verrou:
            self.hote_ecoute += 1
            try:
                self.verrou.wait_for(lambda: self.v_hote != connu or session != self.session, timeout=ATTENTE)
            finally:
                self.hote_ecoute -= 1
                self.hote_vu = time.monotonic()
            r = {"instance": self.instance, "v": self.v_hote, "presents": self.presents()}
            if self.session is not None and session != self.session:
                r["releve"] = True
                return r
            r["gestes"], self.gestes = self.gestes, []
            r["bravos"] = [{"j": j, "ep": e, "n": n} for (j, e), n in self.bravos.items()]
            self.bravos = {}
            return r

    def repondre(self, corps):
        with self.verrou:
            for rep in corps.get("reponses", []):
                if rep.get("n") in self.attendus:
                    self.reponses[rep["n"]] = {"ok": bool(rep.get("ok")), "texte": str(rep.get("texte") or "")}
            self.verrou.notify_all()
            return {"ok": True}

    # ── côté téléphones ─────────────────────────────────────────────────
    def _saluer(self, joueur):
        """Note le passage d'un téléphone ; prévient l'hôte s'il vient d'arriver."""
        avant = joueur in self.presents()
        self.vus[joueur] = time.monotonic()
        if not avant:
            self.v_hote += 1
            self.verrou.notify_all()

    def suivre(self, code, v_etat, v_direct):
        with self.verrou:
            joueur = self.codes.get(code)
            if joueur:
                self._saluer(joueur)
            present = self.hote_present()
            self.verrou.wait_for(lambda: self.v_etat != v_etat or self.v_direct != v_direct, timeout=ATTENTE
                                 if present else 3)
            joueur = self.codes.get(code)
            if joueur:
                self._saluer(joueur)
            r = {"e": self.v_etat, "d": self.v_direct, "hote": self.hote_present(), "direct": self.direct}
            if self.etat is None:
                r["attente"] = True
            elif not joueur:
                r["inconnu"] = True
            else:
                r["moi"] = joueur
                if self.v_etat != v_etat:
                    r["etat"] = self.etat
            return r

    def geste(self, corps):
        with self.verrou:
            joueur = self.codes.get(str(corps.get("code", "")))
            if not joueur:
                return {"ok": False, "texte": "Ce code ne mène plus à personne. Scanne-le de nouveau."}
            self._saluer(joueur)
            if not self.hote_present():
                return {"ok": False, "texte": "L'écran principal est fermé. Réessaie dès qu'il est rouvert."}
            if len(self.gestes) >= GESTES_EN_ATTENTE:
                return {"ok": False, "texte": "Trop de monde en même temps. Réessaie dans un instant."}
            self.numero += 1
            n = self.numero
            # Le joueur vient du code, jamais de la demande : personne ne
            # peut choisir à la place d'un autre.
            g = {k: corps.get(k) for k in ("type", "ep", "p", "val")}
            g.update(n=n, j=joueur)
            self.gestes.append(g)
            self.attendus.add(n)
            self.v_hote += 1
            self.verrou.notify_all()
            self.verrou.wait_for(lambda: n in self.reponses, timeout=REPONSE)
            self.attendus.discard(n)
            self.gestes = [x for x in self.gestes if x["n"] != n]
            return self.reponses.pop(n, {"ok": False, "texte": "L'écran principal n'a pas répondu. Réessaie."})

    def bravo(self, corps):
        with self.verrou:
            joueur = self.codes.get(str(corps.get("code", "")))
            if not joueur:
                return {"ok": False}
            self._saluer(joueur)
            try:
                n = max(1, min(25, int(corps.get("n", 1))))
            except (TypeError, ValueError):
                n = 1
            cle = (joueur, str(corps.get("ep", ""))[:40])
            self.bravos[cle] = min(500, self.bravos.get(cle, 0) + n)
            self.v_hote += 1
            self.verrou.notify_all()
            return {"ok": True}


def est_locale(adresse):
    try:
        return ipaddress.ip_address(adresse).is_loopback
    except ValueError:
        return False


def adresses_reseau():
    """Les adresses de cet ordinateur dans la maison, la plus probable d'abord."""
    trouvees = []
    # Ouvrir un socket UDP n'envoie rien : on demande seulement au système par
    # quelle carte il passerait. L'adresse visée est réservée aux exemples.
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1", 9))
            trouvees.append(s.getsockname()[0])
    except OSError:
        pass
    try:
        trouvees += socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        pass
    propres = []
    for a in trouvees:
        ip = ipaddress.ip_address(a)
        if a not in propres and not ip.is_loopback and not ip.is_unspecified and not ip.is_link_local:
            propres.append(a)
    return propres


def page():
    """Le fichier unique : celui de dist/ s'il existe, sinon celui du dépôt."""
    for f in (RACINE / "dist" / "tourneo.html", RACINE / "tourneo.html"):
        if f.exists():
            return f.read_text(encoding="utf-8")
    return None


def fabrique_guichet(relais, port, adresses):
    noms = {"localhost", socket.gethostname().lower(), socket.gethostname().lower() + ".local"}

    class Guichet(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        server_version = "Tourneo"
        sys_version = ""

        def log_message(self, *a):
            pass

        # ── réponses ────────────────────────────────────────────────────
        def _envoyer(self, statut, contenu, genre, entetes=()):
            self.send_response(statut)
            self.send_header("Content-Type", genre)
            self.send_header("Content-Length", str(len(contenu)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            for k, v in entetes:
                self.send_header(k, v)
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(contenu)

        def _json(self, objet, statut=200):
            self._envoyer(statut, json.dumps(objet, ensure_ascii=False).encode("utf-8"),
                          "application/json; charset=utf-8")

        def _texte(self, statut, texte):
            self._envoyer(statut, texte.encode("utf-8"), "text/plain; charset=utf-8")

        # ── filtres ─────────────────────────────────────────────────────
        def _hote_demande(self):
            return (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]").lower()

        def _nom_connu(self):
            """Refuse les noms de domaine étrangers : une page malveillante
            ouverte ailleurs ne doit pas pouvoir se faire passer pour nous."""
            h = self._hote_demande()
            try:
                ipaddress.ip_address(h)
                return True
            except ValueError:
                return h in noms

        def _admis(self, hote):
            # Un en-tête maison : un autre site ne peut pas l'ajouter sans une
            # permission que ce relais n'accorde jamais.
            if not self._nom_connu() or self.headers.get("X-Tourneo") != "1":
                self._json({"erreur": "refusé"}, 403)
                return False
            if hote and not est_locale(self.client_address[0]):
                self._json({"erreur": "réservé à l'ordinateur qui tient la soirée"}, 403)
                return False
            return True

        # ── lecture ─────────────────────────────────────────────────────
        def do_HEAD(self):
            self.do_GET()

        def do_GET(self):
            url = urlsplit(self.path)
            q = {k: v[0] for k, v in parse_qs(url.query).items()}

            def nombre(cle):
                try:
                    return int(q.get(cle, "-1"))
                except ValueError:
                    return -1

            if url.path == "/api/hote/ecouter":
                if self._admis(True):
                    r = relais.ecouter_hote(q.get("session", ""), nombre("v"))
                    r["adresses"], r["port"] = adresses(), port
                    self._json(r)
                return
            if url.path == "/api/joueur/suivre":
                if self._admis(False):
                    self._json(relais.suivre(q.get("code", ""), nombre("e"), nombre("d")))
                return
            if not self._nom_connu():
                return self._texte(403, "Adresse inconnue.")
            if url.path in ("/", "/tourneo.html"):
                # Une seule adresse pour l'écran principal : « localhost » et
                # « 127.0.0.1 » sont deux tiroirs différents pour le navigateur.
                if self._hote_demande() == "localhost":
                    return self._envoyer(302, b"", "text/plain", [("Location", f"http://127.0.0.1:{port}/")])
                html = page()
                if html is None:
                    return self._texte(500, "tourneo.html est introuvable. Lancez outils/build.py.")
                role = "hote" if est_locale(self.client_address[0]) else "invite"
                html = html.replace('<html lang="fr-CA">', f'<html lang="fr-CA" data-serveur="{role}">', 1)
                return self._envoyer(200, html.encode("utf-8"), "text/html; charset=utf-8")
            if url.path == "/favicon.ico":
                return self._envoyer(204, b"", "image/x-icon")
            self._texte(404, "Rien ici.")

        # ── écriture ────────────────────────────────────────────────────
        def do_POST(self):
            chemin = urlsplit(self.path).path
            routes = {"/api/hote/publier": (relais.publier, True), "/api/hote/repondre": (relais.repondre, True),
                      "/api/joueur/geste": (relais.geste, False), "/api/joueur/bravo": (relais.bravo, False)}
            try:
                taille = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                taille = -1
            action, hote = routes.get(chemin, (None, False))
            if taille < 0 or taille > (LIMITE_HOTE if hote else LIMITE_JOUEUR):
                self.close_connection = True      # le corps n'est pas lu : on raccroche
                return self._json({"erreur": "trop gros"}, 413)
            corps = self.rfile.read(taille)
            if action is None:
                return self._texte(404, "Rien ici.")
            if not self._admis(hote):
                return
            try:
                donnees = json.loads(corps.decode("utf-8"))
                if not isinstance(donnees, dict):
                    raise ValueError
            except ValueError:
                return self._json({"erreur": "illisible"}, 400)
            self._json(action(donnees))

    return Guichet


class Serveur(ThreadingHTTPServer):
    daemon_threads = True
    # Sous Windows, cette option laisserait deux relais prendre le même port
    # sans se plaindre, et les téléphones parleraient à l'un des deux au hasard.
    allow_reuse_address = os.name != "nt"

    def handle_error(self, request, client_address):
        # Un téléphone qui se verrouille coupe sa connexion : c'est normal.
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            super().handle_error(request, client_address)


def demarrer(port=PORT, adresse=None):
    """Ouvre le relais et le retourne, prêt à servir."""
    relais = Relais()

    def adresses():
        return [adresse] if adresse else adresses_reseau()

    serveur = Serveur(("0.0.0.0", port), BaseHTTPRequestHandler)
    serveur.RequestHandlerClass = fabrique_guichet(relais, serveur.server_address[1], adresses)
    serveur.relais = relais
    return serveur


def reconstruire():
    """Assemble dist/ avant de servir, pour ne jamais montrer une version d'hier."""
    if not (RACINE / "src").is_dir():
        return
    sys.path.insert(0, str(RACINE / "outils"))
    try:
        import build
        build.main()
    except (SystemExit, Exception) as e:
        print("Assemblage impossible, on sert la version existante :", e)


def main():
    for flux in (sys.stdout, sys.stderr):
        try:
            flux.reconfigure(errors="replace")
        except AttributeError:
            pass
    p = argparse.ArgumentParser(description="Relie les téléphones du salon à l'écran principal.")
    p.add_argument("--port", type=int, default=PORT, help="à ne changer que si %(default)s est pris")
    p.add_argument("--adresse", help="l'adresse de cet ordinateur sur le Wi-Fi, si la bonne n'est pas trouvée")
    p.add_argument("--sans-ouvrir", action="store_true", help="ne pas ouvrir le navigateur")
    p.add_argument("--sans-construire", action="store_true", help="servir le fichier tel quel")
    o = p.parse_args()

    if not o.sans_construire:
        reconstruire()
    ici = f"http://127.0.0.1:{o.port}/"
    try:
        serveur = demarrer(o.port, o.adresse)
    except OSError:
        print(f"\nLe port {o.port} est déjà pris. Tourneo tourne sans doute dans une autre fenêtre :")
        print(f"ouvrez {ici}")
        print("Sinon, fermez l'autre programme et relancez.")
        return 1

    ailleurs = o.adresse or (adresses_reseau() or [None])[0]
    print("\nTourneo est prêt.\n")
    print(f"  Écran principal : {ici}")
    if ailleurs:
        print(f"  Téléphones      : http://{ailleurs}:{o.port}/  (ou scannez le code à côté de chaque nom)")
    else:
        print("  Téléphones      : aucun réseau trouvé. Branchez cet ordinateur au Wi-Fi de la maison.")
    print("\nLaissez cette fenêtre ouverte pendant la soirée. Ctrl+C pour arrêter.")
    if os.name == "nt":
        print("Si Windows demande la permission, autorisez les réseaux privés.")
    if not o.sans_ouvrir:
        webbrowser.open(ici)
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        print("\nÀ la prochaine.")
    finally:
        serveur.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
