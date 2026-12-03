const { app, BrowserWindow, ipcMain, session, shell } = require('electron');
const crypto = require('crypto');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DIST_DIR = path.join(__dirname, '..', 'dist');
const PREFERRED_PORT = 45892;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

let localServer = null;
let activePort = PREFERRED_PORT;
let mainWindow = null;
let pendingAuthNonce = null;

function isLoopbackAddress(addr) {
  return (
    addr === '127.0.0.1' ||
    addr === '::1' ||
    addr === '::ffff:127.0.0.1'
  );
}

function startOfflineStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = req.url || '/';

      // Secure loopback-only Google Auth credential relay from system browser
      if (req.method === 'POST' && reqUrl.startsWith('/__desktop-auth-callback')) {
        if (!isLoopbackAddress(req.socket.remoteAddress || '')) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false }));
          return;
        }

        let body = '';
        let tooLarge = false;
        req.on('data', (chunk) => {
          body += chunk.toString('utf8');
          if (body.length > 65536) {
            tooLarge = true;
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false }));
            req.destroy();
          }
        });
        req.on('end', () => {
          if (tooLarge) return;
          try {
            const parsed = JSON.parse(body || '{}');
            const { nonce, idToken, accessToken } = parsed;
            if (
              !pendingAuthNonce ||
              typeof nonce !== 'string' ||
              nonce !== pendingAuthNonce ||
              (!idToken && !accessToken)
            ) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false, error: 'invalid_nonce' }));
              return;
            }

            pendingAuthNonce = null;
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('inugest:desktop-auth-credential', {
                idToken: typeof idToken === 'string' ? idToken : null,
                accessToken: typeof accessToken === 'string' ? accessToken : null,
              });
              if (mainWindow.isMinimized()) mainWindow.restore();
              mainWindow.focus();
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false }));
          }
        });
        return;
      }

      const urlPath = reqUrl.split('?')[0];
      const safeRel = path
        .normalize(urlPath)
        .replace(/^(\.\.[/\\])+/, '')
        .replace(/^[/\\]+/, '');
      let filePath = path.resolve(DIST_DIR, safeRel || 'index.html');

      if (
        !filePath.startsWith(DIST_DIR + path.sep) ||
        !fs.existsSync(filePath) ||
        fs.statSync(filePath).isDirectory()
      ) {
        filePath = path.join(DIST_DIR, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', () => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        resolve({ server, port: addr.port });
      });
    });

    server.listen(PREFERRED_PORT, '127.0.0.1', () => {
      resolve({ server, port: PREFERRED_PORT });
    });
  });
}

async function createWindow() {
  const { server, port } = await startOfflineStaticServer();
  localServer = server;
  activePort = port;

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 960,
    minHeight: 680,
    title: 'InuGest — Balcão e Stock (Costatec, Lda)',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({
    action: 'allow',
    overrideBrowserWindowOptions: {
      autoHideMenuBar: true,
      width: 520,
      height: 680,
      icon: path.join(__dirname, 'icon.png'),
    },
  }));
  mainWindow.loadURL(`http://localhost:${port}`);
}

app.whenReady().then(() => {
  // Strip Electron tokens from User-Agent / Sec-CH-UA so Google OAuth popups aren't blocked
  const cleanUA = app.userAgentFallback
    .replace(/Electron\/\S+\s?/gi, '')
    .replace(/inugest\/\S+\s?/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  app.userAgentFallback = cleanUA;

  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    details.requestHeaders['User-Agent'] = cleanUA;
    if (details.requestHeaders['Sec-CH-UA']) {
      details.requestHeaders['Sec-CH-UA'] = details.requestHeaders['Sec-CH-UA']
        .replace(/"Electron";v="[^"]*",?\s*/gi, '');
    }
    callback({ requestHeaders: details.requestHeaders });
  });

  ipcMain.handle('inugest:start-browser-auth', async () => {
    pendingAuthNonce = crypto.randomBytes(16).toString('hex');
    const authUrl = `http://localhost:${activePort}/?desktopAuth=1&nonce=${pendingAuthNonce}`;
    await shell.openExternal(authUrl);
    return { started: true };
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (localServer) {
    localServer.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
