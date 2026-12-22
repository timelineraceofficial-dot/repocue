import { createHash } from 'node:crypto'
import { readdir, lstat, open, realpath } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { inspect, selected } from './rules.js'

const maxFiles = 50, maxBytes = 128 * 1024, maxEntries = 12000
const excluded = /(^|\/)(?:\.git|node_modules|\.venv|__pycache__)(\/|$)/
const simple = s => /^[a-zA-Z0-9_.@ +()/-]+$/.test(s) && !/(^|\/)\.{1,2}(\/|$)/.test(s)
export function repoId(input) {
  if (typeof input !== 'string') throw Error('Expected a GitHub repository.')
  const id = input.replace(/^https:\/\/github\.com\//i, '').replace(/\/$/, '').replace(/\.git$/i, '')
  if (!/^[\w-]{1,39}\/[\w.-]{1,100}$/.test(id) || !simple(id)) throw Error('Use owner/repo or a public https://github.com/owner/repo URL.')
  return id
}

async function download(url, limit, signal) {
  const res = await fetch(url, {signal, redirect:'error', headers:{'User-Agent':'RepoCue/0.3'}})
  if (!res.ok || !res.body || Number(res.headers.get('content-length')) > limit) {
    await res.body?.cancel()
    if ([403,429].includes(res.status) && res.headers.get('x-ratelimit-remaining')==='0') {
      const reset=res.headers.get('x-ratelimit-reset')
      const retryAt=/^\d{10}$/.test(reset) ? new Date(Number(reset)*1000).toISOString() : null
      throw Object.assign(Error('GitHub API rate limit reached.'+(retryAt?' Retry after '+retryAt:'')),{code:'GITHUB_RATE_LIMIT',retryAt})
    }
    throw Error('GitHub response unavailable or oversized (HTTP '+res.status+').')
  }
  const chunks = []
  let total = 0
  for await (const part of res.body) {
    total += part.length
    if (total > limit) throw Error('Response exceeds size limit.')
    chunks.push(part)
  }
  return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))
}

export async function remote(input, ref='HEAD', get=download) {
  const id = repoId(input)
  if (typeof ref !== 'string' || !/^(?:HEAD|[a-f0-9]{40})$/i.test(ref)) throw Error('Use HEAD or a full commit SHA.')
  const api = 'https://api.github.com/repos/'+id
  const signal = AbortSignal.timeout(14000)
  const metadata = async endpoint => JSON.parse(await get(api+endpoint, 5*1024*1024, signal))
  const commit = await metadata('/commits/'+ref)
  const sha = commit.sha, tree = commit.commit?.tree?.sha
  if (![sha,tree].every(s => /^[0-9a-f]{40}$/.test(s)) || (ref !== 'HEAD' && sha !== ref.toLowerCase())) throw Error('Unexpected GitHub revision.')
  const index = await metadata('/git/trees/'+tree+'?recursive=1')
  if (!Array.isArray(index.tree) || index.sha !== tree) throw Error('Invalid GitHub tree.')
  const gaps = []
  if (index.truncated || index.tree.length > maxEntries) gaps.push('Repository tree incomplete or too large.')
  const files = []
  for (const item of index.tree.slice(0,maxEntries)) {
    if (!selected.test(item.path) || excluded.test(item.path) || item.type === 'tree') continue
    if (!['100644','100755'].includes(item.mode) || item.size > maxBytes || !simple(item.path)) {
      gaps.push('Skipped unsupported path, link or oversized file.')
      continue
    }
    files.push(item.path)
  }
  return analyze({repo:id, sha}, files, gaps, path => get(
    'https://raw.githubusercontent.com/'+id+'/'+sha+'/'+path.split('/').map(encodeURIComponent).join('/'), maxBytes, signal))
}

