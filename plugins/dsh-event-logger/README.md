# DSH Event Logger Plugin

A hook plugin for DeepSeek Harness that monitors and logs Agent events.

## Features

- Logs tool calls and results
- Logs session messages
- Logs agent turns
- Logs errors
- Maintains in-memory log buffer (last 100 entries)

## Installation

```bash
dsh plugin add /path/to/dsh-event-logger
```

## Usage

Once installed, the plugin automatically logs all events to console:

```
[DSH-Logger] 2026-08-19T12:00:00.000Z | tool:call {"tool":"greet","args":{"name":"World"}}
[DSH-Logger] 2026-08-19T12:00:00.100Z | tool:result {"tool":"greet","success":true,"duration":50}
```

## API

The plugin exports two helper functions:

```typescript
import { getLogs, clearLogs } from 'dsh-event-logger'

// Get all logs
const logs = getLogs()

// Clear logs
clearLogs()
```

## License

MIT
