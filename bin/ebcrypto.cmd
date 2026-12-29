@echo off
rem Source-distribution CLI wrapper for Windows; Node.js (>= 22) is required.
rem Kept ASCII-only so cmd.exe OEM code pages (e.g. cp936) never misparse lines.
setlocal EnableExtensions

set "NODE_EXE="
if defined EBCTF_NODE if exist "%EBCTF_NODE%" set "NODE_EXE=%EBCTF_NODE%"
if not defined NODE_EXE (
  for /f "delims=" %%I in ('where node 2^>nul') do (
    if not defined NODE_EXE set "NODE_EXE=%%I"
  )
)
if not defined NODE_EXE (
  echo EBCrypto CLI requires Node.js 22 or newer on PATH. 1>&2
  echo   Install Node.js, or set EBCTF_NODE to the absolute path of node.exe. 1>&2
  exit /b 2
)

set "CLI=%~dp0..\mcp\cli.mjs"
if not exist "%CLI%" (
  echo EBCrypto CLI cannot find mcp\cli.mjs next to this wrapper. 1>&2
  echo   Please re-extract the full package. 1>&2
  exit /b 2
)

set "MIN_MAJOR=22"
if defined EBCTF_MIN_NODE_MAJOR set "MIN_MAJOR=%EBCTF_MIN_NODE_MAJOR%"
for /f "delims=0123456789" %%X in ("%MIN_MAJOR%") do (
  echo EBCTF_MIN_NODE_MAJOR must be an integer, got "%MIN_MAJOR%". 1>&2
  exit /b 2
)

set "NODE_MAJOR="
for /f "tokens=1 delims=." %%V in ('"%NODE_EXE%" -v 2^>nul') do set "NODE_MAJOR=%%V"
if not defined NODE_MAJOR (
  echo Cannot run "%NODE_EXE%" -v - check that Node.js installation. 1>&2
  exit /b 2
)
set "NODE_MAJOR=%NODE_MAJOR:v=%"
if not defined NODE_MAJOR (
  echo Cannot parse the Node.js version reported by "%NODE_EXE%". 1>&2
  exit /b 2
)
for /f "delims=0123456789" %%X in ("%NODE_MAJOR%") do (
  echo Cannot parse the Node.js version reported by "%NODE_EXE%". 1>&2
  exit /b 2
)
if %NODE_MAJOR% LSS %MIN_MAJOR% (
  echo EBCrypto CLI requires Node.js %MIN_MAJOR% or newer, found major version %NODE_MAJOR%. 1>&2
  echo   Upgrade Node.js, or set EBCTF_NODE to a newer node.exe. 1>&2
  exit /b 2
)

rem --no-warnings suppresses Node module/experimental stderr notices containing local paths.
"%NODE_EXE%" --no-warnings "%CLI%" %*
exit /b %errorlevel%
