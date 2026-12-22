#!/usr/bin/env node
// Run from a reviewed RepoCue checkout. Install an independent, versioned copy.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, renameSync, existsSync, lstatSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname,join,resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const src = dirname(dirname(fileURLToPath(import.meta.url)))
const home = resolve(process.env.CODEX_HOME || join(homedir(),'.codex'))
const config = join(home,'hooks.json')
const flags = process.argv.slice(2)
const interactive = flags.includes('--interactive')
if (flags.some(s=>!['--interactive','--install','--upgrade'].includes(s))) throw Error('Unknown option.')
if (interactive && process.platform!=='win32') throw Error('Interactive prompts require Windows.')
const payload = ['package.json','bin/repocue.js','src/scan.js','src/hook.js','src/mcp.js','src/rules.js','src/decision.js','src/dialog.ps1','src/chat.js']
const hash = createHash('sha256')
for (const path of payload) hash.update(readFileSync(join(src,path)))
const dest = join(home,'repocue-'+hash.digest('hex').slice(0,16))
const script = join(dest,'bin','repocue.js')
const quote = s => {
  if (/['\r\n]/.test(s)) throw Error('Use a path without quotes or newlines.')
  return "'"+s+"'"
}
const command = (process.platform === 'win32' ? '& ' : '')+quote(process.execPath)+' '+quote(script)+' hook'+(interactive?' --interactive':'')
const entry = {matcher:'^Bash$',hooks:[{type:'command',command,timeout:interactive?135:25,statusMessage:'RepoCue • checking clone and install commands'}]}
const prior = existsSync(config) ? readFileSync(config,'utf8') : null
const document = prior===null ? {} : JSON.parse(prior.replace(/^\uFEFF/,''))
document.hooks ??= {}
document.hooks.PreToolUse ??= []
const groups = document.hooks.PreToolUse
if (!Array.isArray(groups) || !Object.hasOwn(document.hooks,'PreToolUse')) throw Error('Unexpected hook configuration.')
const previous = groups.filter(g=>g.hooks?.some(h=>h.command?.includes('repocue.js')))
const old = previous[0]
if (groups.some(g=>g.hooks?.some(h=>h.command===command))) {
  console.log('RepoCue already configured. Review the hook in Codex.')
} else if (previous.length && (!flags.includes('--upgrade') || previous.length !== 1 ||
  old.matcher !== entry.matcher || old.hooks.length !== 1 || old.hooks[0].statusMessage !== entry.hooks[0].statusMessage ||
  !/repocue-[a-f0-9]{16}[\\/]bin[\\/]repocue\.js' hook( --interactive)?$/.test(old.hooks[0].command))) {
  throw Error('Existing RepoCue entry. Review it before using --upgrade with an installer-managed entry.')
} else if (!flags.includes('--install')) {
  console.log('Preview for '+config+'\n'+JSON.stringify(entry,null,2)+'\nPass --install to write.')
} else {
  mkdirSync(home,{recursive:true})
  if (prior!==null && !lstatSync(config).isFile()) throw Error('Expected a regular hooks.json.')
  if (!existsSync(dest)) {
    mkdirSync(dest,{mode:0o700})
    for (const path of payload) {
      mkdirSync(dirname(join(dest,path)),{recursive:true})
      copyFileSync(join(src,path),join(dest,path))
    }
  }
  for (const path of payload) {
    if (!readFileSync(join(src,path)).equals(readFileSync(join(dest,path)))) throw Error('Installed file mismatch.')
  }
  if (old) groups[groups.indexOf(old)] = entry
  else groups.push(entry)
  const tmp = config+'.repocue-'+Date.now()
  if (prior!==null) {
    const backup = tmp+'.bak'
    writeFileSync(backup,prior,{flag:'wx',mode:0o600})
    console.log('Backup: '+backup)
  }
  writeFileSync(tmp,JSON.stringify(document,null,2)+'\n',{flag:'wx',mode:0o600})
  if ((existsSync(config)?readFileSync(config,'utf8'):null)!==prior) throw Error('Config changed during setup. Retry.')
  renameSync(tmp,config)
  console.log('Installed '+script+'\nReview the new hook in Codex Settings > Hooks.')
}
