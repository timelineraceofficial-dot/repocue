import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'RepoCue wizard '))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const env={...process.env,HOME:dir,USERPROFILE:dir,CODEX_HOME:join(dir,'.codex')}
  const run=(...args)=>spawnSync(process.execPath,['bin/repocue.js','setup','--project',dir,...args],{env,encoding:'utf8'})
  return {dir,run}
}

test('unattended setup defaults to preview and does not edit configuration',t=>{
  const {dir,run}=fixture(t)
  assert.match(run('--client','claude').stdout,/Preview only/)
  assert.ok(!existsSync(join(dir,'.repocue')))
  assert.ok(!existsSync(join(dir,'.mcp.json')))
  assert.notEqual(run('--yes').status,0)
  assert.notEqual(run('--client','cursor','--mode','hook','--yes').status,0)
})
test('one command installs a standalone server that survives npx cache cleanup',t=>{
  const {dir,run}=fixture(t)
  const r=run('--client','claude','--yes')
  assert.equal(r.status,0,r.stderr)
  const {command,args}=JSON.parse(readFileSync(join(dir,'.mcp.json'))).mcpServers.repocue
  assert.ok(args[0].startsWith(join(dir,'.repocue')))
  const ping=spawnSync(command,args,{cwd:dir,input:'{"jsonrpc":"2.0","method":"tools/list","id":1}\n',encoding:'utf8'})
  assert.equal(ping.status,0,ping.stderr)
  assert.equal(JSON.parse(ping.stdout).result.tools[0].name,'inspect_github')
  assert.ok(!existsSync(join(dir,'.codex','hooks.json')))
  writeFileSync(join(dir,'CLAUDE.md'),'keep me')
  assert.notEqual(run('--client','claude','--yes').status,0)
  assert.equal(readFileSync(join(dir,'CLAUDE.md'),'utf8'),'keep me')
})
test('hook mode installs only a Codex user hook into the test profile',t=>{
  const {dir,run}=fixture(t)
  const r=run('--client','codex','--mode','hook','--yes')
  assert.equal(r.status,0,r.stderr)
  assert.ok(!existsSync(join(dir,'AGENTS.md')))
  const entry=JSON.parse(readFileSync(join(dir,'.codex','hooks.json'))).hooks.PreToolUse[0]
  assert.match(entry.hooks[0].command,/repocue\.js' hook$/)
  assert.equal(run('--client','codex','--mode','hook','--yes').status,0)
})
