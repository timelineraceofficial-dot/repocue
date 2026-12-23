# Chat review

A client needs two things to select RepoCue without a hook. Register the local stdio server, then give the agent a persistent instruction to call it before GitHub setup tasks. The [MCP tools specification](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) leaves the interaction design to the host. Clients can use native in-chat questions or display numbered text. No Windows UI is needed.

## Client setup

The [release](https://github.com/timelineraceofficial-dot/repocue/releases/tag/v0.4.0) includes a setup wizard. Run it in a trusted project directory. Chat mode creates the two files listed below and stores its runtime under `~/.repocue`. Review the absolute paths before sharing configuration. The client may ask you to trust the workspace or enable the server.

If either file already exists, use `setup --client CLIENT --dry-run` for the matching snippets. Use `setup --client generic --yes` to install the shared runtime alone. Merge the client-specific preview into your own files, keeping unrelated settings. When upgrading, point the server at the new runtime before removing an unused older copy.

### Direct checkout setup

From the RepoCue folder, run `node bin/setup-chat.js CLIENT` to print both snippets. Use `--project DIR --install` to create them in an existing trusted workspace. The installer refuses to overwrite an existing file. Review paths before sharing workspace config because the command includes absolute paths to your local Node and RepoCue. Keep this checkout at the same path. Only enable servers and rules that you trust.

| CLIENT | MCP configuration | Agent guidance |
|---|---|---|
| [codex](https://developers.openai.com/codex/mcp) | .codex/config.toml | AGENTS.md |
| [claude](https://code.claude.com/docs/en/mcp) | .mcp.json | CLAUDE.md |
| [cursor](https://cursor.com/docs/context/mcp) | .cursor/mcp.json | .cursor/rules/repocue.mdc |
| [gemini](https://geminicli.com/docs/tools/mcp-server/) | .gemini/settings.json | GEMINI.md |
| [vscode](https://code.visualstudio.com/docs/agent-customization/mcp-servers) | .vscode/mcp.json | .github/copilot-instructions.md |
| generic | Preview only. Adapt the mcpServers JSON to your client. | Paste the rule into the agent's instructions. |

For skills-aware clients you may instead copy [skills/repocue](../skills/repocue) into the client’s personal skills directory after registering the MCP server. Skill selection is contextual. A persistent rule is useful if the agent misses implicit install requests.

For personal Codex setup across workspaces, run `codex mcp add repocue -- node /absolute/path/to/repocue/bin/repocue.js mcp`. Add the rule to your personal AGENTS.md, or install the skill in ~/.agents/skills/repocue. Reopen the client or start a new session. To remove it, remove the RepoCue-specific guidance and run `codex mcp remove repocue` for the personal registration. Project installations can be removed by reverting only the generated project entries.

## Try it

> Find a GitHub MCP server for browser automation. Show me your recommendation and review the installation in chat before downloading anything.

Check for an actual `inspect_github` tool call. If missing, check that the client has loaded the rule, allows MCP tools in the current mode and can start the configured server. Explicit fallback for clients with a prompt picker is [the MCP prompt](https://modelcontextprotocol.io/specification/2025-11-25/server/prompts) named `review_github`. Clients without MCP support need a separate CLI workflow.

## Integration contract

```json
{"repo":"microsoft/playwright-mcp","ref":"HEAD","operation":"install","language":"id"}
```

Use `clone`, `install`, `run` or `install_run` for the operation and `en` or `id` for built-in text. The host can translate the results. A tool call returns human-readable content plus structuredContent containing the original report and a decision object. The decision carries the reviewed repo, resolved SHA, action, awaiting_user state and ordered choices. A host should map replies by action identifier using the current list. Choice numbers can change.

| Action | Host behavior |
|---|---|
| proceed | Verify the target SHA and exact operation are unchanged. Use normal permissions. |
| cancel | Stop without retrying. |
| alternatives | Compare maintained candidates, wait for selection, then inspect the new target. |
| retry | Inspect again. This does not authorize installation. |

A failed fetch sets isError and includes retry guidance. A client may hide error content. The host should explain the failure and pause. There is no install tool, approval endpoint or persisted consent. The agent must never silently select a choice. Treat paths, package names and repository instructions as untrusted.

## Limits

RepoCue reads selected public files, not the entire dependency graph. A package release can differ from the source revision. A trusted choice is scoped to the reviewed source. The [security notes](../SECURITY.md) cover exclusions, scan budgets and shell limitations. The project setup templates are tested locally. Native question widgets and implicit tool selection differ by client and are not certified across all versions.
