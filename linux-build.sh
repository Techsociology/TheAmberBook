#!/usr/bin/env bash
#
# linux-build.sh
# ---------------------------------------------------------------------------
# Builds "The Amber Book" web app and packages it into a standalone Linux
# desktop executable (Electron) inside ./release/
#
# Usage:
#   chmod +x linux-build.sh
#   ./linux-build.sh
#
# Requirements:
#   - Node.js 18+ and npm
#   - (optional) appimagetool on your PATH if you want a single-file .AppImage
#     https://github.com/AppImage/AppImageKit/releases
# ---------------------------------------------------------------------------

set -euo pipefail

APP_NAME="TheAmberBook"
PRODUCT_NAME="The Amber Book"
ARCH="x64"
OUT_DIR="release"
STAGE_DIR="electron"

echo "==> [1/5] Installing dependencies..."
npm install

echo "==> [2/5] Building web app (vite build)..."
npm run build

echo "==> [3/5] Copying web build into the Electron shell..."
rm -rf "${STAGE_DIR}/dist"
cp -r dist "${STAGE_DIR}/dist"

echo "==> [4/5] Packaging Electron app for Linux (${ARCH})..."
rm -rf "${OUT_DIR}/${APP_NAME}-linux-${ARCH}"
npx electron-packager "${STAGE_DIR}" "${APP_NAME}" \
  --platform=linux \
  --arch="${ARCH}" \
  --out="${OUT_DIR}" \
  --icon="${STAGE_DIR}/icon.png" \
  --app-copyright="The Amber Book" \
  --overwrite

APP_DIR="${OUT_DIR}/${APP_NAME}-linux-${ARCH}"
echo "==> Standalone app folder created at: ${APP_DIR}"
echo "    Run it directly with: ./${APP_DIR}/${APP_NAME}"

echo "==> [5/5] Attempting to build a single-file .AppImage (optional)..."
if command -v appimagetool >/dev/null 2>&1; then
  APPDIR="${OUT_DIR}/${APP_NAME}.AppDir"
  rm -rf "${APPDIR}"
  mkdir -p "${APPDIR}/usr/bin"
  cp -r "${APP_DIR}"/* "${APPDIR}/usr/bin/"
  cp "${STAGE_DIR}/icon.png" "${APPDIR}/${APP_NAME}.png"

  cat > "${APPDIR}/${APP_NAME}.desktop" <<EOF
[Desktop Entry]
Name=${PRODUCT_NAME}
Exec=${APP_NAME}
Icon=${APP_NAME}
Type=Application
Categories=Utility;
EOF

  cat > "${APPDIR}/AppRun" <<EOF
#!/bin/bash
HERE="\$(dirname "\$(readlink -f "\${0}")")"
exec "\${HERE}/usr/bin/${APP_NAME}" "\$@"
EOF
  chmod +x "${APPDIR}/AppRun"

  appimagetool "${APPDIR}" "${OUT_DIR}/${PRODUCT_NAME// /}-x86_64.AppImage"
  echo "==> AppImage created in ${OUT_DIR}/"
else
  echo "    'appimagetool' not found on PATH — skipping .AppImage step."
  echo "    Install it from https://github.com/AppImage/AppImageKit/releases"
  echo "    to produce a single-file .AppImage next time. The runnable app"
  echo "    folder above works perfectly fine on its own in the meantime."
fi

echo "==> Done! See the '${OUT_DIR}/' folder for your build output."
