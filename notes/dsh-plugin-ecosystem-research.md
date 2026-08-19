# DeepSeek Harness 插件生态调研报告

> 调研日期：2026-08-19 | 版本：v0.1 开发者预览版

## 一、生态规模概览

| 指标 | 数据 |
|------|------|
| GitHub dsh-plugin 话题仓库 | 6,685+ |
| npm 可安装插件包 | 1,179 |
| dsh-external/hub 收录 | 1,777（含信任分级） |
| 官方内置插件 | 100+（@deepseek-ai/dsh-* scope） |
| 社区目录站 | 6 个以上 |
| 开源时间 | 2026-08-13，6 天内爆发 |

---

## 二、架构核心：Cordis 插件框架

### 2.1 核心概念

```
Agent = Model + Harness
Harness = Cordis(Kernel) + Plugins[]
```

- **Context (ctx)**：核心对象，所有服务、事件、生命周期 API 的入口
- **Service**：通过 `ctx.provide()` 暴露能力，通过 `inject` 声明依赖
- **Event**：通过 `ctx.on()` 监听，`ctx.emit()` 触发
- **Plugin**：导出 `name`、`inject`、`apply(ctx)` 的模块
- **Fiber**：执行上下文，控制异步流程

### 2.2 插件生命周期

```
REGISTERED → ACTIVE → DISPOSED
                ↑         │
                └─────────┘ （依赖恢复时自动重载）
```

- 依赖的服务消失时，插件自动卸载（ACTIVE → DISPOSED）
- 服务恢复时，插件自动重新加载
- 卸载时 disposer 按注册逆序执行，多个异步 disposer 并发执行

### 2.3 插件依赖图

```
dsh-core (产品 API 骨架)
├── dsh-llm (LLM 能力：Service Definition + DeepSeek providers)
├── dsh-shell (bash 能力：Service Definition + local/pwsh providers)
├── dsh-subprocess (子进程能力 + local process-tree provider)
├── dsh-fs (文件系统能力)
├── dsh-tools (工具注册 API)
├── dsh-agent (Agent 能力：工具/技能/规划/子 Agent)
├── dsh-agent-loop (Agent 循环，可替换)
├── dsh-sessions (会话管理)
├── dsh-sandbox (沙箱：Linux Landlock / macOS sandbox-exec / E2B)
├── dsh-skills (技能系统)
├── dsh-goals (目标管理)
├── dsh-plan (任务规划)
├── dsh-web (Web UI)
├── dsh-cli (CLI)
└── dsh-api (远程 BFF + Typert RPC)
```

---

## 三、插件类型分类

### 3.1 Tool 插件（工具）

给模型添加可调用的工具，最常见类型。

```typescript
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'my-tool'
export const inject = ['tools']

export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: 'search_materials',
    description: '搜索建材产品参数',
    parameters: {
      query: { type: 'string', required: true, description: '搜索关键词' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args) {
      // 业务逻辑
      return `搜索结果: ${args.query}`
    },
  }))
}
```

### 3.2 Hook 插件（钩子）

拦截/扩展事件流，不直接被模型调用。

```typescript
import type { Context } from '@deepseek-ai/cordis'

export const name = 'event-hook'
export const inject = []

export function apply(ctx: Context) {
  // 监听工具调用
  ctx.on('tool:call', (event) => {
    console.log(`工具调用: ${event.name}`, event.args)
  })

  // 监听会话消息
  ctx.on('session:message', (event) => {
    console.log(`新消息: ${event.content}`)
  })

  // 监听 agent 循环
  ctx.on('agent:turn', (event) => {
    console.log(`Agent 轮次: ${event.turn}`)
  })
}
```

### 3.3 Service 插件（服务）

提供共享能力，可被其他插件依赖。

```typescript
import type { Context } from '@deepseek-ai/cordis'

export const name = 'my-service'
export const inject = []

export function apply(ctx: Context) {
  // 提供服务
  ctx.provide('myService', {
    fetchData(query: string) {
      // 共享的数据获取能力
      return { results: [] }
    },
  })
}
```

