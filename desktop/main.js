// stratVal desktop: runs the same server.py as the web version and shows it in a native window.
const { app, BrowserWindow, shell, dialog } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const net = require("net");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const ICON = path.join(__dirname, "icon.png");
let server;

// Read ../.env so the desktop app gets GEMINI_API_KEY without setting it by hand (real env vars win).
function loadEnv() {
  const env = { ...process.env };
  try {
    for (const line of fs.readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/i);
      if (m && m[2] && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {} // no .env: fine, the coach just stays off
  return env;
}

// A free port, so the desktop app never clashes with a web server already running on 8787.
const freePort = () => new Promise((ok, fail) => {
  const s = net.createServer().once("error", fail).listen(0, "127.0.0.1", () => {
    const { port } = s.address();
    s.close(() => ok(port));
  });
});

async function waitFor(url, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 200))) {
    if (server.exitCode !== null) throw new Error(`server.py exited with code ${server.exitCode}`);
    try { if ((await fetch(url)).ok) return; } catch {}
  }
  throw new Error("server.py did not start in time");
}

// First run: build data/ from the GRID feeds (a few minutes), showing progress in a splash window.
function buildData(env, python) {
  const splash = new BrowserWindow({ width: 480, height: 320, frame: false, resizable: false, icon: ICON, backgroundColor: "#07090c" });
  splash.loadFile(path.join(__dirname, "splash.html"));
  const say = (id, text) => splash.webContents.executeJavaScript(`document.getElementById(${JSON.stringify(id)}).textContent = ${JSON.stringify(text)}`).catch(() => {});
  splash.webContents.once("did-finish-load", () => say("status", "First run: building match data from the GRID feeds (a few minutes)…"));
  return new Promise((ok, fail) => {
    const build = spawn(python, ["build_data.py"], { cwd: ROOT, env: { ...env, PYTHONUNBUFFERED: "1" } });
    let tail = "";
    const onData = (d) => {
      tail = (tail + d).slice(-2000);
      const line = String(d).trim().split(/\r?\n/).pop();
      if (line) say("log", line);
    };
    build.stdout.on("data", onData);
    build.stderr.on("data", onData);
    build.on("error", (e) => { splash.destroy(); fail(e); });
    build.on("close", (code) => {
      splash.destroy();
      code === 0 ? ok() : fail(new Error(`build_data.py failed (code ${code}):\n${tail.trim().split(/\r?\n/).slice(-6).join("\n")}`));
    });
  });
}

function createWindow(origin) {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 640,
    title: "stratVal Utility Lab", icon: ICON, backgroundColor: "#07090c", show: false, autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  // The board opens in a named window (web/windows.js): keep that in-app, send real external links to the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === "about:blank" || url.startsWith(origin)) {
      return { action: "allow", overrideBrowserWindowOptions: { width: 1400, height: 880, autoHideMenuBar: true, icon: ICON, backgroundColor: "#07090c" } };
    }
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.once("ready-to-show", () => win.show());
  win.loadURL(origin + "/");
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(async () => {
    const env = loadEnv();
    const python = env.PYTHON || (process.platform === "win32" ? "python" : "python3");
    if (!fs.existsSync(path.join(ROOT, "data", "index.json"))) {
      try {
        await buildData(env, python);
      } catch (e) {
        dialog.showErrorBox("stratVal", `Could not build the match data.\n\n${e.message}\n\nClone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter next to this project (or set STL_DATA_DIR in .env) and make sure Python 3.14+ is on PATH.`);
        return app.quit();
      }
    }
    const port = await freePort();
    server = spawn(python, ["server.py"], { cwd: ROOT, env: { ...env, PORT: String(port), HOST: "127.0.0.1" }, stdio: "inherit" });
    server.on("error", () => {}); // reported by waitFor via exitCode
    const origin = `http://127.0.0.1:${port}`;
    try {
      await waitFor(origin + "/api/status");
    } catch (e) {
      dialog.showErrorBox("stratVal", `Could not start the local server.\n\n${e.message}\n\nNeeds Python 3.14+ on PATH (or set PYTHON) and data/ built with: python build_data.py`);
      return app.quit();
    }
    createWindow(origin);
  });

  app.on("window-all-closed", () => { if (server) app.quit(); }); // not while only the first-run splash closed
  app.on("quit", () => server && server.kill());
}
