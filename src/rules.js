export const selected = /(?:^|\/)(?:package\.json|pyproject\.toml|setup\.py|requirements[^/]*\.txt|\.npmrc|\.gitmodules|\.mcp\.json|mcp\.json|\.vscode\/tasks\.json|\.devcontainer\/devcontainer\.json|\.codex\/(?:config\.toml|hooks\.json)|\.claude\/settings(?:\.local)?\.json|(?:preinstall|postinstall|install|setup|bootstrap)\.(?:sh|cmd|bat|ps1|js|mjs|cjs))$/i

const categories = {
  lifecycle: ['review', 'npm can run a lifecycle script. Read its entry point before installing.'],
  remote: ['block', 'A command downloads and pipes code into an interpreter. Inspect the source separately.'],
  privileged: ['block', 'Setup requests elevated privileges. Review the system changes first.'],
  source: ['review', 'Dependency comes from a URL, local path or Git. Verify its source and revision.'],
  registry: ['review', 'Project overrides a registry or script shell. Check the destination.'],
  agent: ['review', 'Project declares agent tools or hooks. Inspect commands before trusting it.'],
  floating: ['review', 'A tool runner can resolve an unpinned version. Pin the reviewed version.'],
  editor: ['review', 'Opening this folder or container can run a task. Review workspace trust.'],
  build: ['review', 'Build or setup code may run. Review it in isolation.'],
  submodule: ['review', 'Submodules introduce additional repositories. Check each one separately.'],
  invalid: ['review', 'Manifest cannot be interpreted reliably. Inspect manually.'],
  control: ['review', 'Hidden direction controls detected. Review the file as plain bytes.']
}

export function inspect(path, text) {
  const results = new Map()
  function add(rule, line) {
    if (results.has(rule)) return
    const [level, message] = categories[rule]
    results.set(rule, {rule, level, path, line, message})
  }
  const name = path.split('/').at(-1).toLowerCase()
  const lines = text.split('\n')
  const at = key => lines.findIndex(l => l.includes(JSON.stringify(key))) + 1 || 1
  const command = (line, n) => {
    if (/\b(?:curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^|\n]*\|\s*(?:sudo\s+)?(?:sh|bash|zsh|pwsh|powershell|iex|Invoke-Expression|node|python3?)\b/i.test(line)) add('remote', n)
    if (/\bsudo\s+|(?:-Verb\s+RunAs)\b/i.test(line)) add('privileged', n)
    if (/\b(?:npx|uvx)\b/i.test(line) && !/@\d+\.\d+\.\d+\b|==\d+\.\d+\.\d+/.test(line)) add('floating', n)
  }
  if (name === 'package.json') {
    try {
      const pkg = JSON.parse(text)
      if (!pkg || Array.isArray(pkg) || typeof pkg !== 'object') throw Error()
      for (const [key, value] of Object.entries(pkg.scripts ?? {})) {
        if (/^(?:preinstall|install|postinstall|prepublish|preprepare|prepare|postprepare)$/.test(key)) {
          add('lifecycle', at(key))
          command(String(value), at(key))
        }
      }
      for (const field of ['dependencies','optionalDependencies','devDependencies','peerDependencies']) {
        for (const [key, value] of Object.entries(pkg[field] ?? {})) {
          if (/^(?:https?:|git|file:|link:|\.|[a-z0-9_.-]+\/)/i.test(value)) add('source', at(key))
        }
      }
    } catch { add('invalid', 1) }
  }
  if (name === '.gitmodules') add('submodule', 1)
  if (/^(?:\.?mcp\.json|hooks\.json)$/.test(name)) add('agent', 1)
  if (name === 'setup.py' || /^(?:bootstrap|install|setup|preinstall|postinstall)\./.test(name)) add('build', 1)
  lines.forEach((line, i) => {
    const n = i + 1
    if (/[\u202a-\u202e\u2066-\u2069]/.test(line)) add('control', n)
    if (name !== 'package.json') command(line, n)
    if (name === '.npmrc' && /(?:registry|script-shell)\s*=/i.test(line)) add('registry', n)
    if (/^requirements|^pyproject/.test(name) && /https?:|git\+|--(?:extra-)?index-url/.test(line)) add('source', n)
    if (name === 'pyproject.toml' && /backend-path|build-backend\s*=/.test(line)) add('build', n)
    if (/^(config\.toml|settings.*json)$/.test(name) && /mcp_servers|hooks|mcpServers/i.test(line)) add('agent', n)
    if (/^(tasks|devcontainer)\.json$/.test(name) && /folderOpen|(?:onCreate|postCreate|postStart|postAttach|initialize|updateContent)Command/i.test(line)) add('editor', n)
  })
  return [...results.values()]
}
