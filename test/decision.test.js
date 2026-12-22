import test from 'node:test'
import assert from 'node:assert/strict'
import { hook } from '../src/hook.js'
import { decide } from '../src/decision.js'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const event = {tool_name:'Bash',tool_input:{command:'npm install demo --token=SECRET'},cwd:'sample'}
const sample = {hookSpecificOutput:{hookEventName:'PreToolUse',additionalContext:'RepoCue REVIEW | local directory | 1 file\nREVIEW package.json:4 [lifecycle] example'}}
const block = {hookSpecificOutput:{hookEventName:'PreToolUse',permissionDecision:'deny',permissionDecisionReason:'RepoCue BLOCK | blocked'}}

test('continue preserves native permissions and does not pass raw commands to UI',async()=>{
  let displayed
  const result=await decide(event,sample,m=>{displayed=m; return 'continue'})
  assert.equal(result,sample)
  assert.equal(displayed.status,'REVIEW')
  assert.match(displayed.target,/demo/)
  assert.match(displayed.details,/skrip otomatis/)
  assert.ok(!JSON.stringify(displayed).includes('SECRET'))
})
test('alternative selection cancels and requests comparison',async()=>{
  const r=await decide(event,sample,()=> 'alternatives')
  assert.equal(r.hookSpecificOutput.permissionDecision,'deny')
  assert.match(r.hookSpecificOutput.permissionDecisionReason,/alternatives/)
})
test('blocked setup cannot be approved in the prompt',async()=>{
  const r=await decide(event,block,()=> 'continue')
  assert.equal(r.hookSpecificOutput.permissionDecision,'deny')
})
test('close, timeout, UI failure and unexpected answers stop the action',async()=>{
  for(const prompt of [()=> 'cancel',()=>undefined,()=>{throw Error()},()=> 'other']){
    const r=await decide(event,sample,prompt)
    assert.equal(r.hookSpecificOutput.permissionDecision,'deny')
  }
})
test('no prompt for unrelated commands',async()=>{
  const result=await hook({tool_name:'Bash',tool_input:{command:'git status'}})
  let shown=false
  assert.deepEqual(await decide(event,result,()=>{shown=true}),{})
  assert.equal(shown,false)
})
test('Windows dialog loads and emits all three choices without running commands',{skip:process.platform!=='win32'},()=>{
  const script=readFileSync(new URL('../src/dialog.ps1',import.meta.url),'utf8')
  for(const [button,expected] of [['Proceed','continue'],['Other','alternatives'],['Cancel','cancel']]){
    const ui=script.replace('$timer.Start()',[
      '$window.ShowInTaskbar=$false',
      '$window.Opacity=0',
      '$window.ShowActivated=$false',
      '$window.Add_ContentRendered({',
      "  $window.FindName('"+button+"').RaiseEvent([Windows.RoutedEventArgs]::new([Windows.Controls.Button]::ClickEvent))",
      '})',
      '$timer.Start()'
    ].join('\n'))
    const output=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-STA','-Command',ui],{
      windowsHide:true,encoding:'utf8',timeout:12000,input:JSON.stringify({status:'REVIEW',summary:'Example',details:'Fixture',target:'test',action:'test'})
    })
    assert.equal(output.trim(),expected)
  }
})
