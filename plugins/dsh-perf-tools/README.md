# DSH Performance Tools Plugin

Performance monitoring and optimization tools for DeepSeek Harness.

## Features

- **Session Stats**: Track tool call counts, timing, and patterns
- **Tool Analysis**: Identify slow and frequently used tools
- **Token Estimation**: Estimate context window usage
- **Optimization Tips**: Get recommendations for improving performance

## Installation

```bash
dsh plugin add /path/to/dsh-perf-tools
```

## Tools

### perf_stats
Get performance statistics for the current session.

```
User: 查看性能统计
Model: 📊 Performance Stats:
Session duration: 5m 30s
Total tool calls: 42
Avg tool duration: 150ms
Slowest: search_files (2500ms)
Fastest: read_file (20ms)
```

### perf_tool_analysis
Analyze tool usage patterns.

```
User: 分析工具使用情况
Model: 🔍 Tool Analysis:
- read_file: 20 calls, avg 20ms, total 400ms
- search_files: 5 calls, avg 2500ms, total 12500ms

💡 Recommendations:
- Consider caching results for slow tools: search_files
- Frequently called tools (read_file(20)): Consider batching or pre-fetching.
```

### perf_token_estimate
Estimate token usage for the current context.

```
User: 估算 token 用量
Model: 📝 Token Estimate:
Estimated tokens: ~5000
Context window used: 3.9%
Recommendation: ✅ Context window usage is healthy.
```

## License

MIT
