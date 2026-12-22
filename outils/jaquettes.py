#!/usr/bin/env python3
"""Va chercher les jaquettes et les captures des jeux vidéo du catalogue, comme
RetroArch, et les range comme lui :

    jaquettes/Nintendo - Nintendo 64/Named_Boxarts/Mario Kart 64 (USA).png
    jaquettes/Nintendo - Nintendo 64/Named_Snaps/Mario Kart 64 (USA).png

Ensuite, dans Tourneo : Jeux, Ajouter un jeu, Mes images, Choisir un dossier.

    python outils/jaquettes.py            télécharge ce qui manque
    python outils/jaquettes.py --essai    montre la liste, ne télécharge rien

Tourneo, lui, n'appelle jamais dehors. C'est cet outil, lancé à la main, sur
l'ordinateur de qui le lance. Ces jaquettes appartiennent à leurs éditeurs : le
dossier est ignoré par git et n'entre jamais dans le dépôt. Bibliothèque
standard seulement.
"""
import argparse, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

RACINE = pathlib.Path(__file__).resolve().parent.parent
GENRES = ("Named_Boxarts", "Named_Snaps")
AGENT = {"User-Agent": "tourneo-jaquettes/1.0"}
TAILLE_MAX = 12 * 1024 * 1024
PNG, JPEG = b"\x89PNG\r\n\x1a\n", b"\xff\xd8\xff"
# Le serveur de RetroArch d'abord, puis le dépôt public d'où il se remplit.
SOURCES = ("https://thumbnails.libretro.com/{console}/{genre}/{titre}.png",
           "https://raw.githubusercontent.com/libretro-thumbnails/{depot}/master/{genre}/{titre}.png")


def catalogue():
    """Les titres viennent du catalogue de l'application, jamais d'une copie."""
    js = (RACINE / "src" / "js" / "09-donnees.js").read_text(encoding="utf-8")
    consoles = dict(re.findall(r'(\w+):\s*\{ nom:"[^"]*",[^}]*archive:"([^"]+)"', js))
    jeux = re.findall(r'nom:"([^"]+)", icone:[^}]*console:"(\w+)", boite:"([^"]+)"', js)
    return [(nom, consoles[c], titre) for nom, c, titre in jeux]


def lire(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=30) as r:
        return r.read(TAILLE_MAX)


def chercher(console, genre, titre, sources=SOURCES, renvois=3):
    """Le contenu de l'image, ou None si aucune source ne l'a."""
    # RetroArch remplace ces signes dans ses noms de fichiers.
    fichier = re.sub(r'[&*/:`<>?\\|"]', "_", titre)
    panne = None
    for patron in sources:
        url = patron.format(console=urllib.parse.quote(console), depot=urllib.parse.quote(console.replace(" ", "_")),
                            genre=genre, titre=urllib.parse.quote(fichier))
        try:
            d = lire(url)
        except urllib.error.HTTPError as e:
            if e.code != 404:
                panne = e
            continue
        except OSError as e:
            panne = e
            continue
        if d.startswith((PNG, JPEG)):
            return d
        # Le dépôt évite les doublons par des renvois : le fichier ne contient
        # alors que le nom d'un autre, dans le même dossier.
        cible = d[:300].decode("utf-8", "replace").strip()
        if renvois and len(d) < 300 and cible.endswith(".png") and "/" not in cible:
            return chercher(console, genre, cible[:-4], (patron,), renvois - 1)
    if panne:
        raise panne
    return None


def main():
    p = argparse.ArgumentParser(description="Télécharge les jaquettes du catalogue, comme RetroArch.")
    p.add_argument("--vers", type=pathlib.Path, default=RACINE / "jaquettes", help="dossier de destination")
    p.add_argument("--essai", action="store_true", help="montre la liste sans rien télécharger")
    o = p.parse_args()
    jeux = catalogue()
    if o.essai:
        for nom, console, titre in jeux:
            print(f"  {nom:<32} {console} / {titre}")
        print(f"\n{len(jeux)} jeux. Rien n'a été téléchargé.")
        return 0

    travaux = [(nom, c, g, t, o.vers / c / g / (re.sub(r'[&*/:`<>?\\|"]', "_", t) + ".png")) for nom, c, t in jeux for g in GENRES]
    reste = [t for t in travaux if not t[4].exists()]
    print(f"{len(jeux)} jeux. {len(travaux) - len(reste)} images déjà là, {len(reste)} à chercher.\n")
    absents, pannes, faits, debut = [], [], 0, time.monotonic()

    def un(t):
        try:
            return t, chercher(*t[1:4]), None
        except Exception as e:                      # une panne n'arrête pas les autres
            return t, None, e

    with ThreadPoolExecutor(4) as equipe:           # poli : quatre à la fois
        for i, (t, d, e) in enumerate(equipe.map(un, reste), 1):
            if d:
                t[4].parent.mkdir(parents=True, exist_ok=True)
                neuf = t[4].with_suffix(".neuf")
                neuf.write_bytes(d)
                neuf.replace(t[4])
                faits += 1
            elif e:
                pannes.append((t[0], e))
            elif t[2] == GENRES[0]:
                absents.append(t[0])
            print(f"\r  {i} / {len(reste)}", end="", flush=True)
    print(f"\n\n{faits} images téléchargées en {time.monotonic() - debut:.0f} s.")
    if absents:
        print("Sans jaquette : " + ", ".join(absents))
    if pannes:
        print(f"{len(pannes)} n'ont pas répondu (la première : {pannes[0][1]}). Relancez : seules celles-là seront reprises.")
    if any(o.vers.rglob("*.png")):
        print(f"\nDossier à choisir dans Tourneo :\n  {o.vers}\nJeux > Ajouter un jeu > Mes images > Choisir un dossier")
    return 1 if pannes and not faits else 0


if __name__ == "__main__":
    sys.exit(main())
