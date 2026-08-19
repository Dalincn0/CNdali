# DeepSeek Harness 插件开发升级计划

> 制定日期：2026-08-19 | 目标：从零到能独立开发生产级 DSH 插件

---

## 阶段一：基础能力（第 1-2 周）

### 目标
- 跑通 DSH 本地环境
- 理解 Cordis 插件框架
- 写出第一个可运行的 Tool 插件

### 任务清单

#### 1.1 环境搭建
- [ ] 安装 Node.js 18+、pnpm
- [ ] 克隆 `deepseek-harness` 到 `CNdali/projects/deepseek-harness/`
- [ ] `pnpm install && pnpm build` 构建项目
- [ ] `npx @deepseek-ai/dsh web` 启动 Web UI
- [ ] 配置 DeepSeek API Key
- [ ] 验证标准模式运行正常

#### 1.2 Cordis 框架学习
- [ ] 阅读 [Cordis Primer](https://deepseek-harness.github.io/en/reference/cordis-primer)
- [ ] 完成 [Cordis Tutorial 第 1-7 章](https://deepseek-harness.github.io/en/develop/cordis-tutorial/)
- [ ] 理解：Context、Service、Event、Plugin、Fiber
- [ ] 理解：inject 依赖注入、provide 服务提供
- [ ] 理解：生命周期（REGISTERED → ACTIVE → DISPOSED）

#### 1.3 第一个插件：Hello World Tool
- [ ] 在 `CNdali/plugins/` 下创建 `dsh-greet-tool/`
- [ ] 实现 `defineTool` 注册一个 greet 工具
- [ ] 配置 `package.json`（声明 dsh.bundle）
- [ ] 本地 `dsh plugin add` 安装测试
- [ ] 在 Web UI 中验证模型能调用该工具

### 产出
- 可运行的 DSH 本地环境
- 第一个自定义 Tool 插件
- Cordis 框架学习笔记

---

## 阶段二：进阶插件类型（第 3-4 周）

### 目标
- 掌握 Hook、Service、Provider 三种插件类型
- 理解插件间通信机制
- 能根据需求选择正确的插件类型

### 任务清单

#### 2.1 Hook 插件
- [ ] 创建 `dsh-event-logger` 插件
- [ ] 监听 `tool:call`、`session:message`、`agent:turn` 事件
- [ ] 实现事件日志记录
- [ ] 理解事件冒泡和拦截机制

#### 2.2 Service 插件
- [ ] 创建 `dsh-cache-service` 插件
- [ ] 通过 `ctx.provide()` 暴露缓存能力
- [ ] 其他插件通过 `inject: ['cache']` 依赖
- [ ] 理解服务注册/注销/重载机制

#### 2.3 Provider 插件
- [ ] 研究现有 Provider 实现（llm/shell/fs/sandbox）
- [ ] 理解 Service Definition vs Provider 分离模式
- [ ] 尝试替换一个 Provider（如自定义 shell 执行器）

#### 2.4 插件通信
- [ ] 实现两个插件间的事件通信
- [ ] 理解 ctx 上下文共享机制
- [ ] 实现插件间的数据传递

### 产出
- 3 种进阶插件各一个示例
- 插件类型选择决策树文档

---

## 阶段三：实战项目（第 5-8 周）

### 目标
- 开发有实际价值的插件
- 掌握插件打包、发布、版本管理
- 能独立解决开发中的问题

### 项目方向（三选一或全做）

#### 项目 A：智能记忆插件
- [ ] 设计记忆存储结构（Markdown/JSON/SQLite）
- [ ] 实现记忆写入（审批机制）
- [ ] 实现记忆召回（向量搜索/关键词匹配）
- [ ] 实现记忆持久化（跨会话）
- [ ] 打包发布到 npm

#### 项目 B：MCP 工具集成插件
- [ ] 选择 3-5 个常用 MCP 服务器
- [ ] 实现 MCP 服务器管理（启动/停止/配置）
- [ ] 实现工具自动发现和注册
- [ ] 实现工具调用代理和结果格式化
- [ ] 打包发布到 npm

#### 项目 C：工作流编排插件
- [ ] 设计工作流 DSL（YAML/JSON 定义）
- [ ] 实现工作流引擎（步骤执行/条件分支/循环）
- [ ] 实现工作流可视化（Web UI 面板）
- [ ] 实现工作流模板市场
- [ ] 打包发布到 npm

### 产出
- 一个完整的生产级插件
- npm 发布包
- 使用文档和示例

---

## 阶段四：高级主题（第 9-12 周）

### 目标
- 掌握性能优化和调试技巧
- 能参与社区贡献
- 建立个人插件品牌

### 任务清单

#### 4.1 性能优化
- [ ] 学习 token 优化技巧（禁用不需要的工具）
- [ ] 实现 reasoningEffort 动态调整
- [ ] 研究 PTC 模式（批量工具调用）
- [ ] 实现两阶段预设（Minimal → Standard）

#### 4.2 调试与测试
- [ ] 掌握 `dsh plugin verify` 质量门
- [ ] 实现插件单元测试（纯函数 + 集成测试）
- [ ] 学习日志分析和问题排查
- [ ] 使用 `deepseek-protocol-doctor` 诊断工具

#### 4.3 社区贡献
- [ ] 向 awesome-dsh-plugin 提交插件
- [ ] 向 dsh-external/hub 提交收录申请
- [ ] 参与 GitHub Issues 和 Discussions
- [ ] 撰写技术博客分享经验

#### 4.4 个人品牌
- [ ] 建立个人插件系列（如 dsh-xxx-xxx 命名空间）
- [ ] 维护插件文档站
- [ ] 在 V2EX/知乎/掘金分享开发经验
- [ ] 考虑开设付费高级插件

### 产出
- 性能优化工具集
- 社区贡献记录
- 个人技术品牌

---

## 技术栈要求

| 技能 | 优先级 | 学习资源 |
|------|--------|----------|
| TypeScript | 必须 | 官方文档 + dsh 源码 |
| Node.js/pnpm | 必须 | 官方文档 |
| Cordis 框架 | 必须 | dsh Cordis Tutorial |
| React（UI 插件） | 可选 | dsh-web 源码 |
| 向量搜索（记忆插件） | 可选 | embedding 相关库 |
| MCP 协议 | 可选 | MCP 官方文档 |

---

## 风险与注意事项

1. **v0.1 预览版不稳定** —— API 和插件契约可能随版本变化，保持关注更新
2. **依赖 DeepSeek 模型** —— 框架和模型协同训练刚起步，效果取决于模型
3. **npm 发布需谨慎** —— 使用 `dsh-plugin` 话题标签，确保 package.json 声明正确
4. **沙箱安全** —— 插件构建脚本在 Agent 沙箱外执行，注意安全边界
5. **中文社区活跃** —— 优先参考中文资源（dsh-handbook、知乎、菜鸟教程）

---

## 参考资料

- [DeepSeek Harness 官方文档](https://deepseek-harness.github.io)
- [Cordis Primer](https://deepseek-harness.github.io/en/reference/cordis-primer)
- [DSH 深度手册（中文）](https://github.com/Electricitysheep/dsh-handbook)
- [Awesome DSH Plugin](https://awesome-dsh-plugin.com)
- [DSH Plugin Store](https://www.dshplugin.store)
