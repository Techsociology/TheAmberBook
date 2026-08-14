; ---------------------------------------------------------------------------
; installer.nsi
; ---------------------------------------------------------------------------
; NSIS script that packages the electron-packager output produced by
; make_image.bat (release\TheAmberBook-win32-x64\) into a Windows installer
; executable: TheAmberBook-Setup.exe
;
; Requirements:
;   - NSIS 3.x (https://nsis.sourceforge.io/Download)
;   - Run make_image.bat FIRST so release\TheAmberBook-win32-x64\ exists.
;
; Usage (from a "Developer/Command" prompt, with makensis.exe on PATH):
;   makensis installer.nsi
;
; Or simply right-click installer.nsi -> "Compile NSIS Script" if you
; installed the NSIS GUI.
; ---------------------------------------------------------------------------

!include "MUI2.nsh"

; ---- Basic app info ----
; VERSION is passed in by the CI workflow via /DVERSION=x.y.z
; When compiling locally without /DVERSION, fall back to "0.0.0"
!ifndef VERSION
  !define VERSION "0.0.0"
!endif

!define APP_NAME "The Amber Book"
!define APP_EXE "TheAmberBook.exe"
!define SOURCE_DIR "release\TheAmberBook-win32-x64"

Name "${APP_NAME} ${VERSION}"
OutFile "TheAmberBook_Setup_${VERSION}.exe"
InstallDir "$PROGRAMFILES64\The Amber Book"
InstallDirRegKey HKCU "Software\TheAmberBook" "Install_Dir"
RequestExecutionLevel admin

; ---- UI ----
!define MUI_ABORTWARNING
; Uncomment the next line once you have converted electron\icon.png to a
; proper .ico file (NSIS requires .ico, not .png):
; !define MUI_ICON "electron\icon.ico"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

; ---- Install section ----
Section "Install"
  SetOutPath "$INSTDIR"

  ; Copy the entire electron-packager output folder
  File /r "${SOURCE_DIR}\*.*"

  ; Write uninstaller
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; Registry entries for Add/Remove Programs
  WriteRegStr HKCU "Software\TheAmberBook" "Install_Dir" "$INSTDIR"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\TheAmberBook" \
                   "DisplayName" "${APP_NAME}"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\TheAmberBook" \
                   "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\TheAmberBook" \
                   "UninstallString" "$\"$INSTDIR\Uninstall.exe$\""
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\TheAmberBook" \
                   "InstallLocation" "$\"$INSTDIR$\""
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\TheAmberBook" \
                   "NoModify" 1
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\TheAmberBook" \
                   "NoRepair" 1

  ; Start Menu shortcuts
  CreateDirectory "$SMPROGRAMS\The Amber Book"
  CreateShortcut "$SMPROGRAMS\The Amber Book\The Amber Book.lnk" "$INSTDIR\${APP_EXE}"
  CreateShortcut "$SMPROGRAMS\The Amber Book\Uninstall.lnk" "$INSTDIR\Uninstall.exe"

  ; Desktop shortcut
  CreateShortcut "$DESKTOP\The Amber Book.lnk" "$INSTDIR\${APP_EXE}"
SectionEnd

; ---- Uninstall section ----
Section "Uninstall"
  RMDir /r "$INSTDIR"

  Delete "$SMPROGRAMS\The Amber Book\The Amber Book.lnk"
  Delete "$SMPROGRAMS\The Amber Book\Uninstall.lnk"
  RMDir "$SMPROGRAMS\The Amber Book"
  Delete "$DESKTOP\The Amber Book.lnk"

  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\TheAmberBook"
  DeleteRegKey HKCU "Software\TheAmberBook"
SectionEnd
