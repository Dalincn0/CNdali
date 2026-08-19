/**
 * DSH Desktop - Main Process
 *
 * Electron main process that:
 * 1. Starts the DSH backend (pnpm dsh web)
 * 2. Creates the main window with WebContentsView
 * 3. Manages system tray
 * 4. Handles IPC communication
 */

const { app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage } = require('electron')
const { spawn, exec } = require('child_process')
const path = require('path')
const net = require('net')
const fs = require('fs')

// ─── Configuration ───────────────────────────────────────────────────────────

const CONFIG = {
  DSH_PORT: 3080,
  DSH_HOST: '127.0.0.1',
  DSH_STARTUP_TIMEOUT: 30000, // 30 seconds
  DSH_HEALTH_CHECK_INTERVAL: 5000, // 5 seconds
  WINDOW_WIDTH: 1200,
  WINDOW_HEIGHT: 800,
  WINDOW_MIN_WIDTH: 800,
  WINDOW_MIN_HEIGHT: 600,
}

// ─── State ───────────────────────────────────────────────────────────────────

let mainWindow = null
let tray = null
let dshProcess = null
let dshPort = CONFIG.DSH_PORT
let isQuitting = false

// ─── DSH Backend Management ──────────────────────────────────────────────────

/**
 * Find an available port starting from the default.
 */
function findAvailablePort(startPort) {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.listen(startPort, CONFIG.DSH_HOST, () => {
      const port = server.address().port
      server.close(() => resolve(port))
    })
    server.on('error', () => {
      resolve(findAvailablePort(startPort + 1))
    })
  })
}

/**
 * Kill existing processes on a port (Windows).
 */
function killPortProcess(port) {
  return new Promise((resolve) => {
    const { execSync } = require('child_process')
    try {
      // Find process using the port
      const result = execSync(`netstat -ano | findstr :${port} | findstr LISTENING`, { encoding: 'utf-8' })
      const lines = result.trim().split('\n')
      for (const line of lines) {
        const parts = line.trim().split(/\s+/)
        const pid = parts[parts.length - 1]
        if (pid && pid !== '0') {
          console.log(`[DSH Desktop] Killing process ${pid} on port ${port}`)
          try {
            execSync(`taskkill /F /PID ${pid}`, { encoding: 'utf-8' })
          } catch (e) {
            // Process might already be dead
          }
        }
      }
    } catch (e) {
      // No process found on port, which is fine
    }
    setTimeout(resolve, 1000)
  })
}

/**
 * Start the DSH backend process.
 */
async function startDSHBackend() {
  console.log('[DSH Desktop] Starting DSH backend...')

  // Kill any existing process on default port
  await killPortProcess(CONFIG.DSH_PORT)

  // Find available port
  dshPort = await findAvailablePort(CONFIG.DSH_PORT)
  console.log(`[DSH Desktop] Using port: ${dshPort}`)

  // Determine DSH path
  const dshPath = getDSHPath()
  console.log(`[DSH Desktop] DSH path: ${dshPath}`)

  // Start DSH process with explicit port argument
  const env = {
    ...process.env,
    DSH_PORT: String(dshPort),
    DSH_HOST: CONFIG.DSH_HOST,
  }

  // Use --port flag if DSH supports it, otherwise rely on env
  dshProcess = spawn('pnpm', ['dsh', 'web', '--port', String(dshPort)], {
    cwd: dshPath,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
  })

  dshProcess.stdout.on('data', (data) => {
    const msg = data.toString()
    console.log(`[DSH] ${msg}`)
    if (mainWindow) {
      mainWindow.webContents.send('dsh:log', msg)
    }
  })

  dshProcess.stderr.on('data', (data) => {
    const msg = data.toString()
    console.error(`[DSH] ${msg}`)
    if (mainWindow) {
      mainWindow.webContents.send('dsh:log', msg)
    }
  })

  dshProcess.on('error', (err) => {
    console.error('[DSH Desktop] Failed to start DSH:', err)
    if (mainWindow) {
      mainWindow.webContents.send('dsh:error', err.message)
    }
  })

  dshProcess.on('exit', (code) => {
    console.log(`[DSH Desktop] DSH process exited with code: ${code}`)
    dshProcess = null
    if (mainWindow) {
      mainWindow.webContents.send('dsh:exit', code)
    }
  })

  // Wait for DSH to be ready
  return waitForDSHReady()
}

/**
 * Get the DSH installation path.
 */
function getDSHPath() {
  // Check multiple possible locations
  const possiblePaths = [
    // Development: relative to app
    path.join(__dirname, '..', '..', '..', 'deepseek-harness'),
    // Production: bundled with app
    path.join(process.resourcesPath, 'dsh'),
    // User specified
    process.env.DSH_PATH,
  ].filter(Boolean)

  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      return p
    }
  }

  // Default: assume DSH is in PATH
  return process.cwd()
}

/**
 * Wait for DSH backend to be ready.
 */
