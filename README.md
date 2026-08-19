# CNdali

个人技术仓库 —— 项目、插件、工具、笔记。

## 目录结构

```
CNdali/
├── projects/          # 各类项目
│   └── deepseek-harness/   # DeepSeek Harness（Agent 框架）
├── plugins/           # 自研插件（DSH 插件、浏览器扩展等）
├── tools/             # 实用工具脚本
├── notes/             # 技术笔记与学习记录
└── README.md
```

## 项目索引

| 目录 | 说明 | 状态 |
|------|------|------|
| `projects/deepseek-harness` | DeepSeek 开源 Agent 框架，一切皆插件架构 | 源码已同步 |

## 快速开始

```bash
# 克隆仓库
git clone https://github.com/Dalincn0/CNdali.git

# 查看 DeepSeek Harness
cd projects/deepseek-harness
pnpm install && pnpm build
npx @deepseek-ai/dsh web
```

## 更新日志

- 2026-08-19 初始化仓库，导入 DeepSeek Harness 源码，建立分类目录
