/**
 * DSH Desktop - 主进程
 *
 * Electron 主进程，负责：
 * 1. 启动 DSH 后端 (pnpm dsh web)
 * 2. 创建主窗口加载 Web UI
 * 3. 管理系统托盘
 * 4. 处理 IPC 通信
 */

const { app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage } = require('electron')
const { spawn, execSync } = require('child_process')
const path = require('path')
const net = require('net')
const fs = require('fs')

// ─── 配置 ─────────────────────────────────────────────────────────────────────

const CONFIG = {
  DSH_PORT: 3080,
  DSH_HOST: '127.0.0.1',
  DSH_STARTUP_TIMEOUT: 30000,
  WINDOW_WIDTH: 1200,
  WINDOW_HEIGHT: 800,
  WINDOW_MIN_WIDTH: 800,
  WINDOW_MIN_HEIGHT: 600,
}

// ─── 状态 ─────────────────────────────────────────────────────────────────────

let mainWindow = null
let tray = null
let dshProcess = null
let dshPort = CONFIG.DSH_PORT
let isQuitting = false

// ─── 端口管理 ─────────────────────────────────────────────────────────────────

function findAvailablePort(startPort) {
  return new Promise((resolve) => {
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

function killPortProcess(port) {
  return new Promise((resolve) => {
    try {
      const result = execSync(`netstat -ano | findstr :${port} | findstr LISTENING`, { encoding: 'utf-8' })
      const lines = result.trim().split('\n')
      for (const line of lines) {
        const parts = line.trim().split(/\s+/)
        const pid = parts[parts.length - 1]
        if (pid && pid !== '0') {
          console.log(`[DSH 桌面版] 终止端口 ${port} 上的进程 ${pid}`)
          try { execSync(`taskkill /F /PID ${pid}`, { encoding: 'utf-8' }) } catch (e) {}
        }
      }
    } catch (e) {}
    setTimeout(resolve, 1000)
  })
}

// ─── DSH 后端管理 ─────────────────────────────────────────────────────────────

function getDSHPath() {
  // 优先绝对路径，兼容 junction / 短路径下相对路径解析错误
  const possiblePaths = [
    'D:\\Hermes工作区\\CNdali\\projects\\deepseek-harness',
    path.resolve(__dirname, '..', '..', '..', 'deepseek-harness'),
    path.resolve(__dirname, '..', '..', 'deepseek-harness'),
    path.resolve(__dirname, '..', 'deepseek-harness'),
    path.join(process.resourcesPath, 'dsh'),
    process.env.DSH_PATH,
  ].filter(Boolean)
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p
  }
  return process.cwd()
}

// 解析 node.exe 与 pnpm.mjs 的绝对路径，避免依赖 PATH
function resolvePnpm() {
  const candidates = [
    'C:\\Users\\13944\\AppData\\Local\\hermes\\node',
    path.join(process.env.USERPROFILE || 'C:\\Users', 'AppData', 'Local', 'hermes', 'node'),
    'C:\\Program Files\\nodejs',
  ]
  for (const dir of candidates) {
    const nodeExe = path.join(dir, 'node.exe')
    const pnpmMjs = path.join(dir, 'node_modules', 'pnpm', 'bin', 'pnpm.mjs')
    if (fs.existsSync(nodeExe) && fs.existsSync(pnpmMjs)) {
      return { nodeExe, pnpmMjs }
    }
  }
  return null
}

function checkDSHHealth() {
  return new Promise((resolve) => {
    const req = require('http')
    req.get(`http://${CONFIG.DSH_HOST}:${dshPort}`, (res) => {
      resolve(res.statusCode === 200)
    }).on('error', () => resolve(false))
  })
}

function waitForDSHReady() {
  return new Promise((resolve, reject) => {
    const startTime = Date.now()
    const check = setInterval(async () => {
      if (await checkDSHHealth()) {
        clearInterval(check)
        console.log('[DSH 桌面版] 后端服务已就绪')
        resolve()
      }
      if (Date.now() - startTime > CONFIG.DSH_STARTUP_TIMEOUT) {
        clearInterval(check)
        reject(new Error('DSH 后端启动超时'))
      }
    }, 1000)
  })
}

async function startDSHBackend() {
  console.log('[DSH 桌面版] 正在启动后端服务...')
  await killPortProcess(CONFIG.DSH_PORT)
  dshPort = await findAvailablePort(CONFIG.DSH_PORT)
  console.log(`[DSH 桌面版] 使用端口: ${dshPort}`)

  const dshPath = getDSHPath()
  console.log(`[DSH 桌面版] DSH 路径: ${dshPath}`)

  const env = { ...process.env, DSH_PORT: String(dshPort), DSH_HOST: CONFIG.DSH_HOST }

  const pnpm = resolvePnpm()
  if (pnpm) {
    // 直接用 node.exe + pnpm.mjs，绕开 PATH 依赖
    console.log(`[DSH 桌面版] 使用 node: ${pnpm.nodeExe}`)
    dshProcess = spawn(pnpm.nodeExe, [pnpm.pnpmMjs, 'dsh', 'web', '--port', String(dshPort)], {
      cwd: dshPath, env, stdio: ['ignore', 'pipe', 'pipe'], shell: false,
    })
  } else {
    // 回退：依赖 PATH 中的 pnpm
    dshProcess = spawn('pnpm', ['dsh', 'web', '--port', String(dshPort)], {
      cwd: dshPath, env, stdio: ['ignore', 'pipe', 'pipe'], shell: true,
    })
  }

  dshProcess.stdout.on('data', (data) => {
    const msg = data.toString()
    console.log(`[DSH] ${msg}`)
    if (mainWindow) mainWindow.webContents.send('dsh:log', msg)
  })

  dshProcess.stderr.on('data', (data) => {
    const msg = data.toString()
    console.error(`[DSH] ${msg}`)
    if (mainWindow) mainWindow.webContents.send('dsh:log', msg)
  })

  dshProcess.on('error', (err) => {
    console.error('[DSH 桌面版] 启动失败:', err)
    if (mainWindow) mainWindow.webContents.send('dsh:error', err.message)
  })

  dshProcess.on('exit', (code) => {
    console.log(`[DSH 桌面版] 后端进程已退出，代码: ${code}`)
    dshProcess = null
    if (mainWindow) mainWindow.webContents.send('dsh:exit', code)
  })

  return waitForDSHReady()
}

function stopDSHBackend() {
  if (dshProcess) {
    console.log('[DSH 桌面版] 正在停止后端服务...')
    dshProcess.kill('SIGTERM')
    dshProcess = null
  }
}

// ─── 窗口管理 ─────────────────────────────────────────────────────────────────

function getIconPath() {
  const iconName = process.platform === 'win32' ? 'icon.ico' : 'icon.png'
  return path.join(__dirname, '..', '..', 'assets', iconName)
}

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
    show: false,
    backgroundColor: '#0a0a0a',
  })

  const dshUrl = `http://${CONFIG.DSH_HOST}:${dshPort}`
  mainWindow.loadURL(dshUrl)

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    console.log(`[DSH 桌面版] 窗口已加载: ${dshUrl}`)
  })

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      mainWindow.hide()
    }
  })

  mainWindow.on('closed', () => { mainWindow = null })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  return mainWindow
}

