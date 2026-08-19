# DSH Greet Tool Plugin

A simple example plugin for DeepSeek Harness that adds greeting tools.

## Features

- **greet** - Greet someone by name in multiple languages (EN/ZH/JA/KO/ES/FR)
- **greet_time** - Time-based greeting (morning/afternoon/evening/night)

## Installation

```bash
# From local path
dsh plugin add /path/to/dsh-greet-tool

# From npm (when published)
dsh plugin add dsh-greet-tool
```

## Usage

Once installed, the model can call these tools:

```
User: 你好，我叫张三
Model: [calls greet with name="张三", language="zh"]
Model: 你好，张三！欢迎使用 DeepSeek Harness。
```

## Development

```bash
# Install dependencies
pnpm install

# Test locally
dsh plugin add .
```

## License

MIT
