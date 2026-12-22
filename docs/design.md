# Why check twice?

An agent may inspect the default branch and install from a different checkout. A new package script or workspace task can appear between those steps. RepoCue records the selected file digests at one GitHub SHA. A later offline check shows additions, changes and the number of removed paths. The user chooses whether to proceed.

## Related tools

Comparison based on published project documentation, December 2026. These are overlapping approaches with different coverage.

| Project | What to consider it for |
|---|---|
| [Flagrix](https://github.com/flagrix-io/flagrix-cli) | CLI, MCP, clone hooks, archive inspection and a broader malware ruleset. |
| [PreClone](https://preclone.dev/) | Reviewing commands grouped by execution stage before opening a project. |
| [Snyk Agent Scan](https://github.com/snyk/agent-scan) | Agent and configured MCP server inspection, including checks that may contact or run servers. |
| [Socket safe npm](https://www.socket.dev/blog/introducing-safe-npm) | Package-level supply-chain decisions during npm installation. |

RepoCue focuses on a small dependency-free implementation, explicit snapshot comparison, and optional Codex feedback. A registry scanner and an isolated runtime remain useful alongside it. The automatic hook avoids storing a history of the repositories an agent visits.

## Next improvements

1. Test recognition against more Windows shell command fixtures.
2. Add optional, explicit receipt pairing to the hook with a user-controlled retention policy.
3. Collect false positives and false negatives from sanitized examples before expanding rules.