### 3.4 Provider 插件（供应方）

替换底层能力实现，如模型供应商、沙箱后端。

```typescript
// 替换沙箱后端（从本地切换到 E2B 云端）
export const name = 'e2b-sandbox'
export const inject = ['sandbox']

export function apply(ctx: Context) {
  ctx.sandbox.register({
    name: 'e2b',
    async create() {
      // E2B 云端沙箱实现
    },
  })
}
```

### 3.5 Preset 插件（预设）

打包一组插件配置为可复用的 Agent 预设。

```yaml
# cordis.patch.yml
- path: src/index.ts
  name: my-preset
  inject:
    - tools
    - llm
    - sandbox
```

### 3.6 SubAgent 插件（子 Agent）

创建可被主 Agent 调度的子 Agent。

```typescript
export const name = 'code-reviewer'
export const inject = ['subagent']

export function apply(ctx: Context) {
  ctx.subagent.register({
    name: 'code-reviewer',
    description: '代码审查专家',
    systemPrompt: '你是一个代码审查专家...',
    tools: ['read_file', 'search_files'],
  })
}
```

### 3.7 UI 插件

扩展 Web 界面组件。

```typescript
export const name = 'my-ui-panel'
export const inject = ['ui']

export function apply(ctx: Context) {
  ctx.ui.registerPanel({
    name: 'my-panel',
    component: MyComponent,
    position: 'sidebar',
  })
}
```

---

## 四、热门社区插件精选

### 4.1 记忆与知识管理

| 插件 | 功能 | 星标 |
|------|------|------|
| `dsh-memory-plugin` (火山引擎) | 自进化上下文数据库，统一 Agent 记忆/RAG/技能 | 29,045 |
| `coding-agents` (vectorize-io) | Hindsight 长期项目记忆，自动召回+深度反思 | 20,033 |
| `graph-memory` | 图谱记忆，关系召回+PageRank+向量搜索 | - |
| `dsh-biomemory` | 仿生记忆，透明 Markdown，审批写入 | - |
| `aifp-mcp` | AI Agent 共享记忆层，感知图谱扩散 | - |
| `nowledge-mem` | 持久记忆层，启动上下文+提示时召回 | - |

### 4.2 浏览器与视觉

| 插件 | 功能 |
|------|------|
| `dsh-browser` | 内嵌浏览器，网页抓取/交互/截图 |
| `dsh-vision-toolkit` | 视觉工具集，图片理解/OCR |
| `dsh-cloudflare-browser-run` | Cloudflare 浏览器自动化 |

### 4.3 工作流与编排

| 插件 | 功能 |
|------|------|
| `dsh_workflow` | 工作流编排，多步骤自动化 |
| `dsh-claude-marketplace` | 加载 .claude skills 和 commands |
| `dsh-plugin-session-import` | 导入 Claude Code/Codex 历史会话 |
| `ModLens` | 模型切换/路由，多模型协作 |
| `Agent OS` | 自进化 Agent，面试门控评估+预算进化循环 |

### 4.4 UI 与体验

| 插件 | 功能 |
|------|------|
| `dsh-sidebar` | VSCode 风格右侧边栏 |
| `dsh-task-board` | 任务看板 |
| `dsh-git-graph` | Git 图形化 |
| `dsh-pet` | 会话宠物（像素鲸鱼等） |
| `dsh-skin-center` | 皮肤中心 |
| `dsh-token-stats` | 实时 Token 用量统计 |
| `context-donut` | 上下文 Token 甜甜圈图表 |
| `dsh-command-palette` | 键盘优先命令面板 |
| `dsh-mini-game` | 生成等待时的小游戏 |

### 4.5 开发工具

