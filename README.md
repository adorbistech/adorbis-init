# adorbis-init

<div align="center">
<img src="banner.svg" alt="ADORBIS-AI" width="100%"/>
<br/><br/>
</div>

Configure any AI coding tool to use Adorbis AI in 30 seconds.

```bash
npx adorbis-init
```

## What it does

Walks you through 3 steps:
1. Paste your Adorbis API key (validates it live)
2. Select your tools (Cline, Cursor, Continue, Claude Code, Aider, Roo Code, OpenCode, Zed)
3. Choose a model department

Then writes the correct config file for each tool automatically.

## Supported tools

| Tool | Config written |
|---|---|
| Cline | `~/.vscode/settings.json` |
| Cursor | `~/.cursor/settings.json` |
| Continue | `~/.continue/config.json` |
| Claude Code | `~/.claude/settings.json` |
| Aider | `~/.aider.conf.yml` |
| Roo Code | `~/.vscode/settings.json` |
| OpenCode | `~/.config/opencode/config.json` |
| Zed | `~/.config/zed/settings.json` |

## Manual config

**OpenAI-compatible tools (Cline, Cursor, Aider, Continue):**
```
Base URL: https://api.adorbistech.com/v1
API Key:  your-adorbis-key
Model:    adorbis/coder
```

**Anthropic-compatible tools (Claude Code, Roo Code, OpenCode):**
```
Base URL: https://api.adorbistech.com
API Key:  your-adorbis-key
```

## Get a key

Free at [ai.adorbistech.com](https://ai.adorbistech.com)

## Links

- [Dashboard](https://ai.adorbistech.com/dashboard)
- [Docs](https://ai.adorbistech.com/docs)
- [GitHub](https://github.com/adorbistech/adorbis-init)
