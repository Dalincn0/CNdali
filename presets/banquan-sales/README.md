# 板材销售总监 Preset 使用说明

这是 DeepSeek Harness 的 agent preset 定制示例，展示了如何为特定行业定制 agent 身份。

## 安装方法

```bash
# 复制到 DSH home 的预设目录（从源码运行时是默认 home）
mkdir -p ~/.dsh/.agent-presets/banquan-sales/
cp -r agent.cordis.yml preset.yml ~/.dsh/.agent-presets/banquan-sales/
```

然后在 Web UI 的会话模式选择器里选择「板材销售总监」。

## 定制了什么

| 定制项 | 内容 |
|--------|------|
| persona | 板材行业 15 年销售总监口吻，专业标准知识 |
| 工具集 | bash/pwsh + 文件 + web 搜索 + 待办 |
| 精简原则 | 去掉 plan/delegation/compaction，专注销售分析 |

## 关键机制（学习要点）

1. **persona 是核心定制点** —— 完全替换 agent 系统人格，不改源码
2. **{{cwd}} 模板变量** —— 从 agent 工作目录解析
3. **平台条件禁用** —— `disabled: !!js process.platform === 'win32'`
4. **agent plane vs host plane** —— 工具 registry 在 host，这里只选暴露哪些

## 后续扩展方向

- 接入板材智库知识库（产品参数、标准条文）作为技能
- 添加招标信息监控工具
- 添加竞品报价抓取工具
