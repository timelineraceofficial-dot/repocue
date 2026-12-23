import { readFileSync, mkdirSync, existsSync, lstatSync, writeFileSync } from 'node:fs'
import { dirname,join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
// A client must still be able to start RepoCue after the npx cache is removed.
const payload = [
  'package.json','LICENSE','bin/repocue.js','bin/setup-chat.js','bin/setup-hook.js',
  'src/scan.js','src/hook.js','src/mcp.js','src/rules.js','src/decision.js',
  'src/dialog.ps1','src/chat.js','src/setup.js','src/runtime.js',
  'examples/demo.js','skills/repocue/SKILL.md'
]

export function runtime(home) {
  const hash=createHash('sha256')
  const entries=payload.map(path=>{
    const data=readFileSync(join(root,path))
    hash.update(path).update('\0').update(data)
    return {path,data}
  })
  const dest=join(home,'repocue-'+hash.digest('hex').slice(0,16))
  function install(){
    mkdirSync(home,{recursive:true,mode:0o700})
    for (const d of ['', 'src','bin','examples','skills','skills/repocue']){
      const path=join(dest,d)
      if(!existsSync(path)) mkdirSync(path,{mode:0o700})
      if(!lstatSync(path).isDirectory()) throw Error('Unsafe runtime directory: '+path)
    }
    for (const {path,data} of entries){
      const target=join(dest,path)
      if(!existsSync(target)) writeFileSync(target,data,{flag:'wx',mode:0o600})
      if(!lstatSync(target).isFile() || !readFileSync(target).equals(data)) throw Error('Runtime verification failed: '+path)
    }
  }
  return {dest,install}
}
