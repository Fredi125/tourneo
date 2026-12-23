# Tourneo sur un serveur

Pour Ubuntu ou Debian avec nginx et certbot déjà en place. Le serveur garde
la soirée, les invités s'y connectent de n'importe où, et un push sur `dev`
met le site à jour.

## Installer

1. Chez l'hébergeur DNS, un enregistrement **A** : `tourneo` vers l'adresse
   du serveur.
2. Sur le serveur :

   ```bash
   git clone --branch dev https://github.com/Fredi125/tourneo.git ~/tourneo-installation
   sudo bash ~/tourneo-installation/deploiement/installer.sh
   ```

   L'installateur vérifie d'abord que le port, le domaine et les noms sont
   libres, et s'arrête sans rien écrire sinon.
3. Le HTTPS, une fois que le nom répond :

   ```bash
   sudo certbot --nginx --redirect -d tourneo.fmpinfo.ca
   ```
4. Le lien secret de l'organisateur, à garder pour soi :

   ```bash
   sudo tourneo lien
   ```

   Ouvert une première fois, il permet de choisir un nom et un mot de passe
   dans *Réglages → Votre accès*. On entre ensuite par
   `https://tourneo.fmpinfo.ca/admin`.

## Au quotidien

| Commande | Effet |
|---|---|
| `sudo tourneo etat` | la version en ligne, et si elle répond |
| `sudo tourneo lien` | le lien d'organisateur |
| `sudo tourneo changer-lien` | annule l'ancien lien et en donne un neuf |
| `sudo tourneo deployer` | met à jour sans attendre la minuterie |
| `sudo tourneo deployer --force` | réessaie une version refusée |
| `journalctl -u tourneo-deploiement -n 30` | ce qu'a donné la dernière mise à jour |

## Ce qui est installé

| Où | Quoi |
|---|---|
| `/opt/tourneo` | les trois dernières versions du code |
| `/var/lib/tourneo` | la soirée, ses copies de sûreté, l'album photo (1,5 Go au plus) et la clé de l'organisateur, lisibles par `tourneo` seulement |
| `/etc/tourneo.conf` | domaine, port, branche |
| `/etc/nginx/sites-available/<domaine>` | le site |
| `tourneo.service`, `tourneo-deploiement.timer` | le relais, et la minuterie qui regarde GitHub |

Aucune clé n'est donnée à GitHub et rien ne s'ouvre vers l'extérieur : c'est
le serveur qui va voir s'il y a du neuf.

## Tout enlever

```bash
sudo systemctl disable --now tourneo.service tourneo-deploiement.timer
sudo rm /etc/systemd/system/tourneo.service /etc/systemd/system/tourneo-deploiement.*
sudo rm /etc/nginx/sites-enabled/tourneo.fmpinfo.ca /etc/nginx/sites-available/tourneo.fmpinfo.ca
sudo systemctl daemon-reload && sudo systemctl reload nginx
sudo rm -r /opt/tourneo /etc/tourneo.conf /usr/local/bin/tourneo
sudo rm -r /var/lib/tourneo      # efface la soirée et la ligue gardées en ligne
sudo userdel tourneo
```
