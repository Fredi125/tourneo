#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Le relais, éprouvé pour de vrai : un serveur, des requêtes, aucun navigateur.

    python3 tests/relais.py

Bibliothèque standard seulement. Le rôle de l'écran principal et ceux des
téléphones sont joués ici ; les règles du tournoi, elles, sont dans
tests/moteur.mjs.
"""
import http.client, json, pathlib, sys, threading, time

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


def appel(methode, chemin, corps=None, entetes=None, hote="127.0.0.1", brut=False):
    c = http.client.HTTPConnection(hote, PORT, timeout=8)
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
verifie("un envoi démesuré est refusé", appel("POST", "/api/joueur/geste", {"code": "x" * 9000})[0] == 413)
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

srv.shutdown()
print("\n" + "─" * 58)
if echecs:
    print(f"{reussis} vérifications passées, {len(echecs)} ÉCHEC(S) :\n  · " + "\n  · ".join(echecs))
    sys.exit(1)
print(f"{reussis} vérifications passées. Rien à signaler.")
