![RepoCue — Review GitHub installs in your agent’s chat](https://raw.githubusercontent.com/timelineraceofficial-dot/repocue/v0.4.0/docs/assets/banner.svg)

[![Tests](https://github.com/timelineraceofficial-dot/repocue/actions/workflows/ci.yml/badge.svg)](https://github.com/timelineraceofficial-dot/repocue/actions/workflows/ci.yml)
[Release v0.4.0](https://github.com/timelineraceofficial-dot/repocue/releases/tag/v0.4.0) · [Bahasa Indonesia](docs/id.md) · [Client guide](docs/chat.md) · [Roadmap](https://github.com/timelineraceofficial-dot/repocue/blob/main/ROADMAP.md) · [MIT](LICENSE)

**What could run when my agent installs this repo?** RepoCue reads selected setup files at a public GitHub commit. It surfaces install scripts, agent configuration and gaps in the review. You can also compare those files with the local checkout before installing dependencies.

Node.js 22.14+ · Zero npm dependencies · No API key · Read-only MCP tool

## Set up in one command

Open a terminal in a trusted workspace. Review the [release and checksum](https://github.com/timelineraceofficial-dot/repocue/releases/tag/v0.4.0), then launch the wizard from the GitHub release package.

```sh
npx https://github.com/timelineraceofficial-dot/repocue/releases/download/v0.4.0/repocue-0.4.0.tgz setup
```

1. Choose **Codex, Claude Code, Cursor, Gemini CLI or VS Code**. Other MCP clients can use the generic snippets.
2. Keep **chat** selected, review the proposed files and confirm. Enable the MCP server in your client if prompted.
3. Start a new chat and try this request.

> Find a GitHub MCP server for browser automation. Use RepoCue to inspect it. Show me the commit, findings and gaps, then wait for my choice before downloading anything.

Look for an actual `inspect_github` call. On a complete review without a block, choose **continue**, **cancel** or **find alternatives**. An incomplete review offers retry in place of continue. A block allows only cancellation or alternatives. The client controls the buttons or numbered replies. Chat guidance depends on the agent following the rule.

**Already have a config?** The installer refuses to overwrite either project file. Append `--client codex --dry-run` to preview, then follow the [manual merge instructions](docs/chat.md). The wizard stores a standalone copy under `~/.repocue` so clearing the npx cache keeps the server available. Generated paths are machine-specific.

## See a changed install script

![Offline demo showing a new lifecycle script in package.json changing the verdict from NO_FLAGS to REVIEW](https://raw.githubusercontent.com/timelineraceofficial-dot/repocue/v0.4.0/docs/assets/demo.gif)

The offline example simulates a new lifecycle script appearing between review and installation. Replace `setup` with `demo` in the command above, or run `node bin/repocue.js demo` from a reviewed checkout.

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

The wizard also supports `--client codex --mode hook` and, on Windows, `--mode dialog` or `--mode both` for the dialog and chat together. A hook applies to your Codex user account. It requires separate trust in Codex. For manual setup from source, follow these steps.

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

Run `node --test` for the offline suite. [Contributions](https://github.com/timelineraceofficial-dot/repocue/blob/main/CONTRIBUTING.md) and [reproducible reports](https://github.com/timelineraceofficial-dot/repocue/issues/new/choose) are welcome. See [design tradeoffs and related tools](https://github.com/timelineraceofficial-dot/repocue/blob/main/docs/design.md) and [the change log](CHANGELOG.md).