export async function local(dir) {
  const root = await realpath(resolve(dir))
  const files = [], gaps = []
  let count = 0
  async function visit(prefix, depth) {
    if (depth > 15) { gaps.push('Directory nesting limit reached.'); return }
    const entries = await readdir(join(root,prefix), {withFileTypes:true})
    for (const entry of entries) {
      if (++count > maxEntries) return
      const path = prefix + entry.name
      if (excluded.test(path)) continue
      if (entry.isSymbolicLink()) { gaps.push('Skipped a symbolic link.'); continue }
      if (entry.isDirectory()) await visit(path+'/', depth+1)
      else if (selected.test(path)) {
        if (entry.isFile() && simple(path)) files.push(path)
        else gaps.push('Unsupported file or path.')
      }
    }
  }
  await visit('',0)
  if (count > maxEntries) gaps.push('Directory entry limit reached.')
  return analyze({local:true}, files, gaps, async path => {
    const file = join(root,path)
    if (await realpath(file) !== file || !(await lstat(file)).isFile()) throw Error()
    const handle = await open(file,'r')
    try {
      const bytes = Buffer.alloc(maxBytes+1)
      const { bytesRead } = await handle.read(bytes)
      if (bytesRead > maxBytes || (await handle.stat()).size !== bytesRead) throw Error()
      return new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,bytesRead))
    } finally { await handle.close() }
  })
}

async function analyze(source, paths, gaps, read) {
  if (paths.length > maxFiles) gaps.push('More than 50 selected files.')
  const queue = paths.sort().slice(0,maxFiles)
  const records = []
  async function worker() {
    while (queue.length) {
      const path = queue.shift()
      try {
        const data = (await read(path)).replace(/\r\n/g,'\n')
        if (data.includes('\0')) throw Error()
        const digest = createHash('sha256').update(data).digest('hex')
        records.push({path,digest,issues:inspect(path,data)})
      } catch { gaps.push('Could not inspect '+path) }
    }
  }
  await Promise.all(Array.from({length:4},worker))
  records.sort((a,b) => a.path.localeCompare(b.path,'en'))
  if (!records.length) gaps.push('No supported files inspected.')
  const findings = records.flatMap(r=>r.issues)
  const status = findings.some(f=>f.level==='block') ? 'BLOCK' : findings.length || gaps.length ? 'REVIEW' : 'NO_FLAGS'
  return {schema:1,source,status,files:Object.fromEntries(records.map(r=>[r.path,r.digest])),findings,gaps:[...new Set(gaps)].sort()}
}

export function compare(report, receipt) {
  if (receipt?.schema !== 1 || !receipt.files || !receipt.source?.sha || !Array.isArray(receipt.gaps)) throw Error('Expected a remote RepoCue receipt.')
  const changes = Object.keys(report.files).filter(k=>receipt.files[k] !== report.files[k])
  const removed = Object.keys(receipt.files).filter(k=>!Object.hasOwn(report.files,k)).length
  if (receipt.gaps.length) report.gaps.push('Remote inspection was incomplete.')
  if (removed || changes.length) report.gaps.push('Manifest drift: '+changes.length+' new/changed, '+removed+' removed.')
  if (report.gaps.length && report.status==='NO_FLAGS') report.status='REVIEW'
  return {...report, changes, removed}
}

export function format(report) {
  const {source,status,files,findings,gaps} = report
  const title = source.repo ? source.repo+' @ '+source.sha : 'local directory'
  const count = Object.keys(files).length
  const lines = ['RepoCue '+status+' | '+title+' | '+count+(count===1?' file':' files')]
  for (const f of findings.slice(0,10)) lines.push(f.level.toUpperCase()+' '+f.path+':'+f.line+' ['+f.rule+'] '+f.message)
  if (findings.length>10) lines.push('More findings: '+(findings.length-10))
  for (const gap of gaps.slice(0,5)) lines.push('GAP '+gap)
  if (report.changes?.length) lines.push('Changed: '+report.changes.slice(0,5).join(', '))
  lines.push('Limited static checks only. No code executed. No assurance of safety.')
  return lines.join('\n')
}
