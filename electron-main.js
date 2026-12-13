import { app, BrowserWindow } from "electron";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logPath = path.join(app.getPath("userData"), "app-log.txt");
const iconPath = path.join(__dirname, "frontend/public/favicon.ico");

// The deployed Worker. Override with the COEFFICIENT_URL environment variable
// (e.g. http://localhost:3001 while running `npm run dev:workers`).
const APP_URL = process.env.COEFFICIENT_URL || "https://co-efficient.atlanticwhale727.workers.dev";

function log(msg) {
    const line = `[${new Date().toISOString()}] ${msg}\n`;
    fs.appendFileSync(logPath, line);
    console.log(msg);
}

let mainWindow;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        icon: iconPath,
        webPreferences: {
            contextIsolation: true,
        },
    });

    mainWindow.webContents.on("did-fail-load", (event, code, desc) => {
        log(`Page failed to load: ${desc} (code ${code}). Retrying in 5s...`);
        setTimeout(loadApp, 5000);
    });

    loadApp();
}

function loadApp() {
    log(`Loading ${APP_URL} ...`);
    mainWindow.loadURL(APP_URL);
}

app.whenReady().then(() => {
    log("App ready.");
    createWindow();
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});