function waitForDSHReady() {
  return new Promise((resolve, reject) => {
    const startTime = Date.now()
    const checkInterval = setInterval(async () => {
      try {
        const ready = await checkDSHHealth()
        if (ready) {
          clearInterval(checkInterval)
          console.log('[DSH Desktop] DSH backend is ready!')
          resolve()
        }
      } catch (err) {
        // Ignore errors during startup
      }

      if (Date.now() - startTime > CONFIG.DSH_STARTUP_TIMEOUT) {
        clearInterval(checkInterval)
        reject(new Error('DSH backend startup timeout'))
      }
    }, 1000)
  })
}

/**
 * Check if DSH backend is healthy.
 */
function checkDSHHealth() {
  return new Promise((resolve) => {
    const req = require('http')
    const url = `http://${CONFIG.DSH_HOST}:${dshPort}`

    req.get(url, (res) => {
      resolve(res.statusCode === 200)
    }).on('error', () => {
      resolve(false)
    })
  })
}

/**
 * Stop the DSH backend process.
 */
function stopDSHBackend() {
  if (dshProcess) {
    console.log('[DSH Desktop] Stopping DSH backend...')
    dshProcess.kill('SIGTERM')
    dshProcess = null
  }
}

// ─── Window Management ───────────────────────────────────────────────────────

/**
 * Create the main application window.
 */
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: CONFIG.WINDOW_WIDTH,
    height: CONFIG.WINDOW_HEIGHT,
    minWidth: CONFIG.WINDOW_MIN_WIDTH,
    minHeight: CONFIG.WINDOW_MIN_HEIGHT,
    title: 'DeepSeek Harness 桌面版',
    icon: getIconPath(),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    show: false, // Don't show until ready
    backgroundColor: '#1a1a2e',
  })

  // Load the DSH Web UI
  const dshUrl = `http://${CONFIG.DSH_HOST}:${dshPort}`
  mainWindow.loadURL(dshUrl)

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    console.log(`[DSH Desktop] Window loaded: ${dshUrl}`)
  })

  // Handle window closed
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      mainWindow.hide()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // Open external links in default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  return mainWindow
}

/**
 * Get the icon path.
 */
function getIconPath() {
  const iconName = process.platform === 'win32' ? 'icon.ico' : 'icon.png'
  return path.join(__dirname, '..', '..', 'assets', iconName)
}

// ─── System Tray ─────────────────────────────────────────────────────────────

/**
 * Create the system tray.
 */
function createTray() {
  const icon = nativeImage.createFromPath(getIconPath())
  tray = new Tray(icon)

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '打开 DeepSeek Harness',
      click: () => {
        if (mainWindow) {
          mainWindow.show()
          mainWindow.focus()
        }
      },
    },
    { type: 'separator' },
    {
      label: 'DSH 状态',
      submenu: [
        {
          label: `端口: ${dshPort}`,
          enabled: false,
        },
        {
          label: dshProcess ? '运行中' : '已停止',
          enabled: false,
        },
      ],
    },
    { type: 'separator' },
    {
      label: '重启 DSH',
      click: async () => {
        stopDSHBackend()
        await startDSHBackend()
        if (mainWindow) {
          mainWindow.reload()
        }
      },
    },
    {
      label: '打开 DSH 目录',
      click: () => {
        shell.openPath(getDSHPath())
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true
        app.quit()
      },
    },
  ])

  tray.setToolTip('DeepSeek Harness Desktop')
  tray.setContextMenu(contextMenu)

  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show()
      mainWindow.focus()
    }
  })
}

// ─── IPC Handlers ────────────────────────────────────────────────────────────

function setupIPC() {
  // Get DSH status
  ipcMain.handle('dsh:status', () => ({
    running: !!dshProcess,
    port: dshPort,
    url: `http://${CONFIG.DSH_HOST}:${dshPort}`,
  }))

  // Restart DSH
  ipcMain.handle('dsh:restart', async () => {
    stopDSHBackend()
    await startDSHBackend()
    return { success: true, port: dshPort }
  })

  // Get settings
  ipcMain.handle('settings:get', (event, key) => {
    // TODO: Implement settings storage
    return null
  })

  // Save settings
  ipcMain.handle('settings:set', (event, key, value) => {
    // TODO: Implement settings storage
    return true
  })

  // Open external URL
  ipcMain.handle('open:external', (event, url) => {
    shell.openExternal(url)
  })
}

// ─── App Lifecycle ───────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  console.log('[DSH Desktop] App ready')

  // Setup IPC
  setupIPC()

  // Start DSH backend
  try {
    await startDSHBackend()
  } catch (err) {
    console.error('[DSH Desktop] Failed to start DSH:', err)
    // Continue anyway - user can retry
  }

  // Create window
  createMainWindow()

  // Create tray
  createTray()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Don't quit - keep running in tray
  }
})

app.on('before-quit', () => {
  isQuitting = true
  stopDSHBackend()
})

app.on('activate', () => {
  if (mainWindow === null) {
    createMainWindow()
  } else {
    mainWindow.show()
  }
})
