const { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const python = require('./python.cjs');
const requests = require('./requests.cjs');
const storage = require('./storage.cjs');

const DEV_URL = app.isPackaged ? undefined : process.env.DADA_DEV_URL;
const INDEX = path.join(__dirname, '..', 'dist', 'index.html');
// O Chromium sempre mostra a letra da unidade em maiúscula, mesmo que o app tenha sido aberto por `e:\`.
const INDEX_URL = pathToFileURL(INDEX).href.replace(/^file:\/\/\/[a-z]:/, (start) => start.slice(0, -2) + start.slice(-2).toUpperCase());
const PYTHON_DIR = app.isPackaged ? path.join(process.resourcesPath, 'python') : path.join(__dirname, '..', 'python');
const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;

const dataDir = storage.resolveDataDir({
  override: process.env.DADA_DATA_DIR,
  portableDir,
  userData: app.getPath('userData'),
});
// Portátil e instalado têm trava e perfil próprios: um não impede o outro de abrir.
app.setPath('userData', path.join(dataDir, 'perfil'));

// Precisa vir antes de o app ficar pronto.
protocol.registerSchemesAsPrivileged([{ scheme: python.SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1290,
    height: 820,
    minWidth: 940,
    minHeight: 620,
    show: false,
    title: 'Dada',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#141416' : '#FCFBF8',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => (win = null));

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  if (DEV_URL) win.loadURL(DEV_URL);
  else win.loadFile(INDEX);
}

/** Só a nossa página pode pedir leitura ou gravação. */
function trusted(event) {
  const url = event.senderFrame?.url ?? '';
  const expected = DEV_URL ?? INDEX_URL;
  if (!url.startsWith(expected)) throw new Error('Origem não permitida.');
}

function handle(channel, fn) {
  ipcMain.handle(channel, (event, ...args) => {
    trusted(event);
    return fn(...args);
  });
}

handle('dados:carregar', () => storage.load(dataDir));
handle('dados:salvar', (text) => storage.save(dataDir, text));
handle('dados:isolar', () => storage.quarantine(dataDir));
handle('app:info', () => ({ version: app.getVersion(), portable: Boolean(portableDir), dataDir }));
handle('app:abrir-pasta', () => shell.openPath(dataDir));

ipcMain.on('dados:salvar-agora', (event, text) => {
  try {
    trusted(event);
    storage.save(dataDir, text);
    event.returnValue = true;
  } catch (e) {
    console.error(e);
    event.returnValue = false;
  }
});

handle('dados:exportar', async (text) => {
  const day = new Date().toISOString().slice(0, 10);
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Salvar cópia de segurança',
    defaultPath: `dada-copia-${day}.json`,
    filters: [{ name: 'Cópia do Dada', extensions: ['json'] }],
  });
  if (canceled || !filePath) return false;
  fs.writeFileSync(filePath, text, 'utf8');
  return true;
});

handle('dados:importar', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'Abrir cópia de segurança',
    properties: ['openFile'],
    filters: [{ name: 'Cópia do Dada', extensions: ['json'] }],
  });
  return canceled ? null : fs.readFileSync(filePaths[0], 'utf8');
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, done) => done(false));
    protocol.handle(python.SCHEME, python.server(PYTHON_DIR));
    if (!DEV_URL) {
      // Offline de verdade: nada além dos arquivos do próprio app e do endereço interno do Python.
      session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !requests.allowed(d.url, path.dirname(INDEX)) }));
    }
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
