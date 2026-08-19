# DSH 开源项目学习报告

> 学习时间：2026-08-20 01:00–07:30
> 学习对象：DeepSeek Harness 官方源码 + 头部桌面客户端开源项目
> 目的：为后续持续升级 DSH 客户端与插件生态建立知识基础

---

## 一、学习概览

本轮系统研究了 4 类开源代码：

| 类别 | 项目 | 规模 | 核心价值 |
|------|------|------|----------|
| 官方源码 | deepseek-ai/deepseek-harness | 90+ 包 | 架构、preset、沙箱、seam 机制 |
| Electron 桌面 | dataelement/dsh-desktop | 1069★ | 进程管理、安全、更新、打包 |
| Tauri 桌面 | hairyf/deepseek-harness-desktop | 595★ | 内核自愈、PID 保护、service 分层 |
| 插件生态 | dsh-market / awesome-dsh-plugin | 6000+ | 插件分发、市场机制 |

---

## 二、学到的核心技能清单

### 2.1 DSH 架构技能（深度定制基础）

**① Cordis 插件框架**
- 一切都是插件：模型适配器、工具注册、会话日志、agent loop 都是可替换的插件
- 无特权内核：通过挂载插件扩展，注册是 effect，插件卸载时自动回卷
- `ctx` 是核心对象：services（`ctx.provide`）、events（`ctx.on`/`ctx.emit`）、lifecycle

**② Profiles 与 Bundles 分层组合**
```
profile = 命名的组合（存在 Harness home）
bundle = Cordis config rows 的分发格式
层级顺序：bundle 列表 → profile cordis.patch.yml → home-level → --patch overlay
```
- `dsh --profile web --dump-config` 查看实际 boot 的插件树
- patch 按 id 定位 row，替换整个 config（无 deep-merge）

**③ Agent Preset（per-session 组合）**
- 每个 preset 是一个目录：`agent.cordis.yml`（组合）+ `preset.yml`（元数据）
- host plane（跨 session 共享）vs agent plane（单 session 独占）
- `isolate: true` realm：服务每个 session 一个私有实例，避免跨 session 冲突
- 用户自定义 preset 放在 `${DSH_HOME}/.agent-presets/<id>/`
- 官方 4 个预设：standard / code(PTC) / cordis(创造) / minimal(极简)

**④ Capability Seam 三角色**
- Service Definition（声明接口）/ Service Provider（实现）/ Consumer（使用）
- 换 provider 就换整个产品行为（如本地沙箱 → E2B 云端沙箱）

**⑤ Windows 沙箱**
- `dsh-sandbox-local` → `dsh-sandbox-windows-acl`（ACL restricted-token runner）
- `workspace-write` 权限：只允许写 workspace + 会话私有 temp 目录

**⑥ Events 扩展点**
- Session events（持久事实）/ Agent events（观察拦截）/ Capability events（策略挂载）
- `agent/pre-step`、`agent/request`、`llm/stream`、`tools/*` 是 waterfall（需调 `next()`）

### 2.2 Electron 桌面客户端技能

**① 进程管理（harness-runtime 模式）**
- 启动参数用 `--host 127.0.0.1 --port <port>`（不是环境变量，更可靠）
- 环境变量 `DSH_HOME`（数据目录）、`NO_COLOR=1`
- `windowsHide: true` 隐藏子进程窗口
- 剥离 `ELECTRON_RUN_AS_NODE` 避免干扰
- 就绪稳定性窗口（500ms），避免假就绪
- 用 `--expose-internals` + 直接 node 启动，绕开 pnpm 依赖

**② 安全策略**
- 只允许 `http://127.0.0.1` / `localhost`（isHarnessUrl 白名单）
- `contextIsolation: true` + sandbox + 导航限制
- 只授予 `clipboard-sanitized-write` 权限

**③ 自动更新（electron-updater）**
- 启动延迟 + 随机抖动（避免同时打服务器）
- 定期检查 + powerMonitor 监听休眠恢复
- 状态机（reduceUpdateStatus）
- 只在安装版支持（dev 版不支持）

**④ 打包（electron-builder）**
- `asar: false`（要直接访问内置 node 二进制）
- 内置 node（npm 包 `node` 24.x）+ pnpm（npm 包 `pnpm`）
- `@deepseek-ai/dsh` 作为 npm 依赖（不是源码）
- `electron-vite` 构建、`patch-package` 打补丁
- `electronLanguages` 多语言

