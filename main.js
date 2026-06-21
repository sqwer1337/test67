const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');

app.commandLine.appendSwitch('disable-features', 'OverlayScrollbar');

let mainWindow;

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 937,
    height: 625,
    minWidth: 937,
    minHeight: 625,
    frame: false,
    title: "AniPlay",
    icon: path.join(__dirname, './src/assets/icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  Menu.setApplicationMenu(null);
  mainWindow.loadFile(path.join(__dirname, 'build', 'index.html'));
  
  // Отправляем сигнал, что окно готово
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('window-ready');
  });
};

app.whenReady().then(createWindow);

// ===== Управление окном =====
ipcMain.handle('window:minimize', () => {
  const win = BrowserWindow.getFocusedWindow();
  if (win) win.minimize();
  return true;
});

ipcMain.handle('window:maximize', () => {
  const win = BrowserWindow.getFocusedWindow();
  if (win) win.maximize();
  return true;
});

ipcMain.handle('window:unmaximize', () => {
  const win = BrowserWindow.getFocusedWindow();
  if (win) win.unmaximize();
  return true;
});

ipcMain.handle('window:toggleMaximize', () => {
  const win = BrowserWindow.getFocusedWindow();
  if (win) {
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  }
  return true;
});

ipcMain.handle('window:isMaximized', () => {
  const win = BrowserWindow.getFocusedWindow();
  return win ? win.isMaximized() : false;
});

ipcMain.handle('window:close', () => {
  const win = BrowserWindow.getFocusedWindow();
  if (win) win.close();
  return true;
});

// ===== Навигация =====
ipcMain.handle('navigate:back', () => {
  const win = BrowserWindow.getFocusedWindow();
  if (win) win.webContents.goBack();
  return true;
});

ipcMain.handle('navigate:forward', () => {
  const win = BrowserWindow.getFocusedWindow();
  if (win) win.webContents.goForward();
  return true;
});

ipcMain.handle('navigate:home', () => {
  const win = BrowserWindow.getFocusedWindow();
  if (win) win.webContents.loadFile(path.join(__dirname, 'build', 'index.html'));
  return true;
});

// Обработка навигации внутри приложения
ipcMain.on('navigate-to', (event, path) => {
  const win = BrowserWindow.getFocusedWindow();
  if (win) {
    win.webContents.send('navigate-in-app', path);
  }
});