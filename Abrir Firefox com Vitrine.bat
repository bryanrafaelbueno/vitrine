@echo off
setlocal
cd /d "%~dp0"
where pythonw >nul 2>&1
if %errorlevel%==0 (
  start "" pythonw "tools\install_temp.py"
) else (
  start "" python "tools\install_temp.py"
)
endlocal
