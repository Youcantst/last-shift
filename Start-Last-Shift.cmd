@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 goto missing_node
where npm.cmd >nul 2>&1
if errorlevel 1 goto missing_node
if not exist "node_modules\express\package.json" goto install
if not exist "node_modules\compression\package.json" goto install
if not exist "node_modules\socket.io\package.json" goto install
if not exist "node_modules\three\package.json" goto install
if not exist "node_modules\@dimforge\rapier3d-compat\package.json" goto install
goto start

:install
call npm.cmd ci --omit=dev
if errorlevel 1 goto failed

:start
if /I "%~1"=="--prepare" exit /b 0
if not defined PORT set "PORT=3000"
echo Open http://localhost:%PORT% on this PC.
echo Keep this window open while your friends play.
call npm.cmd start
if errorlevel 1 goto failed
exit /b 0

:missing_node
echo Install Node.js 24 LTS from https://nodejs.org/ and run this file again.
pause
exit /b 1

:failed
echo LAST SHIFT stopped with an error. Review the message above.
pause
exit /b 1
