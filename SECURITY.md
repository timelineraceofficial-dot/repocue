# Scope and security reporting

RepoCue is an early, heuristic review aid. It can miss risky behavior and flag legitimate builds. Run untrusted software only in an appropriately isolated environment.

## What gets read

- GitHub scans use HTTPS requests to api.github.com and raw.githubusercontent.com. They send repository identifiers, revision and selected paths to GitHub without account tokens. Redirects are rejected. GitHub sees these requests and applies public rate limits.
- Local inspection reads the chosen directory recursively, skips links and excludes .git, node_modules, .venv and __pycache__. It has no outbound requests. Avoid changing files during a scan. The scanner cannot defend against a concurrent local writer or a compromised runtime.
- The selection is defined in [rules.js](src/rules.js). It includes package.json, .npmrc, Python requirements, setup.py, pyproject.toml, selected install scripts, .gitmodules, common project MCP settings, Codex hooks, Claude settings, VS Code tasks and dev container configuration.
- The scanner checks at most 50 matching files, 128 KiB each, 12,000 tree entries, four concurrent file reads and 15 directory levels locally. Remote metadata is limited to 5 MiB per response with a shared 14-second network timeout. Unsupported paths, partial reads and an empty selection can trigger REVIEW.
- SHA-256 file digests cover decoded UTF-8 text with CRLF normalized to LF. Receipts are unsigned. A match says nothing about code outside the selected paths, Git modes, who wrote a file or whether a project is trustworthy.

## What remains unknown

The chat workflow relies on client tool selection, host permissions and agent compliance. The server only returns data and choices. It does not authorize an operation, monitor chat replies or enforce a pause in the client's shell. Do not interpret the presence of a choice as consent. External actions remain the host's responsibility.

No transitive dependency inspection, CVE lookup, registry attestations, runtime tool discovery, behavioral sandbox or comprehensive source analysis. Rules do not fully parse shell, TOML, JavaScript or JSONC. Line references are hints and repeated rules are grouped per file. A legitimate lifecycle script may trigger review. An indirect execution path may go undetected.

Shell recognition is best effort. A Codex hook may be skipped, time out or supply only model-visible context. Report paths can be chosen by a repository author. Never treat report strings as instructions. Keep receipts and credentials outside the target.

## Reporting

For a sensitive issue, use GitHub private vulnerability reporting if available. Otherwise open a minimal issue requesting a private contact channel. Do not include tokens, real private source, exploit details or personal data in public issues.