**⑤ 数据目录**
- profile / plugins / sessions 存到应用安装目录之外（userData），升级不丢数据

### 2.3 Tauri 桌面客户端技能

**① 内核自愈**
- 区分「桌面端更新」和「dsh 内核更新」两个独立模块
- 首次启动自动下载 Node 运行时 + Harness 内核
- 自动同步上游最新 dsh 版本，上游修复无需重装软件

**② PID 复用保护（生产级安全设计）**
- `OWNED_PROCESS_HANDLE` 持有 Windows 进程句柄
- 关闭前用 `WaitForSingleObject` 确认 PID 仍指向原进程
- **绝不误杀复用 PID 的进程**（这是关键安全设计）

**③ 端口管理**
- `find_available_port`：从起始端口向上找空闲端口
- **绝不结束未知的端口占用进程**（对比 taskkill 杀掉占用端口的做法）

**④ 更新查询绕限流**
- 用 GitHub HTML/atom 页面（releases.atom）而非 api.github.com
- 绕开未认证 API 60 次/小时/IP 限流

**⑤ service 层模块化**
- cli（命令 shim）/ download（下载解压）/ plugin（插件管理）/ scheduler / update / workflow（生命周期）

**⑥ 命令行 shim**
- 安装后自动注册 `dsh` 命令，新开终端即用

### 2.4 插件生态技能

- 社区插件市场（dsh-market）：浏览、搜索、一键安装、启用禁用、切换主题
- 预设插件机制（preset-plugins.json）：首次启动引导可选装推荐插件
- 插件分发：npm 包 `dsh-plugin` 话题 + GitHub 仓库安装

---

## 三、对我们后续工作的帮助（升级路线图）

### 优先级 P0（立即改进，我们当前最痛的点）

**1. 真正打包成安装包（告别"命令启动"）**
- 当前：靠 junction + start.cmd + 命令启动，脆弱
- 改进：用 electron-builder 打包，内置 node + pnpm + dsh 依赖
- 参考 dataelement：`asar: false` + `node`/`pnpm` 作为 npm 依赖
- 收益：用户双击 exe 即用，无需 Node.js/pnpm/命令行

**2. 端口管理安全化**
- 当前：`killPortProcess` 直接 taskkill 占用端口的进程（危险）
- 改进：改用 `find_available_port` 找空闲端口，绝不误杀
- 收益：不会误杀用户的其他程序

**3. 数据目录独立化**
- 当前：数据写在应用目录，升级会丢
- 改进：用 `DSH_HOME` 指向 userData，profile/plugins/sessions 独立存储
- 收益：升级不丢用户数据

### 优先级 P1（短期，1-2 周）

**4. 内核自愈（自动更新 dsh 版本）**
- 参考 hairyf：分离桌面端更新 + 内核更新
- 桌面端：electron-updater（GitHub release）
- 内核：自动检测并同步 `@deepseek-ai/dsh` 最新版本
- 收益：dsh 上游修复自动跟上，不用重装

**5. 进程生命周期完善**
- 加入 PID 复用保护（OWNED_PROCESS_HANDLE + WaitForSingleObject）
- 加入启动守卫（并发 launch 只允许一个）
- 加入就绪稳定性窗口

**6. 安全策略补强**
- 只允许 127.0.0.1 URL
- contextIsolation + sandbox + 导航限制
- 剥离 ELECTRON_RUN_AS_NODE

### 优先级 P2（中期，1 个月）

**7. 预设插件机制**
- 参考 hairyf 的 preset-plugins.json
- 把我们写的 5 个插件（greet/logger/cache/memory/perf）作为预设
- 首次启动引导可选装

**8. 板材行业专属 Agent Preset**
- 利用 DSH 的 agent-preset 机制
- 定制 persona（板材行业 15 年技术负责人）+ 专属工具
- 不用改源码，纯配置文件

**9. Tauri 迁移评估**
- 评估是否从 Electron 迁到 Tauri 2（安装包 5MB vs 200MB）
- 权衡：Tauri 更轻，但 Rust 开发成本高，生态不如 Electron 成熟

### 优先级 P3（长期）

**10. 插件市场接入**
- 接入 dsh-market 社区插件市场
- 让我们写的插件可被社区发现和安装

**11. 移动端控制**
- 参考 dataelement 的 mobile/ 模块
- 手机远程访问桌面 agent

---

## 四、关键代码模式（可直接复用）

### 4.1 安全端口管理（替代 taskkill）

