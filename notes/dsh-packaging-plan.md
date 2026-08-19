# DSH Desktop 打包方案（命令启动 → 打包分发）

> 基于 dataelement/dsh-desktop 的打包实践，这是我们从"命令启动"升级到"可分发安装包"的完整路径。

---

## 一、当前状态 vs 目标状态

| 维度 | 当前（命令启动） | 目标（打包分发） |
|------|-----------------|-----------------|
| 启动方式 | junction + start.cmd + 命令 | 双击 exe / 安装包 |
| 依赖 | 需要系统有 Node/pnpm | 内置 node + pnpm |
| dsh 来源 | 本地源码（pnpm dsh web） | npm 依赖 @deepseek-ai/dsh |
| 数据目录 | 源码目录（升级丢失） | userData（独立持久） |
| 更新 | 无 | electron-updater 自动更新 |

---

## 二、打包核心方案

### 2.1 dsh 作为 npm 依赖（而非源码）

```json
"dependencies": {
  "@deepseek-ai/dsh": "0.1.0-rc.7",
  "@deepseek-ai/dsh-bash-local": "0.1.0-rc.7",
  "@deepseek-ai/dsh-fs": "0.1.0-rc.7",
  "@deepseek-ai/dsh-sandbox": "0.1.0-rc.7",
  "@deepseek-ai/dsh-shell": "0.1.0-rc.7",
  "@deepseek-ai/dsh-subprocess": "0.1.0-rc.7",
  "@deepseek-ai/dsh-workflow": "0.1.0-rc.7",
  // ... 约 20 个 @deepseek-ai/dsh-* 子包
}
```

**关键**：把 dsh 的 npm 发布包作为依赖，而不是 clone 源码。这样：
- 不需要用户有 pnpm/Node
- 版本锁定，升级可控
- 数据目录（DSH_HOME）可以独立（不会有 symlink EPERM 问题）

### 2.2 内置 Node + pnpm 运行时

```json
"dependencies": {
  "node": "24.9.0",      // node-bin npm 包，内置 node.exe
  "pnpm": "10.34.5"      // pnpm npm 包，内置 pnpm
}
```

这两个 npm 包会下载对应的二进制，打包进应用。

### 2.3 electron-builder 配置

```json
"build": {
  "appId": "io.dsh.desktop",
  "productName": "DSH Desktop",
  "asar": false,              // 关键：直接访问内置 node 二进制
  "npmRebuild": false,
  "compression": "maximum",
  "electronLanguages": ["en-US", "zh-CN"],
  "files": ["..."],
  "win": { "target": "nsis", "arch": ["x64"] }
}
```

### 2.4 构建工具链

```
electron-vite（构建）→ electron-builder（打包）→ electron-updater（更新）
patch-package（打补丁）
```

---

## 三、进程启动（打包后）

打包后不再用 `pnpm dsh web`，而是直接用内置 node 启动：

```javascript
// buildNodeArguments（dataelement 模式）
const args = [
  '--expose-internals',        // Cordis HMR 需要
  nodeEntryPath,               // 内置的诊断入口
  dshEntryPath,                // @deepseek-ai/dsh 的入口
  'web',
  '--host', '127.0.0.1',
  '--port', String(port)
]
spawn(nodeExecutablePath, args, { env, windowsHide: true })
```

环境变量 `DSH_HOME` 指向 `app.getPath('userData')`，实现数据独立持久。

---

## 四、为什么现在还没打包（我们的约束）

| 约束 | 说明 |
|------|------|
| dsh 源码在本地 | 我们 clone 了源码，而不是用 npm 包 |
| Windows symlink EPERM | 从源码运行 + DSH_HOME 会触发 symlink 权限错误 |
| 中文路径 | junction workaround 已解决，但打包后需规范路径 |

**结论**：打包前需要先把 dsh 从"源码运行"切换到"npm 依赖运行"，这一步是升级的关键转折点。

---

## 五、落地步骤（P0-1 拆解）

1. **切换 dsh 依赖**：`pnpm add @deepseek-ai/dsh@0.1.0-rc.7`（在 dsh-desktop 项目里）
2. **内置运行时**：`pnpm add node@24 pnpm@10`
3. **改启动逻辑**：用 buildNodeArguments 直接 node 启动（不用 pnpm dsh web）
4. **配置 DSH_HOME**：指向 userData（此时不会有 symlink EPERM）
5. **electron-builder 打包**：asar:false + nsis target
6. **electron-updater 接入**：GitHub release 自动更新

---

## 六、关键风险

1. **dsh 版本锁定**：rc.7 是预览版，API 可能变，需跟踪上游
2. **代码签名**：Windows 需要 Authenticode 签名，否则 SmartScreen 警告
3. **体积**：内置 node + pnpm + dsh 后安装包约 150-200MB（Electron）
