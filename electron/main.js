const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");
const fs = require("fs");

// The installed and portable builds are the same app (same name, same files),
// so by default Electron gives both the same data folder
// (%APPDATA%\The Amber Book) and they end up sharing localStorage
// (custom drinks, favorites...). The NSIS installer puts Uninstall.exe next to
// the exe and the portable zip doesn't, so: no Uninstall.exe => portable =>
// keep its data in a "data" folder next to the exe instead. If that folder
// isn't writable (e.g. run from a read-only location) it still gets its own
// separate folder in %APPDATA%, so it never touches the installed build's data.
function usePortableDataIfNeeded() {
  if (process.platform !== "win32" || !app.isPackaged) return;
  const exeDir = path.dirname(process.execPath);
  if (fs.existsSync(path.join(exeDir, "Uninstall.exe"))) return; // installed build
  const dataDir = path.join(exeDir, "data");
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.accessSync(dataDir, fs.constants.W_OK);
    app.setPath("userData", dataDir); // must run before the app is ready
  } catch {
    // Read-only location: use a separate folder, NOT the installed build's one.
    app.setPath("userData", path.join(app.getPath("appData"), "The Amber Book (Portable)"));
  }
}
usePortableDataIfNeeded();

// Two kinds of link may leave the app, and each opens in the user's own programs, never inside this
// window: the share menu's mailto: link, and the project's GitHub releases page (the "new version" link).
// Nothing else is allowed.
const ALLOWED_EXTERNAL = /^(mailto:|https:\/\/github\.com\/Techsociology\/TheAmberBook\/releases)/;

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

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (ALLOWED_EXTERNAL.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (url === win.webContents.getURL()) return;
    event.preventDefault();
    if (ALLOWED_EXTERNAL.test(url)) shell.openExternal(url);
  });

  // The Vite build outputs a single, fully self-contained dist/index.html
  // (thanks to vite-plugin-singlefile), so it can be loaded directly from disk.
  // When packaged, this file lives next to a copy of the built "dist" folder
  // (see linux-build.sh / make_image.bat), so we look in ./dist first and
  // fall back to ../dist for local/dev usage.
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
