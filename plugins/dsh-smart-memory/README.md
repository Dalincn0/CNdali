# DSH Smart Memory Plugin

A practical memory plugin for DeepSeek Harness that provides persistent knowledge storage with semantic recall.

## Features

- **Persistent Storage**: Memories stored as JSON on disk
- **Semantic Search**: Keyword-based search with relevance scoring
- **Category Organization**: Organize memories by category
- **Importance Levels**: Rate memories 1-5 for priority
- **Cross-Session**: Memories persist across sessions

## Installation

```bash
dsh plugin add /path/to/dsh-smart-memory
```

## Tools

### memory_add
Store a new piece of knowledge.

```
User: 记住：DeepSeek V4 的上下文窗口是 128K tokens
Model: [calls memory_add with content="DeepSeek V4 的上下文窗口是 128K tokens", category="technical"]
Model: ✅ Memory saved: "DeepSeek V4 的上下文窗口是 128K tokens..." (category: technical, importance: 3/5)
```

### memory_search
Search stored memories.

```
User: DeepSeek 的上下文窗口多大？
Model: [calls memory_search with query="DeepSeek 上下文窗口"]
Model: Found 1 memories:
- [technical] DeepSeek V4 的上下文窗口是 128K tokens... (importance: 3/5)
```

### memory_categories
List all memory categories.

### memory_stats
Get statistics about the memory store.

## Data Storage

Memories are stored in `./data/memory/memories.json`.

## License

MIT