| 插件 | 功能 |
|------|------|
| `noatmark-dsh-plugin` | 文本卫生工具 |
| `dsh-fail-logger` | 失败日志记录 |
| `dsh-latex-tools` | LaTeX 处理 |
| `gray-code` | 工作流/记忆/检查点/分支 |
| `deepseek-protocol-doctor` | 离线协议诊断 |

### 4.6 跨平台与桌面

| 插件 | 功能 |
|------|------|
| `deepseek-harness-desktop` | Windows 桌面壳（Electron） |
| `Living-Dream-DSH` | 完整桌面配置框架：8+ MCP 服务器 |
| `dsh-mobile-ui` | 远程手机 UI |
| `dsh-legion` | 可配置多模型子 Agent 预设 |

### 4.7 MCP 集成

| 插件 | 功能 |
|------|------|
| MCP Manager | 管理 MCP 服务器连接 |
| ChatGPT Bridge | 让 ChatGPT Web 创建/监督 DSH Agent |
| 多运行时适配 | 支持 13 种运行时（Claude Code/Codex/Gemini CLI 等） |

---

## 五、开发最佳实践（来自 dsh-handbook）

### 5.1 三条开发纪律

1. **先找扩展点** —— 看现有插件怎么挂载，不要硬编码
2. **逻辑抽纯函数** —— 决策逻辑抽成纯函数（单测毫秒级），实机只验证"注入是否发生"
3. **实机验证不能省** —— 单测通过不代表集成通过

### 5.2 提速插件实战模式

```typescript
// 纯函数决策 + agent/request waterfall 注入
export function apply(ctx: Context) {
  ctx.on('agent:request', (event) => {
    // 纯函数：根据调用历史决定 reasoningEffort
    const effort = decideEffort(event.calls)
    event.request.reasoningEffort = effort
  })
}

// 纯函数：可单元测试
function decideEffort(calls: CallInfo[]) {
  if (calls.some(c => c.name === 'write')) return 'low'
  return 'high'
}
```

### 5.3 插件质量门

- `dsh.plugin-verify` —— 自动检查：package.json 声明、入口文件、依赖声明
- 发布前必须通过 `dsh plugin verify`
- 使用 `dsh-plugin` npm 话题标签发布

### 5.4 性能优化

- 禁用不需要的工具（每个工具是独立插件，配置里禁用即可）
- PTC 模式：TypeScript 批量编排工具调用，减少对话轮次
- Minimal 模式：只保留 bash + 文件编辑器，最小 token 消耗
- 两阶段预设：首次请求只给 bash+read，首次工具调用后才加载完整工具集

---

## 六、安装命令速查

```bash
# npm 包安装
dsh plugin add @deepseek-ai/dsh-xxx
dsh plugin add @volcengine/dsh-memory-plugin

# GitHub 仓库安装
dsh plugin add github:owner/repo

# 本地路径安装
dsh plugin add /path/to/local-plugin

# 查看已安装
dsh plugin --profile web list

# 卸载
dsh plugin --profile web remove

# 验证插件
dsh plugin verify

# 搜索 npm 插件
npm search dsh-plugin
```

---

## 七、关键资源

| 资源 | 链接 |
|------|------|
| 官方文档 | https://deepseek-harness.github.io |
| GitHub 仓库 | https://github.com/deepseek-ai/deepseek-harness |
| Cordis 入门 | https://deepseek-harness.github.io/en/reference/cordis-primer |
| Cordis 教程 | https://deepseek-harness.github.io/en/develop/cordis-tutorial/ |
| 官方插件目录 | https://dshplugin.dev |
| 6685 仓库索引 | https://www.dshplugin.store |
| 精选列表 | https://awesome-dsh-plugin.com |
| 深度手册 | https://github.com/Electricitysheep/dsh-handbook |
| 终极指南 | https://github.com/libukai/awesome-deepseek-harness |
| GitHub 话题 | https://github.com/topics/dsh-plugin |
| npm 搜索 | `npm search dsh-plugin` |
