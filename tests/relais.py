#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Le relais, éprouvé pour de vrai : un serveur, des requêtes, aucun navigateur.

    python3 tests/relais.py

Bibliothèque standard seulement. Le rôle de l'écran principal et ceux des
téléphones sont joués ici ; les règles du tournoi, elles, sont dans
tests/moteur.mjs.
"""
import base64, http.client, http.server, io, json, pathlib, re, sys, tempfile, threading, time, zipfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "outils"))
import serveur as S

S.ATTENTE, S.REPONSE = 1, 1          # on ne vérifie pas la patience du relais
srv = S.demarrer(0)
PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
reussis, echecs = 0, []


def verifie(quoi, condition, detail=""):
    global reussis
    if condition:
        reussis += 1
        print("  ok   " + quoi)
    else:
        echecs.append(quoi)
        print(f"  ÉCHEC {quoi}  ({detail})")


def appel(methode, chemin, corps=None, entetes=None, hote="127.0.0.1", brut=False, port=None):
    c = http.client.HTTPConnection(hote, port or PORT, timeout=8)
    e = {"X-Tourneo": "1", "Content-Type": "application/json"}
    e.update(entetes or {})
    c.request(methode, chemin, json.dumps(corps) if corps is not None else None,
              {k: v for k, v in e.items() if v is not None})
    r = c.getresponse()
    t = r.read().decode()
    c.close()
    return (r.status, t, r) if brut else (r.status, json.loads(t))


def publier(session="A", **plus):
    return appel("POST", "/api/hote/publier", dict(session=session, **plus))[1]


print("\nLa page")
s, t, _ = appel("GET", "/", brut=True)
verifie("l'ordinateur qui tient la soirée est reconnu", s == 200 and 'data-serveur="hote"' in t, s)
s, t, r = appel("GET", "/", entetes={"Host": f"localhost:{PORT}"}, brut=True)
verifie("localhost renvoie vers l'adresse unique", s == 302 and r.getheader("Location") == f"http://127.0.0.1:{PORT}/", s)
verifie("rien d'autre n'est servi", all(appel("GET", p, brut=True)[0] == 404
        for p in ("/outils/serveur.py", "/../CLAUDE.md", "/%2e%2e/CLAUDE.md", "/sw.js", "/api/rien")))

print("\nQui a le droit")
verifie("un autre site ne peut pas parler au relais", appel("POST", "/api/hote/publier", {}, {"X-Tourneo": None})[0] == 403)
verifie("ni lui demander la permission", appel("OPTIONS", "/api/hote/publier", brut=True)[0] == 501)
verifie("un nom de domaine étranger est refusé", appel("GET", "/", entetes={"Host": "mechant.example"}, brut=True)[0] == 403
        and appel("POST", "/api/hote/publier", {}, {"Host": "mechant.example"})[0] == 403)
lan = (S.adresses_reseau() or [None])[0]
if lan:
    s, t, _ = appel("GET", "/", hote=lan, brut=True)
    verifie("un téléphone reçoit la page d'invité", s == 200 and 'data-serveur="invite"' in t, s)
    verifie("un téléphone ne peut ni publier, ni répondre, ni écouter comme l'hôte",
            [appel("POST", "/api/hote/publier", {}, hote=lan)[0], appel("POST", "/api/hote/repondre", {}, hote=lan)[0],
             appel("GET", "/api/hote/ecouter?session=A&v=0", hote=lan)[0]] == [403] * 3)
else:
    print("  --   aucun réseau ici : le rôle d'invité n'est pas vérifié")
verifie("un envoi démesuré est refusé", appel("POST", "/api/joueur/bravo", {"code": "x" * 9000})[0] == 413
        and appel("POST", "/api/joueur/geste", {"image": "x" * 140000})[0] == 413)
verifie("un envoi illisible aussi", appel("POST", "/api/joueur/geste", [1])[0] == 400)

print("\nLa soirée")
verifie("sans écran principal, le téléphone patiente", appel("GET", "/api/joueur/suivre?code=CA&e=-1&d=-1")[1].get("attente") is True)
verifie("l'écran principal prend la main", publier(prise=True, etat={"nom": "S"}, codes={"CA": "a", "CB": "b"}, direct={}).get("ok"))
r = appel("GET", "/api/joueur/suivre?code=CA&e=-1&d=-1")[1]
verifie("le code mène au bon joueur", r.get("moi") == "a" and r["etat"] == {"nom": "S"}, r)
verifie("aucun code n'est renvoyé", "CB" not in json.dumps(r))
r2 = appel("GET", f"/api/joueur/suivre?code=CA&e={r['e']}&d={r['d']}")[1]
verifie("sans nouveauté, l'état n'est pas renvoyé", "etat" not in r2 and r2["e"] == r["e"], r2)
r = appel("GET", "/api/joueur/suivre?code=FAUX&e=-1&d=-1")[1]
verifie("un code inconnu n'apprend rien", r.get("inconnu") is True and "etat" not in r, r)
v = appel("GET", "/api/hote/ecouter?session=A&v=-1")[1]
verifie("l'écran principal voit qui est relié", v["presents"] == ["a"], v)

recu = {}


def hote(repondre=True):
    e = appel("GET", f"/api/hote/ecouter?session=A&v={recu.get('v', v['v'])}")[1]
    recu.update(e)
    if repondre and e.get("gestes"):
        appel("POST", "/api/hote/repondre", {"reponses": [{"n": g["n"], "ok": g["type"] == "joue", "texte": "non"} for g in e["gestes"]]})


fil = threading.Thread(target=hote)
fil.start()
debut = time.monotonic()
r = appel("POST", "/api/joueur/geste", {"code": "CB", "j": "a", "type": "joue", "ep": "g", "session": "A"})[1]
fil.join()
verifie("un geste fait l'aller-retour, sans attendre", r.get("ok") is True and time.monotonic() - debut < 0.9, r)
verifie("il est signé par le code, pas par ce que prétend la demande", recu["gestes"][0]["j"] == "b", recu)
fil = threading.Thread(target=hote)
fil.start()
r = appel("POST", "/api/joueur/geste", {"code": "CB", "type": "suit", "ep": "g", "p": "a"})[1]
fil.join()
verifie("un refus revient avec son motif", r == {"ok": False, "texte": "non"}, r)
r = appel("POST", "/api/joueur/geste", {"code": "CB", "type": "joue", "ep": "g"})[1]
verifie("sans réponse, on le dit au lieu d'attendre", not r["ok"] and "répondu" in r["texte"], r)
hote(False)
verifie("et la demande abandonnée n'est pas appliquée plus tard", recu["gestes"] == [], recu)
verifie("un code inconnu ne demande rien", not appel("POST", "/api/joueur/geste", {"code": "FAUX", "type": "joue"})[1]["ok"])

for n in (3, 4, 9999, "x"):
    appel("POST", "/api/joueur/bravo", {"code": "CA", "ep": "g", "n": n})
hote(False)
verifie("les bravos s'additionnent, dans des limites raisonnables", recu["bravos"] == [{"j": "a", "ep": "g", "n": 3 + 4 + 25 + 1}], recu["bravos"])

verifie("une seconde fenêtre prend la relève", publier("B", prise=True).get("ok"))
verifie("et la première l'apprend", appel("GET", f"/api/hote/ecouter?session=A&v={recu['v']}")[1].get("releve") is True
        and publier("A", etat={"nom": "vieux"}).get("releve") is True)
r = appel("GET", "/api/joueur/suivre?code=CA&e=-1&d=-1")[1]
verifie("sans avoir pu écraser la soirée", r["etat"] == {"nom": "S"}, r)

JPG = b"\xff\xd8\xff"


def b64(o, genre="jpeg"):
    return f"data:image/{genre};base64," + base64.b64encode(o).decode()


def photo(code, contenu=b"photo", ou=appel, **plus):
    return ou("POST", f"/api/joueur/photo?code={code}", dict({"photo": b64(JPG + contenu), "mini": b64(JPG + b"m"), "w": 4, "h": 3}, **plus))[1]


print("\nL'album, à la maison")
publier("C", prise=True, etat={"nom": "S"}, codes={"CA": "a", "CB": "b"}, album={"soiree": "s1", "max": 2})
r = [photo("CA"), photo("CA"), photo("CA"), photo("XX")]
verifie("chacun met ses photos, jusqu'à sa limite", [x["ok"] for x in r] == [True, True, False, False] and "tes 2 photos" in r[2]["texte"], r)
verifie("rien ne s'écrit sur le disque", srv.relais.album.dossier is None and len(srv.relais.album.octets) == 4)
a = appel("GET", "/api/joueur/album?code=CB")[1]
verifie("les autres les voient", len(a["photos"]) == 2 and a["photos"][0]["j"] == "a" and appel("GET", "/api/joueur/album?code=XX")[1] == {"ok": False}, a)
verifie("on ne retire que les siennes", not appel("POST", "/api/joueur/photo-retirer?code=CB", {"r": r[0]["r"]})[1]["ok"]
        and appel("POST", "/api/joueur/photo-retirer?code=CA", {"r": r[0]["r"]})[1]["ok"] and photo("CA")["ok"])
publier("C", album={"soiree": "s2", "max": 2})
verifie("une nouvelle soirée, une nouvelle pellicule", photo("CA")["ok"] and len(srv.relais.album.photos) == 3)
publier("C", album={"soiree": "s2", "max": 0})
verifie("à zéro, l'album est fermé, sauf pour l'organisateur", "fermé" in photo("CB")["texte"]
        and appel("POST", "/api/hote/photo", {"photo": b64(JPG), "mini": b64(JPG)})[1]["ok"])

srv.shutdown()

print("\nEn ligne")
dossier = tempfile.TemporaryDirectory()
DOMAINE = "tourneo.exemple.ca"


def allumer():
    s = S.demarrer_en_ligne(DOMAINE, dossier.name, 0)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def ligne(methode, chemin, corps=None, cle=None, brut=False, **entetes):
    e = {"Host": DOMAINE, "X-Forwarded-For": "203.0.113.9"}
    if cle:
        e["X-Tourneo-Cle"] = cle
    e.update({k.replace("_", "-"): v for k, v in entetes.items()})
    return appel(methode, chemin, corps, e, brut=brut, port=srv.server_address[1])


srv = allumer()
CLE = S.Coffre(dossier.name).cle()
s, t, r = ligne("GET", "/", brut=True)
verifie("la page ne fait d'office un organisateur de personne", 'data-serveur="ligne"' in t and "hote" not in t[:200], t[:120])
verifie("elle n'exécute que ses propres scripts", "script-src 'sha256-" in r.getheader("Content-Security-Policy", ""))
verifie("un par un, chacun à son empreinte", S.politique(S.page()).count("'sha256-") == S.page().count("<script>") >= 1 and "'none'" in S.politique("<p>rien</p>").split(";")[1])
s2, t2, _ = ligne("GET", "/", brut=True, If_None_Match="W/" + r.getheader("ETag"))
verifie("et ne se retélécharge que si elle a changé", s2 == 304 and t2 == "", s2)
verifie("un autre nom que le domaine est refusé, même local", [ligne("GET", "/", brut=True, Host=h)[0]
        for h in ("127.0.0.1", "localhost", "mechant.example")] == [403] * 3)
verifie("sans la clé, on ne tient pas la soirée", [ligne("POST", "/api/hote/publier", {})[0], ligne("POST", "/api/hote/publier", {}, "x")[0],
        ligne("GET", "/api/hote/reprendre")[0], ligne("GET", "/api/hote/ecouter?session=A&v=0")[0]] == [403] * 4)
verifie("la clé ne s'écrit que pour son propriétaire", ((pathlib.Path(dossier.name) / "organisateur.cle").stat().st_mode & 0o077) == 0 or sys.platform == "win32")
soiree = {"nom": "N"}
r = ligne("POST", "/api/hote/publier", {"session": "A", "prise": True, "etat": soiree, "codes": {"CA": "a"}, "direct": {},
          "invitation": "INV", "prive": {"archives": [1]}}, CLE)[1]
verifie("l'organisateur publie avec sa clé", r == {"ok": True, "v": 1, "manque": []}, r)
verifie("l'invitation montre le programme", ligne("GET", "/api/invite/programme?i=INV")[1] == {"etat": soiree, "file": []})
ligne("POST", "/api/hote/publier", {"session": "A", "invitation": "INV", "code": "K7RM"}, CLE)
r = [ligne("POST", "/api/invite/code", {"code": c})[1] for c in (" k7-rm", "K7RN", "", None, "K7RMX")]
verifie("quatre caractères mènent à l'invitation, même mal tapés", r[0] == {"ok": True, "invitation": "INV"}, r[0])
verifie("un autre code ne mène à rien", not any(x["ok"] or "invitation" in x for x in r[1:]), r)
for _ in range(S.CODES_MAX):
    ligne("POST", "/api/invite/code", {"code": "ZZZZ"})
verifie("on ne peut pas les essayer tous", "Trop d'essais" in ligne("POST", "/api/invite/code", {"code": "K7RM"})[1]["texte"])
verifie("le lien d'invitation, lui, marche toujours", "etat" in ligne("GET", "/api/invite/programme?i=INV")[1])
ICS = "BEGIN:VCALENDAR\r\nSUMMARY:Réveillon\r\nEND:VCALENDAR\r\n"
verifie("sans date, pas de calendrier", ligne("GET", "/api/agenda/INV.ics", brut=True)[0] == 404)
ligne("POST", "/api/hote/publier", {"session": "A", "etat": soiree, "codes": {"CA": "a"}, "agenda": ICS}, CLE)
a = [ligne("GET", f"/api/agenda/{c}.ics", brut=True) for c in ("INV", "CA", "AUTRE", "")]
verifie("le fichier de calendrier part tel quel, à qui est invité", [q[0] for q in a] == [200, 200, 404, 404] and "SUMMARY:Réveillon" in str(a[0][1] if isinstance(a[0][1], str) else bytes(a[0][1]).decode()), a)
verifie("un mauvais lien ne montre rien", ligne("GET", "/api/invite/programme?i=AUTRE")[1] == {"ferme": True}
        and ligne("GET", "/api/invite/programme")[1] == {"ferme": True}
        and not ligne("POST", "/api/invite/inscrire", {"invitation": "", "nom": "Z"})[1]["ok"])
srv.relais.hote_vu = -99                           # l'écran principal est fermé
r = ligne("POST", "/api/invite/inscrire", {"invitation": "INV", "nom": "  Zoé \n x" + "y" * 40, "couleur": "rouge", "envies": ["g", 3]})[1]
code = r.get("code", "")
verifie("on s'inscrit sans que l'écran principal soit ouvert", r["ok"] and len(code) == 10, r)
r = ligne("GET", f"/api/joueur/suivre?code={code}&e=-1&d=-1")[1]
verifie("on voit déjà sa page", r["moi"] == "i1" and r["enFile"] and r["etat"] == soiree and r["file"][0]["nom"].startswith("Zoé xy")
        and len(r["file"][0]["nom"]) == 24 and r["file"][0]["couleur"] == "", r)
for k in (True, False, True):
    ligne("POST", "/api/joueur/geste", {"code": code, "type": "envie", "ep": "g", "val": k})
ligne("POST", "/api/joueur/geste", {"code": "CA", "type": "cri", "val": "Yé"})
r = ligne("POST", "/api/joueur/geste", {"code": "CA", "type": "joue", "ep": "g"})[1]
verifie("ce qui touche une partie attend la soirée", not r["ok"] and "ouverte" in r["texte"], r)
ligne("POST", "/api/joueur/geste", {"code": "CA", "type": "propose", "val": "Catan", "p": "1", "cle": "triché"})
r = ligne("GET", f"/api/joueur/suivre?code={code}&e=-1&d=-1")[1]
jeu = r["file"][-1]
verifie("chacun voit ce que les autres proposent, écran principal éteint", (jeu["type"], jeu["val"], jeu["p"], jeu["j"]) == ("propose", "Catan", "1", "a"), jeu)
verifie("avec un identifiant que personne ne choisit", len(jeu["cle"]) == 11 and "triché" not in json.dumps(r, ensure_ascii=False), jeu)
verifie("et on s'y inscrit", ligne("POST", "/api/joueur/geste", {"code": code, "type": "envie", "ep": jeu["cle"], "val": True})[1]["ok"])
t = json.dumps([r, ligne("GET", "/api/joueur/suivre?code=CA&e=-1&d=-1")[1], ligne("GET", "/api/invite/programme?i=INV")[1]])
verifie("sans que le code de quiconque circule", '"code"' not in t and code not in t and "archives" not in t, t)

W = "data:image/webp;base64," + base64.b64encode(b"image").decode()
R1, R2 = "@AAAAAAAAAAAA", "@BBBBBBBBBBBB"
r = ligne("POST", "/api/hote/publier", {"session": "A", "refs": [R1, R2], "images": {R1: W, R2: "data:text/html;base64,QQ==", "../x": W}}, CLE)[1]
verifie("une image se range, un faux est refusé", r["manque"] == [R2] and list(srv.relais.images) == [R1], r)
s, corps, r = ligne("GET", "/api/image/AAAAAAAAAAAA", brut=True)
verifie("elle se lit sans clé, comme une page l'affiche", s == 200 and corps == "image" and r.getheader("Content-Type") == "image/webp" and "immutable" in r.getheader("Cache-Control"))
verifie("une référence inconnue ne donne rien", ligne("GET", "/api/image/CCCCCCCCCCCC", brut=True)[0] == 404)
verifie("un joueur ne peut pas en déposer", ligne("POST", "/api/hote/publier", {"session": "A", "refs": [R2], "images": {R2: W}})[0] == 403)

# Un portrait pris au téléphone, des jours avant que l'écran principal ouvre.
P1, P2 = ("data:image/webp;base64," + base64.b64encode(m).decode() for m in (b"tete", b"grimace"))
faux = [ligne("POST", "/api/joueur/geste", {"code": "CA", "type": "portrait", "image": i})[1]["ok"]
        for i in ("data:text/html;base64,QQ==", "data:image/svg+xml;base64,QQ==", "data:image/webp;base64," + "A" * 100000, [1])]
verifie("ce qui n'est pas une photo est refusé", not any(faux) and list(srv.relais.images) == [R1], faux)
verifie("une photo se dépose sans l'écran principal", ligne("POST", "/api/joueur/geste", {"code": "CA", "type": "portrait", "image": P1})[1]["ok"])
ligne("POST", "/api/joueur/geste", {"code": "CA", "type": "portrait", "image": P2})
g = [g for g in srv.relais.file if g["type"] == "portrait"]
verifie("la file n'en porte que la référence", len(g) == 1 and srv.relais.images.get(g[0]["val"]) == P2 and "grimace" not in json.dumps(srv.relais.file), g)
verifie("changer d'idée ne laisse pas l'ancienne derrière", P1 not in srv.relais.images.values() or len(srv.relais.images) <= 3, srv.relais.images.keys())
ligne("POST", "/api/hote/publier", {"session": "A", "refs": [R1]}, CLE)
verifie("l'écran principal qui ne la connaît pas encore ne l'efface pas", P2 in srv.relais.images.values())
r = ligne("POST", "/api/invite/inscrire", {"invitation": "INV", "nom": "Léa", "image": P1})[1]
i = [g for g in srv.relais.file if g["code"] == r["code"]][0]
verifie("on s'inscrit avec sa photo", srv.relais.images.get(i["portrait"]) == P1, i)
r = ligne("POST", "/api/invite/inscrire", {"invitation": "INV", "nom": "Max", "portrait": "javascript:x"})[1]
verifie("ou avec un personnage, et rien d'autre", [g for g in srv.relais.file if g["code"] == r["code"]][0]["portrait"] == "")
srv.relais.file = [g for g in srv.relais.file if g.get("nom") not in ("Léa", "Max") and g["type"] != "portrait"]
srv.relais.deposees = {}
ligne("POST", "/api/hote/publier", {"session": "A", "refs": [R1]}, CLE)

srv.shutdown(); srv.server_close(); srv.relais.garder()
srv = allumer()
verifie("les images survivent au redémarrage", srv.relais.images == {R1: W})
r = ligne("GET", "/api/hote/reprendre", cle=CLE)[1]
verifie("un redémarrage n'oublie rien", r["etat"] == soiree and r["codes"] == {"CA": "a"} and r["prive"] == {"archives": [1]} and r["v"] == 2, r)
verifie("ni le calendrier", srv.relais.agenda == ICS)
ligne("POST", "/api/hote/publier", {"session": "B", "prise": True, "etat": soiree, "codes": {"CA": "a"}}, CLE)
ligne("POST", "/api/hote/publier", {"session": "B", "refs": []}, CLE)
verifie("une image dont plus personne ne se sert s'en va", srv.relais.images == {})
f1 = ligne("GET", "/api/hote/ecouter?session=B&v=-1", cle=CLE)[1]["file"]
verifie("la file attend l'écran principal, dans l'ordre", [(g["type"], g.get("val")) for g in f1] ==
        [("inscription", None), ("envie", True), ("envie", True), ("cri", "Yé"), ("propose", "Catan"), ("envie", True)]
        and [g["n"] for g in f1] == sorted(g["n"] for g in f1), f1)
f2 = ligne("GET", "/api/hote/ecouter?session=B&v=-1", cle=CLE)[1]["file"]
verifie("et se redonne tant que rien n'est confirmé", f1 == f2)
ligne("POST", "/api/hote/publier", {"session": "B", "etat": soiree, "codes": {"CA": "a", code: "z"}, "faits": [g["n"] for g in f1]}, CLE)
verifie("puis se vide", ligne("GET", "/api/hote/ecouter?session=B&v=-1", cle=CLE)[1]["file"] == []
        and ligne("GET", f"/api/joueur/suivre?code={code}&e=-1&d=-1")[1]["moi"] == "z")
r = [ligne("POST", "/api/joueur/geste", {"code": "CA", "type": t, "ep": "g", "val": True})[1]["ok"] for t in ("envie", "joue")]
verifie("un choix fait juste après la fermeture n'est pas perdu", r == [True, False] and srv.relais.file[-1]["type"] == "envie", r)
n0 = len(srv.relais.file)
for k in ("oui", "non"):
    ligne("POST", "/api/joueur/geste", {"code": "CA", "type": "presence", "val": k})
pub = ligne("GET", "/api/joueur/suivre?code=CA&e=-1&d=-1")[1]["file"][-1]
verifie("dire qu'on ne vient pas attend l'ouverture, et la dernière réponse compte", len(srv.relais.file) == n0 + 1 and (pub["type"], pub["val"], pub["j"]) == ("presence", "non", "a") and "code" not in pub, pub)
ligne("POST", "/api/hote/publier", {"session": "B", "invitation": ""}, CLE)
verifie("fermer les inscriptions les ferme", not ligne("POST", "/api/invite/inscrire", {"invitation": "INV", "nom": "T"})[1]["ok"])
ligne("POST", "/api/hote/publier", {"session": "B", "invitation": "INV"}, CLE)
n = [ligne("POST", "/api/invite/inscrire", {"invitation": "INV", "nom": "T"})[1]["ok"] for _ in range(S.INSCRIPTIONS_EN_ATTENTE + 1)]
verifie("un farceur ne remplit pas le serveur", n.count(True) == S.INSCRIPTIONS_EN_ATTENTE and not n[-1])


def entrer(nom, mdp):
    return ligne("POST", "/api/organisateur/entrer", {"nom": nom, "mdp": mdp})[1]


verifie("sans mot de passe choisi, personne n'entre", not entrer("", "")["ok"] and not entrer("x", "x")["ok"])
verifie("il se choisit avec la clé, pas autrement", ligne("POST", "/api/hote/acces", {"nom": "Lou", "mdp": "canard-boiteux"})[0] == 403
        and not ligne("POST", "/api/hote/acces", {"nom": "Lou", "mdp": "court"}, CLE)[1]["ok"]
        and ligne("POST", "/api/hote/acces", {"nom": "Lou", "mdp": "canard-boiteux"}, CLE)[1] == {"ok": True, "acces": "Lou"})
r = entrer(" lou ", "canard-boiteux")
verifie("le bon mot de passe donne la clé", r == {"ok": True, "cle": CLE})
verifie("rien de lisible n'est gardé", b"canard" not in b"".join(f.read_bytes() for f in pathlib.Path(dossier.name).rglob("*") if f.is_file()))
r = [entrer("Lou", "canard-boiteuz"), entrer("Max", "canard-boiteux")]
verifie("un mauvais nom et un mauvais mot de passe se ressemblent", r[0] == r[1] and "cle" not in r[0], r)
for _ in range(S.ESSAIS_MAX - 2):
    entrer("Lou", "essai")
r = entrer("Lou", "canard-boiteux")
verifie("après dix essais ratés, la porte se ferme", not r["ok"] and "Trop d'essais" in r["texte"], r)
verifie("mais le lien secret ouvre toujours", ligne("GET", "/api/hote/reprendre", cle=CLE)[1]["acces"] == "Lou")
ligne("POST", "/api/hote/acces", {"nom": "", "mdp": ""}, CLE)
verifie("on peut le retirer", "encore choisi" in entrer("Lou", "canard-boiteux")["texte"])
s, _, r = ligne("GET", "/admin", brut=True)
verifie("/admin mène à la porte", s == 302 and r.getheader("Location") == "/#admin")

# ── L'album ──
def en_ligne_photo(code, contenu=b"photo", **plus):
    return photo(code, contenu, ou=ligne, **plus)


ligne("POST", "/api/hote/publier", {"session": "P", "prise": True, "etat": {"nom": "S"}, "codes": {"CA": "a", "CB": "b"}, "album": {"soiree": "s1", "max": 2}}, CLE)
srv.relais.hote_vu = -99
v = ligne("GET", "/api/joueur/album?code=CB")[1]["v"]
r = en_ligne_photo("CA", b"une", prise=1000 * int(time.time() - 3600))
verifie("on envoie une photo même quand l'écran principal est fermé", r["ok"] and len(r["r"]) == 24, r)
debut = time.time()
a = ligne("GET", f"/api/joueur/suivre?code=CB&e={srv.relais.version()}&d={srv.relais.v_direct}&a={v}")[1]["a"]
verifie("les autres téléphones l'apprennent aussitôt", a != v and time.time() - debut < .8)
P = r["r"]


def brute(chemin):
    c = http.client.HTTPConnection("127.0.0.1", srv.server_address[1], timeout=8)
    c.request("GET", chemin, headers={"Host": DOMAINE})
    r = c.getresponse()
    return r.status, r.read(), r


def annonce(taille):
    c = http.client.HTTPConnection("127.0.0.1", srv.server_address[1], timeout=8)
    c.putrequest("POST", "/api/joueur/photo?code=CA", skip_host=True)
    for k, v in (("Host", DOMAINE), ("X-Tourneo", "1"), ("Content-Length", str(taille))):
        c.putheader(k, v)
    c.endheaders()
    return c.getresponse().status


s, o, r = brute(f"/api/photo/{P}")
verifie("elle s'affiche", s == 200 and o == JPG + b"une" and r.getheader("Content-Type") == "image/jpeg" and "attachment" not in str(r.getheader("Content-Disposition")))
verifie("sa vignette aussi", brute(f"/api/photo/{P}.mini")[1] == JPG + b"m")
verifie("elle se télécharge sous un nom clair", re.search(r'attachment; filename="tourneo-\d{4}-\d\d-\d\d-\d\dh\d\d-\d\d-\w{4}\.jpg"', brute(f"/api/photo/{P}?d=1")[2].getheader("Content-Disposition") or ""))
verifie("rien d'autre ne se lit par là", [brute("/api/photo/" + x)[0] for x in ("album.json", "../organisateur.cle", "%2e%2e/organisateur", "A" * 24, "")] == [404] * 5)
faux = [en_ligne_photo("CA", photo=x)["ok"] for x in ("data:image/svg+xml;base64,QQ==", b64(b"<html>"), b64(JPG, "png"), b64(JPG + b"x" * S.PHOTO_MAX), None, 3)]
verifie("ce qui n'est pas une photo est refusé", not any(faux) and len(srv.relais.album.photos) == 1, faux)
verifie("trop gros, on raccroche avant de lire", annonce(S.LIMITE_PHOTO + 9) == 413)
en_ligne_photo("CB", b"deux", prise=9e15)
z = ligne("GET", "/api/joueur/album?code=CA")[1]
verifie("une horloge déréglée ne fausse pas l'album", abs(z["photos"][1]["t"] / 1000 - time.time()) < 5, z["photos"][1])
s, o, r = brute(f"/api/album.zip?b={z['billet']}")
arch = zipfile.ZipFile(io.BytesIO(o))
verifie("tout l'album tient dans un fichier", s == 200 and sorted(arch.read(n) for n in arch.namelist()) == [JPG + b"deux", JPG + b"une"], s)
verifie("qui ne s'ouvre pas sans y être", brute("/api/album.zip?b=x")[0] == 403 and brute("/api/album.zip")[0] == 403)
verifie("seul l'organisateur retire celles des autres, ou vide tout", ligne("POST", "/api/hote/photo-retirer", {"r": P})[0] == 403
        and ligne("POST", "/api/hote/album-vider", {})[0] == 403 and ligne("GET", "/api/hote/album")[0] == 403)
srv.relais.garder(); srv.shutdown(); srv = allumer()
verifie("l'album survit à un redémarrage, et sa limite aussi", len(srv.relais.album.photos) == 2 and srv.relais.regle_album == {"soiree": "s1", "max": 2})
(pathlib.Path(dossier.name) / "album" / "album.json").write_text("[cassé")
srv.shutdown(); srv = allumer()
verifie("sans son index, il garde les photos", sorted(p["r"] for p in srv.relais.album.photos) == sorted(p["r"] for p in z["photos"]))
ligne("POST", "/api/hote/photo-retirer", {"r": P}, CLE)
verifie("une photo retirée quitte le disque", not list((pathlib.Path(dossier.name) / "album").glob(P + "*")) and brute(f"/api/photo/{P}")[0] == 404)
ligne("POST", "/api/hote/album-vider", {}, CLE)
verifie("vider vide", [f.name for f in (pathlib.Path(dossier.name) / "album").iterdir()] == ["album.json"])

# ── Les copies de sûreté ──
def pose(nom, **plus):
    return ligne("POST", "/api/hote/publier", dict({"session": "C", "etat": {"nom": nom}, "resume": nom, "codes": {"CA": "a"}}, **plus), CLE)[1]


def copies():
    return ligne("GET", "/api/hote/sauvegardes", cle=CLE)[1]["copies"]


def reprise(q):
    return ligne("GET", f"/api/hote/sauvegarde?q={q}", cle=CLE)


pose("un", prise=True, prive={"archives": [7], "invitation": {"code": "SECRET"}, "images": {}}, refs=[R1], images={R1: W})
pose("deux", refs=[R1])
verifie("une copie se prend, puis pas une autre avant dix minutes", [c["resume"] for c in copies()] == ["un"] and pose("trois") and len(copies()) == 1, copies())
pose("", jalon=True, refs=[])
c = copies()
verifie("tout effacer garde d'abord ce qu'il y avait", [x["resume"] for x in c] == ["trois", "un"], c)
s, r = reprise(c[0]["q"])
verifie("elle se relit au complet, sans l'invitation", s == 200 and r["etat"] == {"nom": "trois"} and r["codes"] == {"CA": "a"}
        and r["prive"] == {"archives": [7], "images": {}}, r)
verifie("ses images ne sont pas jetées", srv.relais.images.get(R1) == W)
verifie("une soirée vide ne fait pas de copie", pose("quatre", jalon=True) and len(copies()) == 2)
verifie("personne d'autre ne les voit", [ligne("GET", x)[0] for x in ("/api/hote/sauvegardes", f"/api/hote/sauvegarde?q={c[0]['q']}")] == [403, 403])
verifie("une copie inconnue ne casse rien", [reprise(q)[0] for q in ("1", "../organisateur", "")] == [404] * 3)
srv.relais.garder(); srv.shutdown(); srv = allumer()
verifie("elles survivent à un redémarrage, images comprises", len(copies()) == 2 and srv.relais.images.get(R1) == W and srv.relais.resume == "quatre")
d = pathlib.Path(dossier.name) / "copies"
for j in range(1, 20):
    for h in range(3):
        (d / f"{int((time.time() - j * 86400 - h * 60) * 1000)}.json").write_text('{"resume":"x"}', encoding="utf-8")
srv.relais.coffre.copier({"resume": "neuve"})
reste = srv.relais.coffre.lire_copies()
verifie("les récentes restent, puis une par jour, deux semaines", 24 < len(reste) <= 24 + 14 and reste[0][1]["resume"] == "neuve", len(reste))
(pathlib.Path(dossier.name) / "soiree.json").write_text("{cassé", encoding="utf-8")
verifie("une soirée illisible est mise de côté, pas effacée", S.Coffre(dossier.name).lire() == {}
        and (pathlib.Path(dossier.name) / "soiree.abimee.json").exists())
srv.shutdown()

# ── L'outil des jaquettes, contre une fausse archive : aucune vraie image ici ──
print("\nJaquettes")
import jaquettes as J

PNG = J.PNG + b"vrai"


class Archive(http.server.BaseHTTPRequestHandler):
    fichiers = {"/a/N64/Named_Boxarts/Un%20(USA).png": PNG, "/b/N64/Named_Boxarts/Deux%20(USA).png": b"Trois _ Quatre (USA).png",
                "/b/N64/Named_Boxarts/Trois%20_%20Quatre%20(USA).png": PNG + b"4", "/a/N64/Named_Boxarts/Page.png": b"<html>"}

    def do_GET(self):
        d = self.fichiers.get(self.path.replace("%28", "(").replace("%29", ")"))
        self.send_response(200 if d else 404); self.end_headers(); self.wfile.write(d or b"")

    def log_message(self, *a):
        pass


faux = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Archive)
threading.Thread(target=faux.serve_forever, daemon=True).start()
ici = [f"http://127.0.0.1:{faux.server_port}/{x}/{{console}}/{{genre}}/{{titre}}.png" for x in "ab"]


def jaquette(titre):
    return J.chercher("N64", "Named_Boxarts", titre, ici)


jeux = J.catalogue()
verifie("les titres se lisent dans le catalogue", len(jeux) >= 90 and ("Mario Kart 64", "Nintendo - Nintendo 64", "Mario Kart 64 (USA)") in jeux, len(jeux))
verifie("la première source d'abord", jaquette("Un (USA)") == PNG)
verifie("la seconde sinon, en suivant les renvois", jaquette("Deux (USA)") == PNG + b"4")
verifie("les signes interdits sont remplacés comme chez RetroArch", jaquette("Trois & Quatre (USA)") == PNG + b"4")
verifie("une page d'erreur n'est pas une jaquette", jaquette("Page") is None and jaquette("Rien") is None)
faux.shutdown()

print("\n" + "─" * 58)
if echecs:
    print(f"{reussis} vérifications passées, {len(echecs)} ÉCHEC(S) :\n  · " + "\n  · ".join(echecs))
    sys.exit(1)
print(f"{reussis} vérifications passées. Rien à signaler.")
