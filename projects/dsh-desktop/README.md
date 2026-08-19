# DeepSeek Harness Desktop

Windows 桌面客户端，基于 Electron 封装 DeepSeek Harness Web UI。

## 功能特性

- 🖥️ **原生桌面体验** - 将 DSH Web UI 封装为 Windows 桌面应用
- 🔄 **自动启动** - 启动应用时自动启动 DSH 后端
- 📊 **系统托盘** - 最小化到托盘，双击恢复
- 🔌 **端口管理** - 自动检测可用端口
- 📝 **日志查看** - 内置日志面板
- ⚙️ **设置管理** - API Key / 端口 / 模型配置

## 快速开始

### 开发模式

```bash
# 安装依赖
npm install

# 启动开发模式
npm run dev
```

### 构建安装包

```bash
# 构建 Windows 安装包
npm run build

# 构建便携版
npm run build:portable
```

## 系统要求

- Windows 10/11 (x64)
- Node.js 22.19+ (内置)
- pnpm (内置)

## 项目结构

```
dsh-desktop/
├── src/
│   ├── main/           # Electron 主进程
│   │   ├── index.js    # 主入口
│   │   └── preload.js  # 预加载脚本
│   └── renderer/       # 渲染进程
│       └── index.html  # 加载页面
├── assets/             # 图标等资源
├── package.json
└── README.md
```

## 工作原理

1. 应用启动时，主进程自动启动 DSH 后端 (`pnpm dsh web`)
2. 检测可用端口，避免冲突
3. 等待 DSH 后端就绪
4. 加载 DSH Web UI 到桌面窗口
5. 最小化时保持在系统托盘

## 配置

应用会自动检测 DSH 安装路径，优先级：

1. 环境变量 `DSH_PATH`
2. 开发模式：`../../deepseek-harness`
3. 生产模式：`resources/dsh`
4. 系统 PATH 中的 `dsh` 命令

## License

MIT
