// Krasis One for Mac and Windows: a locked-down window onto the hosted app. All data and
// sign-in stay on the server; this shell runs no remote code with Node access.
const { app, BrowserWindow, shell, session, Menu } = require("electron");
const path = require("node:path");

// K1_URL is for local testing only; installed copies always open the real app.
const APP = new URL((!app.isPackaged && process.env.K1_URL) || "https://krasis-one-agent.vercel.app");
// Pages the window itself may open: the app, and the Microsoft / Google sign-in pages used to
// link a mailbox (they send the person straight back to the app). Exact hosts only: wider
// patterns like *.google.com would also let in pages anyone can publish (sites.google.com).
const SIGN_IN = new Set(["login.microsoftonline.com", "login.microsoft.com", "login.live.com", "account.live.com", "accounts.google.com"]);
const allowedInWindow = (raw) => {
  try {
    const u = new URL(raw);
    if (u.origin === APP.origin) return true;
    return u.protocol === "https:" && SIGN_IN.has(u.hostname);
  } catch {
    return false;
  }
};
const openOutside = (raw) => {
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" || u.protocol === "mailto:") void shell.openExternal(u.toString());
  } catch {}
};

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
function create() {
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 880,
    minHeight: 600,
    title: "Krasis One",
    backgroundColor: "#0a0a0b",
    show: false,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false, spellcheck: true },
  });
  win.once("ready-to-show", () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url); // terms, privacy, help links open in the normal browser
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!allowedInWindow(url)) {
      e.preventDefault();
      openOutside(url);
    }
  });
  win.webContents.on("will-redirect", (e, url) => {
    if (!allowedInWindow(url)) e.preventDefault();
  });
  win.webContents.on("did-fail-load", (_e, code, _desc, url, isMain) => {
    if (isMain && code !== -3) void win.loadFile(path.join(__dirname, "offline.html"), { query: { to: url || APP.toString() } });
  });
  void win.loadURL(new URL("/app/home", APP).toString());
}

app.on("second-instance", () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(() => {
  // No camera, microphone, location or notifications from the web page.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === "clipboard-sanitized-write"));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === "clipboard-sanitized-write");
  app.on("web-contents-created", (_e, wc) => wc.on("will-attach-webview", (ev) => ev.preventDefault()));
  if (process.platform !== "darwin") Menu.setApplicationMenu(null);
  create();
  app.on("activate", () => BrowserWindow.getAllWindows().length === 0 && create());
});
app.on("window-all-closed", () => process.platform !== "darwin" && app.quit());
