#!/usr/bin/env node
import { readFile,writeFile } from 'node:fs/promises'
import { remote,local,compare,format } from '../src/scan.js'
import { hook } from '../src/hook.js'
import { decide } from '../src/decision.js'
import { serve } from '../src/mcp.js'
import { parseArgs } from 'node:util'

const help = [
  'RepoCue 0.2.0 | Node.js 22.14+',
  '  scan OWNER/REPO [--ref SHA] [--save FILE] [--json]',
  '  check [DIRECTORY] [--against FILE] [--json]',
  '  mcp     Start a read-only stdio MCP server',
  '  hook [--interactive]   Read a Codex PreToolUse event on stdin',
  'Exit codes: 0 no flags, 1 review, 2 block, 3 error.'
].join('\n')

async function run([action,...args]) {
  if (!action || ['help','--help','-h'].includes(action)) return console.log(help)
  if (action==='mcp') return serve()
  if (action==='hook') {
    let input=''
    for await (const chunk of process.stdin.setEncoding('utf8')) input+=chunk
    const event = JSON.parse(input)
    const result = await hook(event)
    console.log(JSON.stringify(args.includes('--interactive') ? await decide(event,result) : result))
    return
  }
  if (!['scan','check'].includes(action)) throw Error(help)
  const str = {type:'string'}
  const options = {json:{type:'boolean'},...(action==='scan'?{ref:str,save:str}:{against:str})}
  const {values,positionals} = parseArgs({args,options,allowPositionals:true})
  if (positionals.length>1 || (action==='scan'&&!positionals.length)) throw Error(help)
  let report = action==='scan'?await remote(positionals[0],values.ref):await local(positionals[0]??'.')
  if (values.against) report=compare(report,JSON.parse(await readFile(values.against,'utf8')))
  const json=JSON.stringify(report,null,2)
  if (values.save) await writeFile(values.save,json+'\n',{flag:'wx',mode:0o600})
  console.log(values.json ? json : format(report))
  process.exitCode = {NO_FLAGS:0,REVIEW:1,BLOCK:2}[report.status]
}

run(process.argv.slice(2)).catch(e=>{
  console.error('RepoCue: '+JSON.stringify(e.message)+' (inspection incomplete)')
  process.exitCode=3
})