// ─── 系统托盘 ─────────────────────────────────────────────────────────────────

function createTray() {
  const icon = nativeImage.createFromPath(getIconPath())
  tray = new Tray(icon)

  const contextMenu = Menu.buildFromTemplate([
    { label: '显示主窗口', click: () => { mainWindow?.show(); mainWindow?.focus() } },
    { type: 'separator' },
    { label: '服务状态', submenu: [
      { label: `端口: ${dshPort}`, enabled: false },
      { label: dshProcess ? '● 运行中' : '○ 已停止', enabled: false },
    ]},
    { type: 'separator' },
    { label: '重启服务', click: async () => {
      stopDSHBackend()
      await startDSHBackend()
      mainWindow?.reload()
    }},
    { label: '打开安装目录', click: () => shell.openPath(getDSHPath()) },
    { type: 'separator' },
    { label: '退出', click: () => { isQuitting = true; app.quit() } },
  ])

  tray.setToolTip('DeepSeek Harness 桌面版')
  tray.setContextMenu(contextMenu)
  tray.on('double-click', () => { mainWindow?.show(); mainWindow?.focus() })
}

// ─── 应用菜单（全中文） ──────────────────────────────────────────────────────

function createAppMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        { label: '设置', accelerator: 'CmdOrCtrl+,', click: () => {} },
        { type: 'separator' },
        { label: '退出', accelerator: 'CmdOrCtrl+Q', click: () => { isQuitting = true; app.quit() } },
      ]
    },
    {
      label: '编辑',
      submenu: [
        { label: '撤销', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
        { label: '重做', accelerator: 'CmdOrCtrl+Shift+Z', role: 'redo' },
        { type: 'separator' },
        { label: '剪切', accelerator: 'CmdOrCtrl+X', role: 'cut' },
        { label: '复制', accelerator: 'CmdOrCtrl+C', role: 'copy' },
        { label: '粘贴', accelerator: 'CmdOrCtrl+V', role: 'paste' },
        { label: '全选', accelerator: 'CmdOrCtrl+A', role: 'selectAll' },
      ]
    },
    {
      label: '视图',
      submenu: [
        { label: '重新加载', accelerator: 'CmdOrCtrl+R', role: 'reload' },
        { label: '强制重新加载', accelerator: 'CmdOrCtrl+Shift+R', role: 'forceReload' },
        { label: '开发者工具', accelerator: 'F12', role: 'toggleDevTools' },
        { type: 'separator' },
        { label: '实际大小', accelerator: 'CmdOrCtrl+0', role: 'resetZoom' },
        { label: '放大', accelerator: 'CmdOrCtrl+=', role: 'zoomIn' },
        { label: '缩小', accelerator: 'CmdOrCtrl+-', role: 'zoomOut' },
        { type: 'separator' },
        { label: '全屏', accelerator: 'F11', role: 'togglefullscreen' },
      ]
    },
    {
      label: '窗口',
      submenu: [
        { label: '最小化', accelerator: 'CmdOrCtrl+M', role: 'minimize' },
        { label: '关闭', accelerator: 'CmdOrCtrl+W', role: 'close' },
      ]
    },
    {
      label: '帮助',
      submenu: [
        { label: '关于 DeepSeek Harness', click: () => {
          const { dialog } = require('electron')
          dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: '关于 DeepSeek Harness 桌面版',
            message: 'DeepSeek Harness 桌面版',
            detail: `版本: 1.0.0\n\nAI 智能体桌面客户端\n基于 DeepSeek Harness 开源框架\n\n© 2026 DeepSeek AI`,
          })
        }},
        { label: '官方网站', click: () => shell.openExternal('https://deepseek.com') },
        { label: 'GitHub 仓库', click: () => shell.openExternal('https://github.com/deepseek-ai/deepseek-harness') },
      ]
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

// ─── IPC 通信 ─────────────────────────────────────────────────────────────────

function setupIPC() {
  ipcMain.handle('dsh:status', () => ({
    running: !!dshProcess,
    port: dshPort,
    url: `http://${CONFIG.DSH_HOST}:${dshPort}`,
  }))

  ipcMain.handle('dsh:restart', async () => {
    stopDSHBackend()
    await startDSHBackend()
    return { success: true, port: dshPort }
  })

  ipcMain.handle('settings:get', (event, key) => null)
  ipcMain.handle('settings:set', (event, key, value) => true)
  ipcMain.handle('open:external', (event, url) => shell.openExternal(url))
}

// ─── 应用生命周期 ─────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  console.log('[DSH 桌面版] 应用已就绪')
  setupIPC()
  createAppMenu()

  try { await startDSHBackend() } catch (err) {
    console.error('[DSH 桌面版] 后端启动失败:', err)
  }

  createMainWindow()
  createTray()
})

app.on('window-all-closed', () => {})
app.on('before-quit', () => { isQuitting = true; stopDSHBackend() })
app.on('activate', () => { mainWindow ? mainWindow.show() : createMainWindow() })
