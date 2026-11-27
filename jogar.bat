@echo off
title Gedu - Game Education na TV
echo ====================================================
echo    GEDU - GAME EDUCATION - INICIANDO PARA A TV
echo    "Aprender brincando atraves de desafios!"
echo ====================================================
echo.
echo Conecte o notebook na TV via HDMI, pareie os joysticks
echo e aperte F11 no navegador para jogar em Tela Cheia!
echo Endereco: http://localhost:5175/
echo.
cd /d "%~dp0"
npm run dev
pause
