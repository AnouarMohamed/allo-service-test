@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0test-spreadsheet.ps1" %*
exit /b %ERRORLEVEL%
