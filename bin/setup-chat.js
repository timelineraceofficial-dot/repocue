#!/usr/bin/env node
// Generate a project setup without mutating an existing configuration.
import { readFileSync, existsSync, realpathSync, mkdirSync, writeFileSync, lstatSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const {values,positionals}=parseArgs({options:{
  project:{type:'string'},runtime:{type:'string'},install:{type:'boolean'},help:{type:'boolean'}
},allowPositionals:true})
const clients = {
  codex:['.codex/config.toml','AGENTS.md'],
  claude:['.mcp.json','CLAUDE.md'],
  cursor:['.cursor/mcp.json','.cursor/rules/repocue.mdc'],
  gemini:['.gemini/settings.json','GEMINI.md'],
  vscode:['.vscode/mcp.json','.github/copilot-instructions.md'],
  generic:['mcp.json','AGENTS.md']
}
const client=positionals[0]
if (values.help || positionals.length!==1 || !Object.hasOwn(clients,client)) {
  console.log('node bin/setup-chat.js '+Object.keys(clients).join('|')+' [--project DIR --install]\nWithout --install, prints the server config and chat rule for manual merging.')
  process.exit(values.help?0:1)
}
const base=dirname(dirname(fileURLToPath(import.meta.url)))
const program=join(values.runtime??base,'bin','repocue.js')
const server={command:process.execPath,args:[program,'mcp']}
const [configPath,rulePath]=clients[client]
const json = client==='vscode' ? {servers:{repocue:{type:'stdio',...server}}} : {mcpServers:{repocue:server}}
const config=client==='codex' ?
  '[mcp_servers.repocue]\ncommand = '+JSON.stringify(server.command)+'\nargs = '+JSON.stringify(server.args)+'\n' :
  JSON.stringify(json,null,2)+'\n'
const body=readFileSync(join(base,'skills','repocue','SKILL.md'),'utf8').split(/^---\s*$/m).at(-1).trim()+'\n'
const rule=client==='cursor'?'---\ndescription: Review GitHub setup requests with RepoCue\nalwaysApply: true\n---\n'+body:body
const files=[[configPath,config],[rulePath,rule]]
if (!values.install) {
  for(const [path,text] of files) console.log('--- '+path+' ---\n'+text)
} else {
  if (!values.project || client==='generic') throw Error('Choose a known client and specify --project DIR. Generic mode is preview only.')
  const root=realpathSync(values.project)
  for(const [name] of files) {
    const target=join(root,name)
    if (existsSync(target)) throw Error('File already exists: '+name+'. Preview and merge manually.')
    let dir=dirname(target)
    while (relative(root,dir)) {
      if (existsSync(dir) && (lstatSync(dir).isSymbolicLink() || !lstatSync(dir).isDirectory()))
        throw Error('Expected a regular directory: '+dir)
      dir=dirname(dir)
    }
  }
  for(const [name,text] of files) {
    const file=join(root,name)
    mkdirSync(dirname(file),{recursive:true})
    writeFileSync(file,text,{flag:'wx',mode:0o600})
    console.log('Created '+file)
  }
  console.log('Review the local server path, enable RepoCue in your client and start a new chat.')
}
