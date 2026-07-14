const { app, BrowserWindow, Menu } = require("electron");
const path = require("path");

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#1a1611",
    autoHideMenuBar: true,
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  Menu.setApplicationMenu(null);

  // The Vite build outputs a single, fully self-contained dist/index.html
  // (thanks to vite-plugin-singlefile), so it can be loaded directly from disk.
  // When packaged, this file lives next to a copy of the built "dist" folder
  // (see linux-build.sh / make_image.bat), so we look in ./dist first and
  // fall back to ../dist for local/dev usage.
  const fs = require("fs");
  const localDist = path.join(__dirname, "dist", "index.html");
  const parentDist = path.join(__dirname, "..", "dist", "index.html");
  win.loadFile(fs.existsSync(localDist) ? localDist : parentDist);
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
