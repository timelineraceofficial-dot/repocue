# RepoCue

[![Tests](https://github.com/timelineraceofficial-dot/repocue/actions/workflows/ci.yml/badge.svg)](https://github.com/timelineraceofficial-dot/repocue/actions/workflows/ci.yml)
[![License MIT](https://img.shields.io/badge/license-MIT-267860)](LICENSE)
[Versi Indonesia](docs/id.md) · [Coverage and limits](SECURITY.md) · [Contribute](CONTRIBUTING.md)

**What could run when my agent installs this repo? Did the setup files change since I checked?**

RepoCue reads selected files at a public GitHub commit, reports install hooks and agent configuration, and can compare those files with a local checkout. Use the CLI for a reproducible check, the read-only MCP tool for on-demand inspection, or the Codex hook for automatic feedback.

Node.js 22.14+ · Zero npm dependencies · No API key · MIT · Early release 0.3.0

## Review in chat without hooks

Ask your agent to find and install a GitHub project. With the server and rule configured, the agent can inspect the candidate and ask you to **continue**, **cancel**, or **find alternatives** before setup. The response includes the reviewed SHA, file count, findings and gaps. It works with text replies even when the client has no choice buttons.

From a reviewed RepoCue checkout, preview the setup and then point it at the workspace where you use your agent.

```sh
node bin/setup-chat.js codex
node bin/setup-chat.js codex --project /absolute/path/to/workspace --install
```

Replace `codex` with `claude`, `cursor`, `gemini` or `vscode`. Existing files are preserved. If either file exists, merge the preview manually. For other clients use `node bin/setup-chat.js generic` and put the instructions in the client's rules. Review the server command, enable it if prompted, and start a new chat.

**Chat mode is guidance.** Only the host can choose to call a tool and wait for a human. It cannot intercept arbitrary shell commands. See [client setup, safety limits and a smoke test](docs/chat.md).

## Try the offline demo

Review this checkout first. From its root run `node examples/demo.js`. No package installation required. The demo simulates a checkout where a new install script appeared.

```text
01 / Before cloning (simulated)
RepoCue NO_FLAGS | demo/adapter @ 1111111111111111111111111111111111111111 | 1 file

02 / Before installation (simulated)
RepoCue REVIEW | demo/adapter @ 1111111111111111111111111111111111111111 | 1 file
REVIEW package.json:4 [lifecycle] npm can run a lifecycle script. Read its entry point before installing.
GAP Manifest drift: 1 new/changed, 0 removed.
Changed: package.json
```

## Inspect before installing

Run these commands from a reviewed RepoCue checkout. Use a new receipt filename each time and keep it outside the directory being inspected.

```sh
node bin/repocue.js scan timelineraceofficial-dot/repocue --save ../before.receipt.json
node bin/repocue.js check . --against ../before.receipt.json
```

For another project, replace the owner/repo and point `check` at that project's checkout. Use `--ref` with a full 40-character commit SHA to repeat a scan. Otherwise GitHub resolves HEAD, which can be briefly stale. Compare the reported SHA with `git rev-parse HEAD` in the target before you install. A receipt covers only selected files and must come from a trusted scan. Keep it away from untrusted writers.

| Result | CLI exit | What to do |
|---|---:|---|
| NO_FLAGS | 0 | Read the coverage limits. The selected rules found no flags. |
| REVIEW | 1 | Inspect findings or gaps before setup. |
| BLOCK | 2 | Stop and review the flagged command in isolation. |
| Error | 3 | Fix the input, connectivity or rate limit and retry. |

Add `--json` to either check for the structured report. A receipt stores file paths, content digests, findings and the source revision. File text stays out of the output. Treat all paths as untrusted data. **No result certifies safety.**

## Optional Codex shell hook

1. Review [the installer](bin/setup-hook.js) and [the hook](src/hook.js). Preview the configuration with `node bin/setup-hook.js`.
2. Run `node bin/setup-hook.js --install`. It saves a backup of an existing hooks.json, copies the scanner to a versioned directory under CODEX_HOME and adds a Bash PreToolUse entry. Windows uses PowerShell.
3. Open **Settings → Hooks** in Codex or **/hooks** in the CLI. Inspect and trust the new entry if appropriate. Start a new session. To disable it, use the same menu.

The hook inspects common HTTPS GitHub clones and re-scans local files before common npm, pnpm, yarn, bun, pip and uv install commands. Run clone and install separately. It denies combined clone/install commands and BLOCK results. REVIEW, unavailable scans and package-runner warnings provide model context and **do not stop execution**. The model may summarize this after the command. Use the CLI first if you need to see every result before proceeding.

The hook is stateless. Use `--save` and `--against` for explicit drift comparisons. Shell aliases, complex commands, alternate download methods and tools outside the matched shell can bypass checks. See [Codex hooks](https://learn.chatgpt.com/docs/hooks).

### Windows decision dialog

For an Indonesian confirmation dialog before recognized commands, preview with `node bin/setup-hook.js --interactive --upgrade`. Add `--install` to apply it, then review and trust the updated command in Codex. This mode requires Windows PowerShell, WPF and an interactive desktop. It adds a decision step to the default behavior above.

- **Tetap instal / Tetap unduh** lets the original command proceed through normal Codex permissions. It is disabled for BLOCK. Check the full command in Codex, since the dialog only shows a summary.
- **Batalkan** denies this command. Closing the window, a dialog error or no response within 90 seconds also cancels.
- **Cari alternatif** denies this command and asks the agent to compare alternatives and wait for your choice. Actual research depends on the agent and its available tools.

The shell matcher is heuristic. It can trigger on quoted text or miss commands. A disabled hook, host timeout or hook process failure can still allow a command. For remote or unattended sessions, consider the default non-interactive mode instead.

## MCP server

Point an MCP client at the absolute path to the reviewed script. Example for clients using JSON:

```json
{
  "mcpServers": {
    "repocue": {
      "command": "node",
      "args": ["/absolute/path/to/repocue/bin/repocue.js", "mcp"]
    }
  }
}
```

The stdio server exposes one tool, `inspect_github`, with a required `repo` and optional `ref`, `operation` and `language`. It returns a text summary and a structured report. Clients supporting prompts can also use `review_github`. It accepts public GitHub targets only. The tool cannot read arbitrary local paths, clone, install or start another MCP server.

> Before cloning timelineraceofficial-dot/repocue, call inspect_github. Tell me the SHA, findings and gaps. Wait for my decision before installation.

## Project

Run `node --test` for the offline suite. See [design tradeoffs and related tools](docs/design.md) and [the change log](CHANGELOG.md).
