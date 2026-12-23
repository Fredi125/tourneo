#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Le relais de la soirée : il met les téléphones en lien avec l'écran principal.

    python3 outils/serveur.py                                    à la maison
    python3 outils/serveur.py --en-ligne https://mon.domaine.ca  sur un serveur

Il ne connaît aucune règle du tournoi. L'écran principal lui dépose l'état de
la soirée, les téléphones viennent le lire ; les téléphones lui déposent des
demandes, l'écran principal vient les chercher, les applique ou les refuse, et
répond. Un seul arbitre, donc jamais deux versions de la vérité.

À la maison, rien n'est écrit sur le disque et rien ne part vers Internet.
Éteindre le relais n'efface rien : la soirée vit dans le navigateur de
l'ordinateur qui la tient, et c'est cet ordinateur, reconnu à son adresse, qui
a le droit de la tenir.

En ligne, deux choses changent. On ne reconnaît plus personne à son adresse —
derrière un serveur web, tout le monde a la même — donc c'est une clé qui fait
l'organisateur. Et on s'inscrit avant la soirée, quand l'écran principal est
éteint : le relais garde alors la dernière soirée publiée et une file de
demandes, sur son propre disque. Il ne les applique pas pour autant : la file
attend l'écran principal, qui reste seul arbitre.
"""
import argparse, base64, hashlib, hmac, ipaddress, json, os, pathlib, re, secrets, signal
import socket, sys, threading, time, unicodedata, webbrowser, zipfile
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
# Un portrait pris au téléphone, réduit par lui avant de partir. Il voyage avec
# le geste ou l'inscription qui le pose.
PORTRAIT_MAX, LIMITE_PORTRAIT = 96 * 1024, 128 * 1024
PORTRAIT_GARDE = 10 * 60   # secondes : le temps que l'écran principal le réclame
# Les images que Fred apporte : réduites par son navigateur avant d'arriver.
IMAGE = re.compile(r"data:(image/(?:webp|jpeg|png));base64,([A-Za-z0-9+/]+={0,2})\Z")
REF_IMAGE = re.compile(r"@[A-Za-z0-9]{8,24}\Z")
IMAGE_MAX, IMAGES_MAX = 120 * 1024, 800
# L'album : des photos déjà réduites par l'appareil qui les envoie. Combien
# chacun peut en mettre, c'est l'écran principal qui le dit.
PHOTO = re.compile(r"data:image/jpeg;base64,([A-Za-z0-9+/]+={0,2})\Z")
REF_PHOTO = re.compile(r"[A-Za-z0-9]{24}\Z")
PHOTO_MAX, MINI_MAX, LIMITE_PHOTO = 2560 * 1024, 90 * 1024, 4 * 1024 * 1024
PHOTOS_MAX, PHOTOS_PAR_PERSONNE = 1500, 30
ALBUM_MAX, ALBUM_MAX_MAISON = 1536 * 1024 * 1024, 400 * 1024 * 1024
GESTES_EN_ATTENTE = 200
ECOUTES_MAX = 300     # au-delà, ce n'est plus une soirée d'amis

# Ce qui peut attendre l'ouverture de la soirée : rien qui touche une partie.
DIFFERABLES = ("envie", "apporte", "propose", "propose-retire", "nom", "couleur", "cri", "portrait", "presence")
INSCRIPTIONS_EN_ATTENTE = 60
# Les copies de sûreté : une aux dix minutes au plus, les dernières au complet,
# puis une par jour.
COPIE_DELAI, COPIES_RECENTES, COPIES_JOURS = 10 * 60, 24, 14
DEMANDES_PAR_PERSONNE = 80
# Un mot de passe d'homme se devine, une clé non : on compte les essais ratés,
# tous visiteurs confondus, puisque derrière un serveur web ils se ressemblent.
ESSAIS_MAX, ESSAIS_FENETRE = 10, 15 * 60
MOT_DE_PASSE_MIN = 8
# Quatre caractères font 923 521 codes : à ce rythme, les essayer tous
# prendrait des mois. Le lien d'invitation, lui, n'est jamais bloqué.
CODES_MAX = 40
# Le même alphabet que l'écran principal : ni 0/O, ni 1/I/L.
ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


def court(v, n):
    return " ".join(str(v if v is not None else "").split())[:n]


class Coffre:
    """Le disque, en ligne seulement : la clé de l'organisateur et la soirée."""

    def __init__(self, dossier):
        self.dossier = pathlib.Path(dossier)
        self.dossier.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.fichier = self.dossier / "soiree.json"

    def _ecrire(self, fichier, texte):
        # D'abord à côté, ensuite à la place : une panne au mauvais moment
        # laisse l'ancienne version entière plutôt qu'une moitié de nouvelle.
        neuf = fichier.with_name(fichier.name + ".neuf")
        with open(os.open(neuf, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f:
            f.write(texte)
            f.flush()
            os.fsync(f.fileno())
        os.replace(neuf, fichier)

    def cle(self):
        f = self.dossier / "organisateur.cle"
        if not f.exists():
            self._ecrire(f, secrets.token_urlsafe(24))
        return f.read_text(encoding="utf-8").strip()

    @staticmethod
    def _hacher(mdp, sel):
        # Lent exprès : si ce fichier fuyait, chaque essai coûterait cher.
        return hashlib.scrypt(unicodedata.normalize("NFKC", mdp).encode("utf-8"),
                              salt=bytes.fromhex(sel), n=2 ** 14, r=8, p=1, maxmem=64 * 1024 * 1024).hex()

    def acces(self):
        """Le nom et l'empreinte du mot de passe de l'organisateur, s'il en a choisi un."""
        try:
            return json.loads((self.dossier / "acces.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None

    def poser_acces(self, nom, mdp):
        if not mdp:
            (self.dossier / "acces.json").unlink(missing_ok=True)
            return
        sel = secrets.token_hex(16)
        self._ecrire(self.dossier / "acces.json", json.dumps({"nom": nom, "sel": sel, "empreinte": self._hacher(mdp, sel)}))

    def reconnait(self, nom, mdp):
        a = self.acces()
        # Le calcul se fait même pour un nom inconnu : répondre plus vite
        # dirait lesquels existent.
        bon = hmac.compare_digest(self._hacher(mdp, a["sel"]), a["empreinte"])
        return bon and court(nom, 40).casefold() == a["nom"].casefold()

    def lire(self):
        if not self.fichier.exists():
            return {}
        try:
            o = json.loads(self.fichier.read_text(encoding="utf-8"))
            return o if isinstance(o, dict) else {}
        except ValueError:
            # On ne l'efface pas : quelqu'un pourra peut-être le réparer.
            os.replace(self.fichier, self.fichier.with_name("soiree.abimee.json"))
            print("La soirée enregistrée est illisible, mise de côté : soiree.abimee.json", file=sys.stderr)
            return {}

    def garder(self, texte):
        self._ecrire(self.fichier, texte)

    # Les copies de sûreté. Le nom du fichier dit quand ; il fait aussi l'ordre.
    def _copies(self):
        d = self.dossier / "copies"
        d.mkdir(exist_ok=True, mode=0o700)
        return sorted((f for f in d.glob("*.json") if f.stem.isdigit()), key=lambda f: int(f.stem), reverse=True)

    def copier(self, o):
        """Pose une copie, puis fait le ménage : les plus récentes restent
        toutes, les autres à raison d'une par jour."""
        faites = self._copies()
        q = max([int(time.time() * 1000)] + [int(f.stem) + 1 for f in faites[:1]])
        self._ecrire(self.dossier / "copies" / f"{q}.json", json.dumps(o, ensure_ascii=False, separators=(",", ":")))
        jours = set()
        for i, f in enumerate(self._copies()):
            jour = time.strftime("%Y-%m-%d", time.localtime(int(f.stem) / 1000))
            if i >= COPIES_RECENTES and (jour in jours or len(jours) >= COPIES_JOURS):
                f.unlink(missing_ok=True)
            jours.add(jour)

    def lire_copie(self, q):
        try:
            o = json.loads((self.dossier / "copies" / f"{int(q)}.json").read_text(encoding="utf-8"))
            return o if isinstance(o, dict) else None
        except (OSError, ValueError):
            return None

    def lire_copies(self):
        """[(q, copie)] de la plus récente à la plus ancienne."""
        return [(f.stem, o) for f in self._copies() for o in [self.lire_copie(f.stem)] if o]

    # Les images à part : la soirée se réécrit à chaque point, elles jamais.
    def lire_images(self):
        try:
            o = json.loads((self.dossier / "images.json").read_text(encoding="utf-8"))
            return {str(r): str(d) for r, d in o.items()} if isinstance(o, dict) else {}
        except (OSError, ValueError):
            return {}

    def garder_images(self, images):
        self._ecrire(self.dossier / "images.json", json.dumps(images, separators=(",", ":")))


class Album:
    """Les photos de la soirée, hors de la soirée elle-même : elles ne passent
    ni par l'annulation ni par l'écran principal, donc on peut en envoyer même
    quand il est fermé. En ligne, un fichier par photo ; à la maison, où rien ne
    s'écrit sur le disque, elles vivent en mémoire le temps que le relais roule."""

    def __init__(self, coffre=None):
        self.coffre, self.dossier = coffre, coffre and coffre.dossier / "album"
        self.octets, self.photos = {}, []     # [{r, j, s, t, w, h, o}], dans l'ordre d'arrivée
        self.max_octets = ALBUM_MAX if coffre else ALBUM_MAX_MAISON
        # Une version qui repart de l'heure : un téléphone resté ouvert pendant
        # un redémarrage ne doit pas croire que rien n'a changé.
        self.v = int(time.time() * 1000)
        self.billet = secrets.token_urlsafe(18)   # ouvre l'archive complète, sans code dans l'adresse
        if coffre:
            self.dossier.mkdir(exist_ok=True, mode=0o700)
            try:
                l = json.loads((self.dossier / "album.json").read_text(encoding="utf-8"))
                self.photos = [p for p in l if REF_PHOTO.match(p["r"]) and (self.dossier / (p["r"] + ".jpg")).exists()]
            except (OSError, ValueError, KeyError, TypeError):
                # L'index se refait à partir des fichiers : des photos sans nom
                # valent mieux que pas de photos.
                self.photos = [{"r": f.stem, "j": "", "s": "", "t": int(f.stat().st_mtime * 1000), "w": 4, "h": 3, "o": f.stat().st_size}
                               for f in sorted(self.dossier.glob("*.jpg"), key=lambda f: f.stat().st_mtime) if REF_PHOTO.match(f.stem)]

    def _noter(self):
        self.v += 1
        if self.coffre:
            self.coffre._ecrire(self.dossier / "album.json", json.dumps(self.photos, separators=(",", ":")))

    def poser(self, ref, sorte, octets):
        if not self.coffre:
            self.octets[ref + sorte] = octets
            return
        f = self.dossier / f"{ref}{sorte}.jpg"
        with open(os.open(f, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "wb") as s:
            s.write(octets)

    def lire(self, ref, sorte=""):
        if not self.coffre:
            return self.octets.get(ref + sorte)
        try:
            return (self.dossier / f"{ref}{sorte}.jpg").read_bytes()
        except OSError:
            return None

    def ajouter(self, p):
        self.photos = self.photos + [p]
        self._noter()

    def oter(self, refs):
        self.photos = [p for p in self.photos if p["r"] not in refs]
        self._noter()
        for r in refs:
            for sorte in ("", ".mini"):
                self.octets.pop(r + sorte, None)
                if self.coffre:
                    (self.dossier / f"{r}{sorte}.jpg").unlink(missing_ok=True)

    @staticmethod
    def octets_de(donnees, limite):
        """Les octets d'une photo reçue, ou rien si ce n'en est pas une."""
        m = PHOTO.match(donnees) if isinstance(donnees, str) and len(donnees) < limite * 4 // 3 + 60 else None
        try:
            o = base64.b64decode(m[1], validate=True) if m else b""
        except ValueError:
            return None
        return o if o[:3] == b"\xff\xd8\xff" and len(o) <= limite else None

    @staticmethod
    def nom(p):
        return "tourneo-" + time.strftime("%Y-%m-%d-%Hh%M-%S", time.localtime(p["t"] / 1000)) + "-" + p["r"][:4] + ".jpg"


class Relais:
    """Ce que le relais retient. Un seul verrou pour tout."""

    def __init__(self, coffre=None):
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
        self.ecoutes = 0
        # En ligne seulement. La file garde l'ordre d'arrivée ; ses numéros
        # servent à l'écran principal pour dire ce qu'il a traité.
        self.coffre, self.sale, self.plume = coffre, False, threading.Lock()
        self.invitation, self.code_court, self.prive = "", "", None
        self.file, self.v_file = [], 0
        self.portier, self.rates, self.codes_rates = threading.Lock(), [], []
        self.images, self.images_sales = coffre.lire_images() if coffre else {}, False
        self.refs, self.deposees = set(), {}   # images que l'hôte réclame ; portraits tout juste arrivés
        self.album, self.regle_album = Album(coffre), {"soiree": "", "max": PHOTOS_PAR_PERSONNE}
        self.resume, self.copies = "", []      # ce que l'hôte dit de la soirée ; [{q, resume, refs}]
        self.agenda = ""                       # le fichier de calendrier, écrit par l'hôte et rendu tel quel
        if coffre:
            self._reprendre_du_disque(coffre.lire())
            self._relire_les_copies()

    def _reprendre_du_disque(self, o):
        self.etat, self.prive = o.get("etat"), o.get("prive")
        self.codes, self.direct = o.get("codes") or {}, o.get("direct") or {}
        self.invitation, self.code_court = o.get("invitation") or "", o.get("code_court") or ""
        self.resume, self.refs = o.get("resume") or "", set(o.get("refs") or [])
        self.agenda = o.get("agenda") or ""
        self.regle_album = o.get("regle_album") or self.regle_album
        self.file = o.get("file") or []
        self.v_etat, self.v_file, self.numero = (int(o.get(k) or 0) for k in ("v_etat", "v_file", "numero"))

    def garder(self):
        """Pose la soirée sur le disque si quelque chose a bougé. Une seule
        plume : à l'arrêt, on attend celle du gardien avant de partir."""
        with self.plume:
            with self.verrou:
                if not self.coffre or not self.sale:
                    return
                self.sale = False
                images, self.images_sales = dict(self.images) if self.images_sales else None, False
                texte = json.dumps(dict({k: getattr(self, k) for k in (
                    "etat", "prive", "codes", "direct", "invitation", "code_court", "file", "v_etat", "v_file", "numero", "resume", "agenda", "regle_album")},
                    refs=sorted(self.refs)),
                    ensure_ascii=False, separators=(",", ":"))
            try:
                if images is not None:
                    self.coffre.garder_images(images)
                self.coffre.garder(texte)
            except OSError as e:
                self.sale, self.images_sales = True, self.images_sales or images is not None
                print("La soirée n'a pas pu être enregistrée :", e, file=sys.stderr)

    def _bouge(self):
        self.sale = True
        self.verrou.notify_all()

    # Ce que les téléphones comparent : la soirée, ou leurs propres demandes.
    def version(self):
        return self.v_etat + self.v_file

    def demandes_de(self, code):
        return [g for g in self.file if g["code"] == code]

    def _qui(self, code):
        """Le nom sous lequel les autres connaissent quelqu'un : son numéro de
        joueur, ou un numéro d'attente tant que l'hôte ne l'a pas accueilli."""
        if code in self.codes:
            return self.codes[code]
        return next((f"i{g['n']}" for g in self.file if g["code"] == code and g["type"] == "inscription"), None)

    def file_publique(self):
        """La file telle que tout le monde peut la lire : sans aucun code, qui
        ouvrirait la page de quelqu'un d'autre."""
        noms = {c: self._qui(c) for c in {g["code"] for g in self.file}}
        return [dict({k: v for k, v in g.items() if k != "code"}, j=noms[g["code"]]) for g in self.file]

    def en_attente(self, code):
        return any(g["type"] == "inscription" for g in self.demandes_de(code))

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
                self._copier_avant(bool(corps.get("jalon")))
                self.resume = court(corps.get("resume"), 80)
                self.agenda = str(corps.get("agenda") or "")[:2000]
            # Avant l'état : un téléphone prévenu trop tôt demanderait une
            # image qui n'est pas encore là.
            manque = self._ranger_images(corps)
            if "etat" in corps:
                self.etat = corps["etat"]
                self.codes = {str(c): str(j) for c, j in (corps.get("codes") or {}).items()}
                self.v_etat += 1
            if isinstance(corps.get("album"), dict):
                regle = {"soiree": court(corps["album"].get("soiree"), 40), "max": self._entier(corps["album"].get("max"), 0, 500)}
                if regle != self.regle_album:
                    self.regle_album = regle
                    self.album.v += 1
            if "direct" in corps:
                self.direct = corps["direct"]
                self.v_direct += 1
            if self.coffre:
                if "invitation" in corps:
                    self.invitation = str(corps["invitation"] or "")
                    self.code_court = str(corps.get("code") or "").upper()
                if "prive" in corps:
                    self.prive = corps["prive"]
                self._purger(set(corps.get("faits") or []))
            self._bouge()
            return {"ok": True, "v": self.v_etat, "manque": manque}

    # ── l'album ─────────────────────────────────────────────────────────
    @staticmethod
    def _entier(v, bas, haut, sinon=0):
        try:
            return max(bas, min(haut, int(v)))
        except (TypeError, ValueError, OverflowError):
            return sinon

    def _nouvel_album(self):
        self.v_hote += 1
        self.verrou.notify_all()

    def voir_album(self, joueur=None):
        """Ce que chacun peut lire. `joueur` : à qui appartient cette page."""
        with self.verrou:
            return {"ok": True, "v": self.album.v, "billet": self.album.billet, "max": self.regle_album["max"],
                    "soiree": self.regle_album["soiree"], "garde": bool(self.coffre),
                    "photos": [{k: p[k] for k in ("r", "j", "s", "t", "w", "h")} for p in self.album.photos]}

    def deposer_photo(self, corps, joueur=None):
        """`joueur` : son auteur, ou rien quand c'est l'organisateur."""
        def plein():
            if joueur is not None:
                prises = sum(p["j"] == joueur and p["s"] == self.regle_album["soiree"] for p in self.album.photos)
                if not self.regle_album["max"]:
                    return "L'organisateur a fermé l'album."
                if prises >= self.regle_album["max"]:
                    return f"Tu as déjà mis tes {self.regle_album['max']} photos. Retires-en une pour faire de la place."
            if len(self.album.photos) >= PHOTOS_MAX or sum(p["o"] for p in self.album.photos) >= self.album.max_octets:
                return "L'album est plein. L'organisateur peut le télécharger, puis le vider."
            return None

        photo, mini = Album.octets_de(corps.get("photo"), PHOTO_MAX), Album.octets_de(corps.get("mini"), MINI_MAX)
        if not photo or not mini:
            return {"ok": False, "texte": "Cette photo ne passe pas. Essaies-en une autre."}
        with self.verrou:
            refus = plein()
        if refus:
            return {"ok": False, "plein": True, "texte": refus}
        ref = "".join(secrets.choice(ALPHABET) for _ in range(24))
        t = int(time.time() * 1000)
        # Une photo choisie dans le téléphone garde son heure à elle ; une
        # horloge déréglée n'envoie pas la sienne en l'an 2040.
        prise = self._entier(corps.get("prise"), 0, 2 ** 53)
        try:
            # Hors du verrou : un disque lent n'arrête pas la soirée.
            self.album.poser(ref, "", photo)
            self.album.poser(ref, ".mini", mini)
            with self.verrou:
                refus = plein()               # deux envois en même temps, une seule place
                if not refus:
                    self.album.ajouter({"r": ref, "j": joueur or "", "s": self.regle_album["soiree"],
                                        "t": prise if t - 400 * 86400000 < prise <= t else t, "o": len(photo) + len(mini),
                                        "w": self._entier(corps.get("w"), 1, 9999, 4), "h": self._entier(corps.get("h"), 1, 9999, 3)})
                    self._nouvel_album()
        except OSError as e:
            print("Une photo n'a pas pu être gardée :", e, file=sys.stderr)
            refus = "Le serveur n'a plus de place. Préviens l'organisateur."
        if refus:
            self.album.oter({ref})
            return {"ok": False, "plein": True, "texte": refus}
        return {"ok": True, "r": ref}

    def retirer_photo(self, corps, joueur=None):
        """Chacun retire les siennes ; l'organisateur, n'importe laquelle."""
        with self.verrou:
            p = next((p for p in self.album.photos if p["r"] == corps.get("r")), None)
            if p and joueur is not None and p["j"] != joueur:
                return {"ok": False, "texte": "Seule la personne qui l'a prise peut la retirer."}
            if p:
                self.album.oter({p["r"]})
                self._nouvel_album()
            return {"ok": True}

    def vider_album(self, corps):
        with self.verrou:
            self.album.oter({p["r"] for p in self.album.photos})
            self._nouvel_album()
            return {"ok": True}

    def joueur_du_code(self, code):
        with self.verrou:
            return self.codes.get(str(code or ""))

    # ── les copies de sûreté ────────────────────────────────────────────
    def _relire_les_copies(self):
        self.copies = [{"q": q, "resume": o.get("resume") or "", "refs": o.get("refs") or []} for q, o in self.coffre.lire_copies()]

    def _copier_avant(self, jalon):
        """Garde la soirée telle qu'elle est, avant que la suivante l'écrase.
        L'écran principal dit quand c'est important ; le reste du temps, une
        copie aux dix minutes suffit."""
        if not self.coffre or not self.etat or not self.resume:
            return
        derniere = int(self.copies[0]["q"]) / 1000 if self.copies else 0
        if not jalon and time.time() - derniere < COPIE_DELAI:
            return
        prive = {k: v for k, v in (self.prive or {}).items() if k != "invitation"}
        try:
            self.coffre.copier({"resume": self.resume, "etat": self.etat, "codes": self.codes, "direct": self.direct,
                                "prive": prive, "refs": sorted(self.refs)})
            self._relire_les_copies()
        except OSError as e:
            print("La copie de sûreté n'a pas pu se faire :", e, file=sys.stderr)

    def lister_copies(self):
        with self.verrou:
            return {"copies": [{"q": c["q"], "quand": int(c["q"]), "resume": c["resume"]} for c in self.copies]}

    def _ranger_images(self, corps):
        """Prend les images qui arrivent, oublie celles dont plus personne ne
        se sert, et dit lesquelles manquent."""
        for ref, donnees in (corps.get("images") or {}).items():
            if REF_IMAGE.match(ref) and isinstance(donnees, str) and len(donnees) <= IMAGE_MAX and IMAGE.match(donnees):
                self.images[ref], self.images_sales = donnees, True
        if not isinstance(corps.get("refs"), list):
            return []
        voulues = [r for r in corps["refs"] if isinstance(r, str) and REF_IMAGE.match(r)][:IMAGES_MAX]
        self.refs = set(voulues)
        t = time.monotonic()
        self.deposees = {r: d for r, d in self.deposees.items() if t - d[1] < PORTRAIT_GARDE}
        # Un portrait qui attend dans la file, ou qui vient d'arriver, n'est
        # pas encore connu de l'écran principal : ce n'est pas une raison pour
        # le jeter.
        garde = self.refs | self._refs_de_la_file() | set(self.deposees) | {r for c in self.copies for r in c["refs"]}
        gardees = {r: d for r, d in self.images.items() if r in garde}
        if len(gardees) != len(self.images):
            self.images, self.images_sales = gardees, True
        return [r for r in voulues if r not in gardees]

    def _refs_de_la_file(self):
        return {r for g in self.file for r in (g.get("val"), g.get("portrait")) if isinstance(r, str) and REF_IMAGE.match(r)}

    def _deposer_portrait(self, code, donnees):
        """Range la photo de quelqu'un et rend sa référence, ou rien si ce
        n'en est pas une. Celles qu'il a envoyées avant et que plus rien ne
        réclame s'en vont : changer dix fois de tête n'en laisse pas dix."""
        if not isinstance(donnees, str) or len(donnees) > PORTRAIT_MAX or not IMAGE.match(donnees):
            return ""
        utiles = self.refs | self._refs_de_la_file()
        for r in [r for r, d in self.deposees.items() if d[0] == code and r not in utiles]:
            self.images.pop(r, None)
            del self.deposees[r]
        ref = "@" + "".join(secrets.choice(ALPHABET) for _ in range(12))
        self.images[ref], self.deposees[ref] = donnees, (code, time.monotonic())
        self.images_sales = self.sale = True
        return ref

    def image(self, ref):
        """(genre, octets) d'une image. Qui connaît sa référence peut la voir :
        elle est tirée au hasard et ne se trouve que dans la soirée."""
        with self.verrou:
            m = IMAGE.match(self.images.get("@" + ref, ""))
        try:
            return (m[1], base64.b64decode(m[2], validate=True)) if m else None
        except ValueError:
            return None

    def _purger(self, faits):
        """Retire ce que l'écran principal a traité, et ce que plus personne
        ne réclame : les demandes d'un joueur retiré de la soirée."""
        reste = [g for g in self.file if g["n"] not in faits]
        vivants = set(self.codes) | {g["code"] for g in reste if g["type"] == "inscription"}
        reste = [g for g in reste if g["code"] in vivants]
        if len(reste) != len(self.file):
            self.file = reste
            self.v_file += 1

    def reprendre(self):
        """L'organisateur ouvre la soirée, peut-être sur un autre appareil."""
        with self.verrou:
            return {"v": self.v_etat, "etat": self.etat, "codes": self.codes, "prive": self.prive,
                    "invitation": self.invitation, "direct": self.direct,
                    "acces": (self.coffre.acces() or {}).get("nom", "")}

    def ecouter_hote(self, session, connu):
        with self.verrou:
            self.hote_ecoute += 1
            try:
                self.verrou.wait_for(lambda: self.v_hote != connu or session != self.session, timeout=ATTENTE)
            finally:
                self.hote_ecoute -= 1
                self.hote_vu = time.monotonic()
            r = {"instance": self.instance, "v": self.v_hote, "presents": self.presents(), "a": self.album.v}
            if self.session is not None and session != self.session:
                r["releve"] = True
                return r
            r["gestes"], self.gestes = self.gestes, []
            r["file"] = self.file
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

    def suivre(self, code, v_etat, v_direct, v_album=None):
        with self.verrou:
            if self.ecoutes >= ECOUTES_MAX:
                return None
            joueur = self.codes.get(code)
            if joueur:
                self._saluer(joueur)
            present = self.hote_present()
            self.ecoutes += 1
            try:
                # En ligne, une page peut rester ouverte des jours avant la
                # soirée : pas question de la faire revenir aux trois secondes.
                self.verrou.wait_for(lambda: self.version() != v_etat or self.v_direct != v_direct
                                     or v_album is not None and self.album.v != v_album, timeout=ATTENTE
                                     if present or self.coffre else 3)
            finally:
                self.ecoutes -= 1
            joueur = self.codes.get(code)
            if joueur:
                self._saluer(joueur)
            r = {"e": self.version(), "d": self.v_direct, "a": self.album.v, "hote": self.hote_present(), "direct": self.direct}
            if self.etat is None:
                r["attente"] = True
            elif not joueur and not self.en_attente(code):
                r["inconnu"] = True
            else:
                r["moi"], r["enFile"] = joueur or self._qui(code), not joueur
                if self.version() != v_etat:
                    r["etat"], r["file"] = self.etat, self.file_publique()
            return r

    # ── entrer par un mot de passe ──────────────────────────────────────
    def entrer(self, corps):
        """Échange un nom et un mot de passe contre la clé de l'organisateur."""
        nom, mdp = str(corps.get("nom") or ""), str(corps.get("mdp") or "")[:200]
        with self.portier:
            if not self.coffre.acces():
                return {"ok": False, "texte": "Aucun mot de passe n'est encore choisi. Ouvrez votre lien secret, puis Réglages."}
            t = time.monotonic()
            self.rates = [r for r in self.rates if t - r < ESSAIS_FENETRE]
            if len(self.rates) >= ESSAIS_MAX:
                minutes = int((ESSAIS_FENETRE - (t - self.rates[0])) // 60) + 1
                return {"ok": False, "texte": f"Trop d'essais. Réessayez dans {minutes} min, ou ouvrez votre lien secret."}
            if not self.coffre.reconnait(nom, mdp):
                self.rates.append(t)
                return {"ok": False, "texte": "Nom ou mot de passe incorrect."}
            self.rates = []
            return {"ok": True, "cle": self.coffre.cle()}

    def choisir_acces(self, corps):
        nom, mdp = court(corps.get("nom"), 40), str(corps.get("mdp") or "")
        if mdp and not nom:
            return {"ok": False, "texte": "Il manque le nom."}
        if mdp and not MOT_DE_PASSE_MIN <= len(mdp) <= 200:
            return {"ok": False, "texte": f"Au moins {MOT_DE_PASSE_MIN} caractères."}
        with self.portier:
            self.coffre.poser_acces(nom, mdp)
            self.rates = []
        return {"ok": True, "acces": nom if mdp else ""}

    # ── s'inscrire avant la soirée ──────────────────────────────────────
    def programme(self, invitation):
        with self.verrou:
            if not self._invite(invitation):
                return {"ferme": True}
            return {"etat": self.etat, "file": self.file_publique()}

    def calendrier(self, cle):
        """Pour qui a l'invitation ou sa page. Le relais n'y lit rien."""
        with self.verrou:
            return self.agenda if self._invite(cle) or cle in self.codes or self.en_attente(cle) else ""

    def rejoindre(self, corps):
        """Échange le code à quatre caractères contre la vraie invitation."""
        code = re.sub(r"[^A-Z0-9]", "", str(corps.get("code") or "").upper())[:8]
        with self.verrou:
            t = time.monotonic()
            self.codes_rates = [r for r in self.codes_rates if t - r < ESSAIS_FENETRE]
            if len(self.codes_rates) >= CODES_MAX:
                return {"ok": False, "texte": "Trop d'essais en même temps. Réessaie plus tard, ou demande le lien d'invitation."}
            if self.etat is None or not self.code_court or not hmac.compare_digest(code, self.code_court):
                self.codes_rates.append(t)
                return {"ok": False, "texte": "Ce code ne mène à aucune soirée. Vérifie-le avec l'organisateur."}
            return {"ok": True, "invitation": self.invitation}

    def _invite(self, invitation):
        return bool(self.etat is not None and self.invitation
                    and hmac.compare_digest(self.invitation.encode(), str(invitation or "").encode()))

    def inscrire(self, corps):
        with self.verrou:
            if not self._invite(corps.get("invitation")):
                return {"ok": False, "texte": "Les inscriptions sont fermées. Demande un nouveau lien à l'organisateur."}
            nom = court(corps.get("nom"), 24)
            if not nom:
                return {"ok": False, "texte": "Il faut au moins une lettre."}
            if sum(g["type"] == "inscription" for g in self.file) >= INSCRIPTIONS_EN_ATTENTE:
                return {"ok": False, "texte": "Trop d'inscriptions attendent déjà. Écris à l'organisateur."}
            couleur = str(corps.get("couleur") or "")
            envies = corps.get("envies") if isinstance(corps.get("envies"), list) else []
            code = "".join(secrets.choice(ALPHABET) for _ in range(10))
            portrait = str(corps.get("portrait") or "")
            if corps.get("image"):
                portrait = self._deposer_portrait(code, corps["image"])
            elif not re.fullmatch(r":[a-z]{2,20}", portrait):
                portrait = ""
            self._ranger({"type": "inscription", "code": code, "nom": nom, "portrait": portrait,
                          "couleur": couleur if re.fullmatch(r"#[0-9A-Fa-f]{6}", couleur) else ""})
            # Une demande par envie, comme si la personne les touchait une à
            # une : elle pourra changer d'idée sur chacune.
            for e in envies[:60]:
                self._ranger({"type": "envie", "code": code, "ep": court(e, 40), "val": True})
            return {"ok": True, "code": code}

    def _ranger(self, g):
        self.numero += 1
        self.file = self.file + [dict(g, n=self.numero)]
        self.v_file += 1
        self.v_hote += 1
        self._bouge()

    def _differer(self, code, corps):
        """Note une demande pour plus tard. La dernière remplace la même
        d'avant : changer d'idée dix fois ne fait pas dix demandes."""
        type_, jeu = corps["type"], court(corps.get("ep"), 40)
        g = {"type": type_, "code": code, "ep": jeu,
             "val": bool(corps.get("val")) if type_ in ("envie", "apporte") else court(corps.get("val"), 60)}
        if type_ == "propose":
            # D'autres vont s'y inscrire avant que l'écran principal l'ait vu :
            # le jeu proposé a besoin d'un identifiant dès maintenant.
            g.update(p="1" if corps.get("p") == "1" else "", cle="p" + secrets.token_hex(5))
        else:
            self.file = [a for a in self.file
                         if not (a["code"] == code and a["type"] == type_ and a.get("ep", "") == jeu)]
        if len(self.demandes_de(code)) >= DEMANDES_PAR_PERSONNE:
            return {"ok": False, "texte": "Ça fait beaucoup de demandes. Attends l'ouverture de la soirée."}
        self._ranger(g)
        return {"ok": True}

    def geste(self, corps):
        with self.verrou:
            code = str(corps.get("code", ""))
            joueur = self.codes.get(code)
            if not joueur and not self.en_attente(code):
                return {"ok": False, "texte": "Ce code ne mène plus à personne. Scanne-le de nouveau."}
            if joueur:
                self._saluer(joueur)
            if corps.get("type") == "portrait" and corps.get("image") and (self.coffre or self.hote_present()):
                # La photo reste ici ; seule sa référence fait le voyage.
                corps["val"] = self._deposer_portrait(code, corps["image"])
                if not corps["val"]:
                    return {"ok": False, "texte": "Cette photo ne passe pas. Essaies-en une autre."}
            if self.coffre and (not joueur or not self.hote_present()):
                if corps.get("type") in DIFFERABLES:
                    return self._differer(code, corps)
                return {"ok": False, "texte": "Ça, ce sera possible quand la soirée sera ouverte."}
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
            reponse = self.reponses.pop(n, None)
            if reponse is None and self.coffre and corps.get("type") in DIFFERABLES:
                # Il vient de se fermer et on ne le savait pas encore. S'il
                # avait malgré tout reçu la demande, la refaire ne change rien.
                return self._differer(code, corps)
            return reponse or {"ok": False, "texte": "L'écran principal n'a pas répondu. Réessaie."}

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


def politique(html):
    """N'autorise que les scripts du fichier lui-même, reconnus à leur empreinte.
    Un nom de joueur qui cacherait du code resterait du texte, même si un
    échappement manquait un jour quelque part."""
    empreintes = ["'sha256-" + base64.b64encode(hashlib.sha256(s.encode("utf-8")).digest()).decode() + "'"
                  for s in re.findall(r"<script>(.*?)</script>", html, re.S)] or ["'none'"]
    return ("default-src 'none'; script-src " + " ".join(empreintes) + "; style-src 'unsafe-inline'; "
            "img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; "
            "base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


def fabrique_guichet(relais, port, adresses, domaine=None, cle=None, version=""):
    en_ligne = domaine is not None
    noms = {domaine} if en_ligne else {"localhost", socket.gethostname().lower(), socket.gethostname().lower() + ".local"}

    class Guichet(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        server_version = "Tourneo"
        sys_version = ""
        timeout = 75                           # une ligne muette finit par raccrocher

        def log_message(self, *a):
            pass

        # ── réponses ────────────────────────────────────────────────────
        def _envoyer(self, statut, contenu, genre, entetes=()):
            self.send_response(statut)
            self.send_header("Content-Type", genre)
            if statut != 304:
                self.send_header("Content-Length", str(len(contenu)))
            if not any(k == "Cache-Control" for k, _ in entetes):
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
            if en_ligne:
                return h in noms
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
            if hote and en_ligne:
                # Derrière un serveur web, toutes les requêtes viennent de la
                # même adresse : seule la clé fait l'organisateur.
                if not hmac.compare_digest((self.headers.get("X-Tourneo-Cle") or "").encode("utf-8", "replace"), cle.encode()):
                    self._json({"erreur": "réservé à l'organisateur"}, 403)
                    return False
                return True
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
                    r["adresses"], r["port"] = [] if en_ligne else adresses(), port
                    self._json(r)
                return
            if url.path == "/api/joueur/suivre":
                if self._admis(False):
                    r = relais.suivre(q.get("code", ""), nombre("e"), nombre("d"), nombre("a") if "a" in q else None)
                    self._json(r or {"erreur": "trop de monde"}, 200 if r else 503)
                return
            if url.path == "/api/hote/album":
                if self._admis(True):
                    self._json(relais.voir_album())
                return
            if url.path == "/api/joueur/album":
                if self._admis(False):
                    j = relais.joueur_du_code(q.get("code"))
                    self._json(relais.voir_album(j) if j else {"ok": False})
                return
            if en_ligne and url.path == "/api/hote/reprendre":
                if self._admis(True):
                    self._json(relais.reprendre())
                return
            if en_ligne and url.path == "/api/hote/sauvegardes":
                if self._admis(True):
                    self._json(relais.lister_copies())
                return
            if en_ligne and url.path == "/api/hote/sauvegarde":
                if self._admis(True):
                    o = relais.coffre.lire_copie(nombre("q"))
                    self._json(o or {"erreur": "introuvable"}, 200 if o else 404)
                return
            if en_ligne and url.path == "/api/invite/programme":
                if self._admis(False):
                    self._json(relais.programme(q.get("i", "")))
                return
            if not self._nom_connu():
                return self._texte(403, "Adresse inconnue.")
            if url.path.startswith("/api/image/"):
                i = relais.image(url.path[len("/api/image/"):])
                if not i:
                    return self._texte(404, "Plus d'image ici.")
                # Une référence ne change jamais de contenu : une fois suffit.
                return self._envoyer(200, i[1], i[0], [("Cache-Control", "private, max-age=31536000, immutable")])
            if en_ligne and url.path.startswith("/api/agenda/") and url.path.endswith(".ics"):
                a = relais.calendrier(url.path[len("/api/agenda/"):-4])
                if not a:
                    return self._texte(404, "Pas de date pour l'instant.")
                # Sans « attachment » : c'est ce qui fait ouvrir le calendrier d'un iPhone.
                return self._envoyer(200, a.encode("utf-8"), "text/calendar; charset=utf-8", [("Content-Disposition", 'inline; filename="soiree.ics"')])
            if url.path.startswith("/api/photo/"):
                return self._photo(url.path[len("/api/photo/"):], "d" in q)
            if url.path == "/api/album.zip":
                return self._archive(q.get("b", ""))
            if en_ligne and url.path in ("/admin", "/admin/"):
                return self._envoyer(302, b"", "text/plain", [("Location", "/#admin")])
            if en_ligne and url.path == "/api/version":
                return self._texte(200, version)
            if url.path in ("/", "/tourneo.html"):
                # Une seule adresse pour l'écran principal : « localhost » et
                # « 127.0.0.1 » sont deux tiroirs différents pour le navigateur.
                if not en_ligne and self._hote_demande() == "localhost":
                    return self._envoyer(302, b"", "text/plain", [("Location", f"http://127.0.0.1:{port}/")])
                html = page()
                if html is None:
                    return self._texte(500, "tourneo.html est introuvable. Lancez outils/build.py.")
                role = "ligne" if en_ligne else "hote" if est_locale(self.client_address[0]) else "invite"
                html = html.replace('<html lang="fr-CA">', f'<html lang="fr-CA" data-serveur="{role}">', 1)
                contenu, entetes = html.encode("utf-8"), [("Content-Security-Policy", politique(html))]
                if en_ligne:
                    # La page pèse plus d'un demi-mégaoctet et se rouvre souvent
                    # sur les données d'un téléphone : on ne la renvoie que neuve.
                    marque = '"' + hashlib.sha256(contenu).hexdigest()[:20] + '"'
                    entetes += [("Cache-Control", "no-cache"), ("ETag", marque)]
                    if marque in (self.headers.get("If-None-Match") or ""):
                        return self._envoyer(304, b"", "text/html; charset=utf-8", entetes)
                return self._envoyer(200, contenu, "text/html; charset=utf-8", entetes)
            if url.path == "/favicon.ico":
                return self._envoyer(204, b"", "image/x-icon")
            self._texte(404, "Rien ici.")

        def _photo(self, nom, a_garder):
            """Une photo, ou sa vignette. Comme les autres images, qui connaît sa
            référence peut la voir ; elle ne circule que dans la soirée."""
            ref, sorte = (nom[:-5], ".mini") if nom.endswith(".mini") else (nom, "")
            p = next((p for p in relais.album.photos if p["r"] == ref), None)
            octets = p and relais.album.lire(ref, sorte)
            if not octets:
                return self._texte(404, "Plus de photo ici.")
            entetes = [("Cache-Control", "private, max-age=31536000, immutable")]
            if a_garder:
                entetes.append(("Content-Disposition", f'attachment; filename="{Album.nom(p)}"'))
            self._envoyer(200, octets, "image/jpeg", entetes)

        def _archive(self, billet):
            """Tout l'album en un fichier, écrit au fil de l'envoi : des centaines
            de photos ne tiendraient pas en mémoire."""
            if not hmac.compare_digest(billet.encode("utf-8", "replace"), relais.album.billet.encode()):
                return self._texte(403, "Ouvre l'album pour le télécharger.")
            photos = list(relais.album.photos)
            self.close_connection = True          # la longueur n'est pas connue d'avance
            self.send_response(200)
            for k, v in (("Content-Type", "application/zip"), ("Cache-Control", "no-store"), ("Connection", "close"),
                         ("X-Content-Type-Options", "nosniff"), ("X-Accel-Buffering", "no"),
                         ("Content-Disposition", f'attachment; filename="photos-tourneo-{time.strftime("%Y-%m-%d")}.zip"')):
                self.send_header(k, v)
            self.end_headers()
            if self.command == "HEAD":
                return
            with zipfile.ZipFile(self.wfile, "w", zipfile.ZIP_STORED) as z:
                for p in photos:
                    octets = relais.album.lire(p["r"])
                    if octets:                    # retirée pendant le téléchargement
                        z.writestr(zipfile.ZipInfo(Album.nom(p), time.localtime(p["t"] / 1000)[:6]), octets)

        # ── écriture ────────────────────────────────────────────────────
        def do_POST(self):
            url = urlsplit(self.path)
            chemin, auteur = url.path, None
            routes = {"/api/hote/publier": (relais.publier, True), "/api/hote/repondre": (relais.repondre, True),
                      "/api/hote/photo": (relais.deposer_photo, True), "/api/hote/photo-retirer": (relais.retirer_photo, True),
                      "/api/hote/album-vider": (relais.vider_album, True),
                      "/api/joueur/geste": (relais.geste, False), "/api/joueur/bravo": (relais.bravo, False)}
            try:
                taille = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                taille = -1
            if chemin in ("/api/joueur/photo", "/api/joueur/photo-retirer"):
                # Le code vient dans l'adresse : on sait à qui on a affaire avant
                # de garder quatre mégaoctets en mémoire. On les lit quand même,
                # sans quoi le téléphone verrait une panne au lieu du motif.
                auteur = relais.joueur_du_code((parse_qs(url.query).get("code") or [""])[0])
                if auteur is None:
                    self.close_connection = True
                    reste = taille if 0 <= taille <= LIMITE_PHOTO else 0
                    while reste > 0 and (lu := len(self.rfile.read(min(reste, 65536)))):
                        reste -= lu
                    return self._json({"ok": False, "texte": "Tu pourras mettre des photos quand l'organisateur aura ouvert la soirée."})
                faire = relais.deposer_photo if chemin.endswith("photo") else relais.retirer_photo
                routes[chemin] = (lambda corps: faire(corps, auteur), False)
            if en_ligne:
                routes.update({"/api/invite/inscrire": (relais.inscrire, False), "/api/invite/code": (relais.rejoindre, False),
                               "/api/organisateur/entrer": (relais.entrer, False),
                               "/api/hote/acces": (relais.choisir_acces, True)})
            action, hote = routes.get(chemin, (None, False))
            limite = LIMITE_HOTE if hote else LIMITE_PHOTO if chemin == "/api/joueur/photo" else LIMITE_PORTRAIT if chemin in ("/api/joueur/geste", "/api/invite/inscrire") else LIMITE_JOUEUR
            if taille < 0 or taille > limite:
                self.close_connection = True      # le corps n'est pas lu : on raccroche
                return self._json({"erreur": "trop gros"}, 413)
            # En ligne, on demande la clé avant de lire douze mégaoctets de
            # n'importe qui.
            if hote and en_ligne and not self._admis(True):
                self.close_connection = True
                return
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


def demarrer_en_ligne(domaine, dossier, port=PORT, ecoute="127.0.0.1"):
    """La même chose sur un serveur : derrière un serveur web qui s'occupe du
    HTTPS, avec une clé d'organisateur et la soirée gardée sur le disque."""
    coffre = Coffre(dossier)
    relais = Relais(coffre)
    try:
        version = (RACINE / "VERSION").read_text(encoding="utf-8").strip()
    except OSError:
        version = "inconnue"
    serveur = Serveur((ecoute, port), BaseHTTPRequestHandler)
    serveur.RequestHandlerClass = fabrique_guichet(relais, serveur.server_address[1], None,
                                                   domaine.lower(), coffre.cle(), version)
    serveur.relais = relais

    def gardien():
        while True:
            time.sleep(1)
            relais.garder()
    threading.Thread(target=gardien, daemon=True).start()
    return serveur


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
    p.add_argument("--en-ligne", metavar="ADRESSE", help="tourner sur un serveur, derrière un serveur web : https://mon.domaine.ca")
    p.add_argument("--donnees", default="donnees", help="en ligne : où garder la soirée et la clé de l'organisateur")
    p.add_argument("--ecoute", default="127.0.0.1", help="en ligne : l'adresse d'où parle le serveur web")
    p.add_argument("--lien", action="store_true", help="en ligne : afficher le lien secret de l'organisateur, et rien d'autre")
    o = p.parse_args()

    if o.en_ligne:
        return main_en_ligne(o)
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


def main_en_ligne(o):
    adresse = urlsplit(o.en_ligne if "//" in o.en_ligne else "https://" + o.en_ligne)
    if not adresse.hostname:
        print("Adresse illisible :", o.en_ligne)
        return 1
    if o.lien:
        print(f"{adresse.scheme}://{adresse.netloc}/#o={Coffre(o.donnees).cle()}")
        return 0
    if not o.sans_construire:
        reconstruire()
    try:
        serveur = demarrer_en_ligne(adresse.hostname, o.donnees, o.port, o.ecoute)
    except OSError as e:
        print(f"Impossible de démarrer sur {o.ecoute}:{o.port} :", e, file=sys.stderr)
        return 1

    def arret(*_):
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, arret)
    # Le lien de l'organisateur n'est jamais écrit ici : ce texte finit dans
    # le journal du serveur, que d'autres peuvent lire.
    print(f"Tourneo sert {adresse.netloc} sur {o.ecoute}:{o.port}. Lien de l'organisateur : relancer avec --lien.", flush=True)
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        serveur.server_close()
        serveur.relais.garder()
    return 0


if __name__ == "__main__":
    sys.exit(main())
