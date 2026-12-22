@echo off
rem Double-cliquez : les jaquettes des jeux video arrivent dans le dossier jaquettes.
chcp 65001 >nul
title Tourneo - jaquettes
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (py -3 outils\jaquettes.py) else (python outils\jaquettes.py)
if exist jaquettes explorer jaquettes
pause
