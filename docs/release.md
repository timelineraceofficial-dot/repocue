## Review before setup

RepoCue v0.4.0 adds a guided installer. Choose Codex, Claude Code, Cursor, Gemini CLI, VS Code or a generic MCP configuration. Chat mode is the default. The optional hook is specific to Codex and the dialog requires Windows.

### Get started

With Node.js 22.14 or newer, run this in a trusted workspace after reviewing the package.

```sh
npx https://github.com/timelineraceofficial-dot/repocue/releases/download/v0.4.0/repocue-0.4.0.tgz setup
```

Review the preview, confirm, enable the server in your client and start a new chat. Existing project configuration stays intact. The runtime is stored separately from the npx cache.

For a preview only, append `--client codex --dry-run`. For the offline example, replace `setup` with `demo`. The release includes a SHA-256 checksum for the package.

[Demo](https://github.com/timelineraceofficial-dot/repocue/blob/v0.4.0/docs/assets/demo.gif) · [Client setup](https://github.com/timelineraceofficial-dot/repocue/blob/v0.4.0/docs/chat.md) · [Bahasa Indonesia](https://github.com/timelineraceofficial-dot/repocue/blob/v0.4.0/docs/id.md) · [Limits](https://github.com/timelineraceofficial-dot/repocue/blob/v0.4.0/SECURITY.md)

The agent must call the tool and wait for your response. Static checks cover selected files. No verdict guarantees safety.
