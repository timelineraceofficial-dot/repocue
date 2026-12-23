import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import { execFileSync } from 'node:child_process'
import { dirname,join } from 'node:path'
import { homedir } from 'node:os'
import { realpathSync,statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runtime } from './runtime.js'

const clients={codex:'Codex',claude:'Claude Code',cursor:'Cursor',gemini:'Gemini CLI',vscode:'VS Code',generic:'Other MCP client (print configuration)'}
const modes={chat:'Chat review in this workspace',hook:'Codex user hook only',dialog:'Codex user hook with a Windows dialog',both:'Chat review and the Windows dialog'}
const help=[
  'repocue setup [--client codex|claude|cursor|gemini|vscode|generic]',
  '              [--project DIR] [--mode chat|hook|dialog|both] [--dry-run | --yes]',
  'Default: chat only. Hooks are opt-in for Codex. Windows dialogs require Windows.',
  'Run interactively for a guided setup. Non-interactive use requires --client.',
  'Preview with --dry-run. Use --yes to write. Existing project files stay intact.'
].join('\n')

export async function setup(args){
  const str={type:'string'}, flag={type:'boolean'}
  const {values:o}=parseArgs({args,options:{client:str,mode:str,project:str,yes:flag,'dry-run':flag,help:flag}})
  if (o.help) return console.log(help)
  if (o.yes && o['dry-run']) throw Error('Choose --yes or --dry-run.')
  const tty=process.stdin.isTTY && process.stdout.isTTY
  const ui=tty ? createInterface({input:process.stdin,output:process.stdout}) : null
  async function choose(title,list){
    if(!ui) throw Error(help)
    const keys=Object.keys(list)
    console.log('\n'+title)
    keys.forEach((k,i)=>console.log('  '+(i+1)+'  '+list[k]))
    const answer=(await ui.question('Choice [1] ')).trim() || '1'
    const key=keys[Number(answer)-1] ?? answer
    if(!Object.hasOwn(list,key)) throw Error('Invalid choice. No changes made.')
    return key
  }
  try {
    console.log('\nRepoCue  /  Agent setup')
    if (!o.client && o.yes) throw Error('Specify --client with --yes.')
    const client=o.client??await choose('Choose an agent',clients)
    if(!Object.hasOwn(clients,client)) throw Error('Unknown agent. See setup --help.')
    const available=client==='codex' ? (process.platform==='win32'?modes:{chat:modes.chat,hook:modes.hook}) : {chat:modes.chat}
    const mode=o.mode??(!o.client && client==='codex'?await choose('Choose a mode',available):'chat')
    if(!Object.hasOwn(available,mode)) throw Error('Unsupported mode for this client or OS.')
    const chat=mode==='chat'||mode==='both'
    const hook=mode!=='chat'
    const folder=realpathSync(o.project??process.cwd())
    if(!statSync(folder).isDirectory()) throw Error('Choose a project directory.')
    const root=dirname(dirname(fileURLToPath(import.meta.url)))
    const copy=runtime(join(homedir(),'.repocue'))
    const hookFlags=['dialog','both'].includes(mode)?['--interactive']:[]
    const run=(file,params)=>{
      try {
        return execFileSync(process.execPath,[join(root,'bin',file),...params],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']})
      } catch (e) {
        const reason=e.stderr?.split('\n').find(line=>line.startsWith('Error:')) || 'Setup failed. Check permissions and existing configuration.'
        throw Error(reason)
      }
    }
    const chatFlags=[client,'--project',folder,'--runtime',copy.dest]
    console.log('\n'+clients[client]+'  /  '+modes[mode])
    if (chat) console.log('Workspace: '+JSON.stringify(folder)+'\nRuntime: '+JSON.stringify(copy.dest))
    if (hook) console.log('The hook applies to your Codex user account. Review and trust it separately.')
    if (!o.yes || client==='generic'){
      if (chat) console.log(run('setup-chat.js',chatFlags))
      if (hook) console.log(run('setup-hook.js',hookFlags))
      if(o['dry-run']||(!tty&&!o.yes)) return console.log('Preview only. No files written.')
    }
    if (!o.yes && !/^y(es)?$/i.test((await ui.question('Apply this setup? [y/N] ')).trim())) return console.log('Cancelled.')
    if (hook && o.yes) run('setup-hook.js',hookFlags)
    if (chat){
      copy.install()
      if (client==='generic') return console.log('Runtime installed. Merge the printed snippets into your client.')
      console.log(run('setup-chat.js',[...chatFlags,'--install']).trim())
    }
    if (hook) console.log(run('setup-hook.js',[...hookFlags,'--install']).trim())
    console.log('\nOpen a new chat. Try: Review a GitHub repo with RepoCue before installing it.')
  } finally {ui?.close()}
}