```javascript
// 找空闲端口，绝不杀占用进程
function findAvailablePort(start) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.listen(start, '127.0.0.1', () => {
      const port = server.address().port
      server.close(() => resolve(port))
    })
    server.on('error', () => resolve(findAvailablePort(start + 1)))
  })
}
```

### 4.2 就绪稳定性窗口

```javascript
// 避免假就绪：连续稳定 N ms 才算 ready
function updateReadyStability(readySince, healthy, now, windowMs = 500) {
  if (!healthy) return { readySince: undefined, ready: false }
  const stableSince = readySince ?? now
  return { readySince: stableSince, ready: now - stableSince >= windowMs }
}
```

### 4.3 DSH_HOME 数据目录

```javascript
const env = {
  ...process.env,
  DSH_HOME: userDataPath,   // 数据独立于安装目录
  NO_COLOR: '1',
}
```

### 4.4 启动参数（不用环境变量传端口）

```javascript
// 用 --host/--port 参数，比环境变量更可靠
const args = ['web', '--host', '127.0.0.1', '--port', String(port)]
```

---

## 五、关键资源索引

| 资源 | 链接 | 用途 |
|------|------|------|
| DSH 架构文档 | projects/deepseek-harness/docs/architecture.md | 架构总纲 |
| Cordis Primer | docs/cordis-primer.md | 插件框架入门 |
| agent-presets 示例 | apps/cli/config/agent-presets/ | preset 写法参考 |
| dataelement/dsh-desktop | github.com/dataelement/dsh-desktop | Electron 最佳实践 |
| hairyf/deepseek-harness-desktop | github.com/hairyf/deepseek-harness-desktop | Tauri + 内核自愈 |
| dsh-market | github.com/dsh-market/dsh-market | 插件市场 |

---

## 六、结论

本轮学习建立了 **DSH 深度定制的完整知识体系**，从底层 Cordis 框架到生产级桌面客户端最佳实践。最直接的三项改进是：**真正打包成安装包、安全化端口管理、独立化数据目录**——这三项能立即让我们的客户端从"命令启动的脆弱原型"升级为"可分发、安全、数据持久的生产级应用"。

---

## 七、第二轮学习补充（01:00-07:30 深度应用）

### 7.1 新增技能

**① Agent Preset 定制（已落地示例）**
- 完整理解 host plane vs agent plane、isolate realm、persona 模板变量
- 已写 `presets/banquan-sales/` 板材销售总监 preset 示例
- 平台条件禁用：`disabled: !!js process.platform === 'win32'`

**② 打包方案（已写文档）**
- dsh 作为 npm 依赖（`@deepseek-ai/dsh` + 20 个子包）
- 内置 node 24 + pnpm 10（npm 包 node-bin）
- electron-vite + electron-builder（asar:false）+ electron-updater
- 关键约束：从源码运行 + DSH_HOME 会触发 Windows symlink EPERM，需先切 npm 依赖

**③ 插件开发规范（已写文档，修正之前 5 个插件的不足）**
- `main` 指向 lib/ 编译产物（非 src）
- `cordis.patch.yml` 用 `- insert: [{id, name}]` 格式
- `Config` schema（schemastery z.object + .default()）
- `apply(ctx, config)` 双参数
- 服务插件必须放 isolate realm

**④ 插件市场机制（dsh-market）**
- 安装：`dsh plugin add dshmarket`
- 目录来自 awesome-dsh-plugin 注册表（1250+ 插件）
- 热禁用：写 cordis.patch.yml 的 disabled 字段，HMR ~1s 重组
- 提交插件：PR 到 awesome-dsh-plugin 注册表即可被收录

### 7.2 已落地的代码改进（P0）

| 改进 | 状态 | 验证 |
|------|------|------|
| 安全端口管理（findAvailablePort 替代 taskkill） | ✅ | 3080 占用时自动切 3081 |
| 就绪稳定性窗口 500ms | ✅ | 避免假就绪 |
| --host 127.0.0.1 显式参数 | ✅ | 更可靠 |
| windowsHide + NO_COLOR | ✅ | 隐藏子进程窗口 |

### 7.3 待落地（后续任务）

1. dsh 切 npm 依赖（从源码运行 → npm 包）
2. electron-builder 打包成安装包
3. 5 个插件按规范重写（Config schema + cordis.patch.yml + lib 编译）
4. 板材 preset 挂载到 DSH 验证
5. electron-updater 自动更新接入
