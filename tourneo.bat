@echo off
rem Double-cliquez : le relais demarre et l ecran principal s ouvre.
chcp 65001 >nul
title Tourneo
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (py -3 outils\serveur.py) else (python outils\serveur.py)
pause
