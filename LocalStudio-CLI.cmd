@echo off
setlocal
"%USERPROFILE%\.codex\tooling\design-studio\node-v26.11.1-win-x64\node.exe" "%~dp0studio-cli.cjs" %*
exit /b %ERRORLEVEL%
