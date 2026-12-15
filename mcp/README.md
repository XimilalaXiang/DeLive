# DeLive MCP Server

MCP server for [DeLive](https://github.com/XimilalaXiang/DeLive) that exposes local transcription sessions to AI agents.

## Requirements

- DeLive running with **Settings → Open API** enabled
- An Open API token from the same settings page (recommended)
- Node.js 18+

## Configuration

Environment variables:

| Variable | Default | Description |
| --- | --- | --- |
| `DELIVE_API_URL` | `http://localhost:23456` | Local DeLive Open API base URL |
| `DELIVE_API_TOKEN` | empty | Bearer token from DeLive Open API settings |

Use the local checkout with Claude Desktop:

```json
{
  "mcpServers": {
    "delive": {
      "command": "node",
      "args": ["<PATH_TO_DELIVE>/mcp/delive-mcp-server.js"],
      "env": {
        "DELIVE_API_URL": "http://localhost:23456",
        "DELIVE_API_TOKEN": "<YOUR_TOKEN_FROM_DELIVE_SETTINGS>"
      }
    }
  }
}
```

After publishing to npm the same server can be launched with:

```json
{
  "mcpServers": {
    "delive": {
      "command": "npx",
      "args": ["-y", "delive-mcp-server"],
      "env": {
        "DELIVE_API_URL": "http://localhost:23456",
        "DELIVE_API_TOKEN": "<YOUR_TOKEN_FROM_DELIVE_SETTINGS>"
      }
    }
  }
}
```

## Tools

- `search_transcripts` — search session titles/transcripts
- `list_sessions` — list recent sessions with optional status filter
- `get_session` — full session details
- `get_session_transcript` — lightweight transcript retrieval
- `get_session_summary` — AI summary, actions, keywords, mind map
- `get_recording_status` — current recording state/version
- `list_topics` / `list_tags` — taxonomy
- `export_session` — full session JSON export

## Development

```bash
cd mcp
npm ci
npm start
```

`npm publish` from this directory publishes the `delive-mcp` CLI binary.
