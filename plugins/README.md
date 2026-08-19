# DSH Plugins Collection

自研 DeepSeek Harness 插件集合。

## 插件列表

| 插件 | 类型 | 功能 | 状态 |
|------|------|------|------|
| `dsh-greet-tool` | Tool | 多语言问候工具 | ✅ 完成 |
| `dsh-event-logger` | Hook | 事件日志监控 | ✅ 完成 |
| `dsh-cache-service` | Service | 共享缓存服务 | ✅ 完成 |
| `dsh-smart-memory` | Tool | 智能记忆存储 | ✅ 完成 |
| `dsh-perf-tools` | Tool | 性能优化工具 | ✅ 完成 |

## 快速安装

```bash
# 安装单个插件
dsh plugin add /path/to/plugins/dsh-greet-tool

# 安装所有插件
for plugin in plugins/dsh-*/; do
  dsh plugin add "$plugin"
done
```

## 插件类型说明

- **Tool**: 模型可调用的工具（如搜索、计算、存储）
- **Hook**: 拦截事件的钩子（如日志、监控）
- **Service**: 提供共享能力的服务（如缓存、数据库）
- **Provider**: 替换底层实现的供应方（如模型、沙箱）

## 开发指南

详见 `notes/dsh-plugin-development-plan.md`

## License

MIT
