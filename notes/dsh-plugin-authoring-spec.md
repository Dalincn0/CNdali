# DSH 插件开发规范（正确挂载格式）

> 基于真实社区插件（dsh-notification、dsh-market）与 DSH 官方 bundle 机制。
> 本规范修正了我们之前写的 5 个插件（greet/logger/cache/memory/perf）的不足。

---

## 一、之前插件的问题

| 问题 | 之前写法 | 正确写法 |
|------|----------|----------|
| 入口文件 | `main: src/index.ts`（源码） | `main: lib/index.js`（编译产物） |
| bundle 声明 | 有 `dsh.bundle.patch` 但无 patch 文件 | `cordis.patch.yml` + insert row |
| Config schema | 无 | `export const Config = z.object(...)` |
| apply 签名 | `apply(ctx)` | `apply(ctx, config)` |
| 依赖声明 | `inject: ['tools']`（泛化） | 精确依赖具体服务 |

---

## 二、完整插件结构

```
dsh-my-plugin/
├── package.json          # npm 元数据 + dsh 字段
├── cordis.patch.yml      # bundle patch（insert row）
├── src/
│   └── index.ts          # 插件入口（name/inject/Config/apply）
└── lib/                  # 编译产物（main 指向这里）
    └── index.js
```

### 2.1 package.json 关键字段

```json
{
  "name": "dsh-my-plugin",
  "version": "0.1.0",
  "type": "module",
  "main": "lib/index.js",                    // 编译产物，不是 src
  "exports": {
    ".": "./lib/index.js",
    "./client": "./lib/client.js",           // 客户端插件
    "./package.json": "./package.json"
  },
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": {                              // 前端 UI 插件
      "platform": "web",
      "inject": ["@deepseek-ai/dsh-client-runtime"]
    }
  },
  "files": ["lib", "cordis.patch.yml", "README.md"]
}
```

### 2.2 cordis.patch.yml（insert 格式）

```yaml
# 插入插件到 profile 的 layer stack
- insert:
    - id: my-plugin
      name: 'dsh-my-plugin'
```

### 2.3 插件入口（src/index.ts）

```typescript
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'

export const name = 'my-plugin'
export const inject = ['sessionProjections']  // 精确依赖

export interface Config {
  maxBodyChars: number
}

// 配置 schema（schemastery），Loader 验证 + 默认值
export const Config = z.object({
  maxBodyChars: z.natural().min(1).default(400),
})

export function apply(ctx: Context, config?: Config): void {
  const resolved = Config(config ?? {})  // 应用默认值
  // ... 注册逻辑
}
```

---

## 三、关键机制

### 3.1 注册是 effect
- 通过 `ctx.effect()` / `ctx.on()` 注册
- registry 的 `register()` 返回 disposer
- 插件卸载时自动回卷

### 3.2 Config schema
- 用 `@deepseek-ai/schemastery` 的 `z.object`
- Loader 加载时验证配置
- `.default()` 提供默认值
- `Config({})` 得到默认值（Loader 对组合就是这么做的）

### 3.3 依赖注入
- `inject` 声明必需的服务
- 可选服务用 `ctx.get(name)`
- `ctx.<name>` 只用于已声明的 injection

### 3.4 客户端插件（dsh.client）
- `platform: web` 声明是前端插件
- `inject` 声明前端依赖
- 用于 UI 扩展（侧边栏、面板、设置页）

---

## 四、我们 5 个插件的修正方案

### 4.1 dsh-greet-tool（工具插件）
```yaml
# cordis.patch.yml
- insert:
    - id: greet-tool
      name: 'dsh-greet-tool'
```

### 4.2 dsh-smart-memory（工具插件）
- 需要精确声明依赖（sessionProjections 或 tools）
- 添加 Config schema（数据目录、TTL 等）

### 4.3 dsh-cache-service（服务插件）
- 服务插件必须放 isolate realm（entry-local）
- 否则 process-global 会冲突

### 4.4 dsh-event-logger（hook 插件）
- 用 ctx.on 监听事件
- 需要精确声明依赖

### 4.5 dsh-perf-tools（工具插件）
- 添加 Config schema

---

## 五、安装方式

```bash
# npm 包
dsh plugin add dsh-my-plugin

# GitHub 仓库
dsh plugin add github:owner/repo

# 本地路径
dsh plugin add /path/to/dsh-my-plugin
```

---

## 六、验证清单

- [ ] `main` 指向 lib/（编译产物），不是 src/
- [ ] cordis.patch.yml 用 insert 格式
- [ ] package.json 有 dsh.bundle.patch 字段
- [ ] 有 Config schema（schemastery）
- [ ] apply 接收 (ctx, config) 两个参数
- [ ] inject 精确声明依赖
- [ ] 服务插件放 isolate realm
