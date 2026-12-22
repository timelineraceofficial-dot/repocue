import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { rpc } from '../src/mcp.js'

const request=(method,params)=>({id:1,jsonrpc:'2.0',method,params})
const review=(options={},report={})=>rpc(request('tools/call',{name:'inspect_github',arguments:{repo:'demo/app',...options}}),
  async()=>({schema:1,source:{repo:'demo/app',sha:'a'.repeat(40)},status:'NO_FLAGS',files:{'package.json':'example'},findings:[],gaps:[],...report}))
test('initialization exposes guidance and an optional user prompt',async()=>{
  const result=(await rpc(request('initialize'))).result
  assert.ok(result.capabilities.prompts && result.instructions.includes('inspect_github'))
  const name=(await rpc(request('prompts/list'))).result.prompts[0].name
  const prompt=repo=>rpc(request('prompts/get',{name,arguments:{repo}}))
  assert.ok((await prompt('demo/app')).result.messages[0].content.text.includes('demo/app'))
  assert.equal((await prompt('demo/app\nextra')).error.code,-32602)
})
test('Indonesian chat and machine choices agree on requested action and commit',async()=>{
  const {result}=await review({language:'id',operation:'install_run'})
  const {decision}=result.structuredContent
  assert.equal(decision.state,'awaiting_user')
  assert.equal(decision.sha,'a'.repeat(40))
  assert.equal(decision.operation,'install_run')
  assert.deepEqual(decision.choices.map(c=>c.action),['proceed','cancel','alternatives'])
  for(const c of decision.choices) assert.ok(result.content[0].text.includes(c.number+'. '+c.label))
  assert.match(result.content[0].text,/Instal dan jalankan/)
})
test('blocking findings and incomplete checks remove the proceed option',async()=>{
  const r=await review({},{status:'BLOCK',findings:[{rule:'remote',path:'setup.py',line:1,message:'Review',level:'block'}]})
  assert.deepEqual(r.result.structuredContent.decision.choices.map(c=>c.action),['cancel','alternatives'])
  const partial=await review({},{status:'REVIEW',gaps:['Limit']})
  assert.equal(partial.result.structuredContent.decision.choices[0].action,'retry')
  const failed=await rpc(request('tools/call',{name:'inspect_github',arguments:{repo:'demo/app'}}),async()=>{throw Error('sensitive')})
  assert.ok(failed.result.isError)
  assert.equal(failed.result.structuredContent.decision.sha,null)
  assert.ok(!JSON.stringify(failed).includes('sensitive'))
  assert.ok(!failed.result.structuredContent.decision.choices.some(c=>c.action==='proceed'))
})
test('tool does not accept approval or shell arguments',async()=>{
  for(const param of [{operation:'exec'},{language:'xx'},{approved:true},{command:'echo'}])
    assert.equal((await review(param)).error.code,-32602)
})
test('rate-limited GitHub requests advise a retry without implying approval',async()=>{
  const requestLimit=request('tools/call',{name:'inspect_github',arguments:{repo:'demo/app',language:'id'}})
  const response=await rpc(requestLimit,async()=>{throw Object.assign(Error('private'),{code:'GITHUB_RATE_LIMIT',retryAt:'2026-12-22T12:23:39.000Z'})})
  assert.match(response.result.content[0].text,/Kuota API GitHub habis.*12:23:39/)
  assert.equal(response.result.structuredContent.decision.choices[0].action,'retry')
})
function project(t){
  const path=mkdtempSync(join(tmpdir(),'repocue-chat-'))
  t.after(()=>rmSync(path,{recursive:true,force:true}))
  return path
}
function setup(client,path,...args){
  return spawnSync(process.execPath,['bin/setup-chat.js',client,'--project',path,...args],{encoding:'utf8'})
}
for(const [client,config,policy] of [
  ['claude','.mcp.json','CLAUDE.md'],['cursor','.cursor/mcp.json','.cursor/rules/repocue.mdc'],
  ['gemini','.gemini/settings.json','GEMINI.md'],['vscode','.vscode/mcp.json','.github/copilot-instructions.md'],
  ['codex','.codex/config.toml','AGENTS.md']
]) test('setup for '+client+' previews first and preserves existing files',t=>{
  const path=project(t)
  assert.equal(setup(client,path).status,0)
  assert.ok(!existsSync(join(path,config)))
  const r=setup(client,path,'--install')
  assert.equal(r.status,0,r.stderr)
  const contents=readFileSync(join(path,config),'utf8')
  if (client==='codex') assert.match(contents,/\[mcp_servers\.repocue\]/)
  else {
    const json=JSON.parse(contents)
    assert.equal((json.servers||json.mcpServers).repocue.args[1],'mcp')
  }
  assert.match(readFileSync(join(path,policy),'utf8'),/inspect_github/)
  assert.ok(!existsSync(join(path,'.codex','hooks.json')))
  assert.notEqual(setup(client,path,'--install').status,0)
})
test('existing user policy prevents partial config writes',t=>{
  const path=project(t)
  writeFileSync(join(path,'AGENTS.md'),'existing')
  assert.notEqual(setup('codex',path,'--install').status,0)
  assert.equal(readFileSync(join(path,'AGENTS.md'),'utf8'),'existing')
  assert.ok(!existsSync(join(path,'.codex','config.toml')))
})
