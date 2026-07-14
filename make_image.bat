@echo off
setlocal enabledelayedexpansion

:: ---------------------------------------------------------------------------
:: make_image.bat
:: ---------------------------------------------------------------------------
:: Builds "The Amber Book" web app and packages it into a standalone Windows
:: application folder ("image") using electron-packager. This output is what
:: installer.nsi packages into a Windows installer (.exe).
::
:: Usage:
::   make_image.bat
::
:: Requirements:
::   - Node.js 18+ and npm installed and on PATH
:: ---------------------------------------------------------------------------

set APP_NAME=TheAmberBook
set ARCH=x64
set OUT_DIR=release
set STAGE_DIR=electron

echo ==^> [1/4] Installing dependencies...
call npm install
if errorlevel 1 goto :error

echo ==^> [2/4] Building web app (vite build)...
call npm run build
if errorlevel 1 goto :error

echo ==^> [3/4] Copying web build into the Electron shell...
if exist "%STAGE_DIR%\dist" rmdir /s /q "%STAGE_DIR%\dist"
xcopy /e /i /y "dist" "%STAGE_DIR%\dist" >nul
if errorlevel 1 goto :error

echo ==^> [4/4] Packaging Electron app image for Windows (%ARCH%)...
if exist "%OUT_DIR%\%APP_NAME%-win32-%ARCH%" rmdir /s /q "%OUT_DIR%\%APP_NAME%-win32-%ARCH%"
call npx electron-packager "%STAGE_DIR%" "%APP_NAME%" --platform=win32 --arch=%ARCH% --out=%OUT_DIR% --overwrite --app-copyright="The Amber Book"
if errorlevel 1 goto :error

echo.
echo ==^> Success! Application image created at:
echo     %OUT_DIR%\%APP_NAME%-win32-%ARCH%\%APP_NAME%.exe
echo.
echo Next step: run "makensis installer.nsi" (or double-click installer.nsi
echo if NSIS is installed) to build the Windows installer executable.
goto :eof

:error
echo.
echo Build failed. See the messages above for details.
exit /b 1
