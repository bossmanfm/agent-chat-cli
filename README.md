# Agent Chat CLI

Universal AI chat interface yang support multiple providers (OpenAI, Anthropic, local models).

## Features

- Multi-provider support (OpenAI, Anthropic, Ollama)
- Session management with local storage
- Export conversations to markdown/JSON
- Real-time streaming responses
- Custom system prompts

## Setup

```bash
cp .env.example .env
# Edit .env dengan API keys
npm install
npm start
```

## Commands

| Command | Description |
|---------|-------------|
| `/provider <name>` | Switch provider (openai/anthropic/ollama) |
| `/model <name>` | Change model |
| `/system <prompt>` | Set system prompt |
| `/save <name>` | Save session |
| `/load <name>` | Load session |
| `/export <format>` | Export (md/json) |
| `/clear` | Clear conversation |
| `exit` | Quit |

## License

MIT
