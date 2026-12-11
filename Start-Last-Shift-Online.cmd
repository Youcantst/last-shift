@echo off
setlocal
cd /d "%~dp0"
call Start-Last-Shift.cmd --prepare
if errorlevel 1 exit /b 1
node hosting\start-online.mjs
if errorlevel 1 pause
