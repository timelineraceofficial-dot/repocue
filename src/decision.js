import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const summaries = {
  NO_FLAGS: 'Tidak ada tanda risiko pada file yang diperiksa.',
  REVIEW: 'Periksa temuan dan batas pemeriksaan sebelum melanjutkan.',
  BLOCK: 'Perintah dihentikan. Periksa risikonya sebelum mencoba lagi.'
}

export const reasons = {
  lifecycle:'npm dapat menjalankan skrip otomatis saat instalasi.',
  remote:'Perintah mengunduh kode dan langsung menjalankannya.',
  privileged:'Proses meminta hak akses yang lebih tinggi.',
  source:'Periksa sumber dependensi dan versi yang digunakan.',
  registry:'Proyek mengubah registry atau shell untuk menjalankan skrip.',
  agent:'Periksa perintah alat atau hook agen sebelum menyetujuinya.',
  floating:'Versi alat belum dikunci secara jelas.',
  editor:'Membuka proyek atau kontainer dapat menjalankan tugas otomatis.',
  build:'Proses build atau skrip penyiapan dapat menjalankan kode.',
  submodule:'Periksa repo submodul secara terpisah.',
  invalid:'File konfigurasi tidak dapat dibaca dengan andal.',
  control:'Ada karakter pengubah arah teks yang tersembunyi.'
}

function localize(text) {
  return text.split('\n').filter(line=>!line.includes('Report the result to the user.')).map(line=>{
    const match=line.match(/^(REVIEW|BLOCK) (.+:\d+) \[([a-z]+)\] /)
    if (match && Object.hasOwn(reasons,match[3])) return match[2]+'\n'+reasons[match[3]]
    if (line.startsWith('Limited static checks')) return 'Kode target tidak dijalankan. Dependensi tambahan belum diverifikasi.'
    if (line.startsWith('RepoCue REVIEW: tell')) {
      if (line.includes('Package runner')) return 'Paket dari registry belum diperiksa. Verifikasi sumber dan versinya.'
      if (line.includes('Install directory')) return 'Folder instalasi belum dapat dipastikan. Periksa folder tujuan terlebih dahulu.'
      if (line.includes('Unsupported clone')) return 'URL atau opsi clone belum didukung. Periksa repo secara manual.'
      return 'Pemeriksaan gagal. Keamanan belum dapat dinilai.'
    }
    if (line.startsWith('RepoCue: split')) return 'Pisahkan perintah unduh dan instalasi agar file lokal dapat diperiksa.'
    if (line.startsWith('GAP ')) return 'Belum diperiksa sepenuhnya: '+line.slice(4)
    return line.replace('local directory','folder lokal').replace(/ files?$/, ' file')
  }).join('\n\n')
}

export function showDialog(model) {
  if (process.platform !== 'win32') return Promise.resolve('cancel')
  const shell = join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const script = readFileSync(new URL('./dialog.ps1',import.meta.url),'utf8')
  // Only the fixed UI source is executable. Repository-derived data travels over stdin.
  return new Promise(resolve=>{
    const child = execFile(shell,['-NoProfile','-NonInteractive','-STA','-Command',script],
      {timeout:100000,windowsHide:true,maxBuffer:16384},(error,out)=>{
        resolve(error?'cancel':out.trim())
      })
    child.stdin.on('error',()=>resolve('cancel'))
    child.stdin.end(JSON.stringify(model))
  })
}

export async function decide(event, result, prompt=showDialog) {
  const out = result.hookSpecificOutput
  if (!out) return result
  const text = out.permissionDecisionReason || out.additionalContext
  const locked = out.permissionDecision === 'deny'
  const status = locked ? 'BLOCK' : text.startsWith('RepoCue NO_FLAGS') ? 'NO_FLAGS' : 'REVIEW'
  const cmd = event.tool_input.command
  const isClone = /\b(?:git(?:\.exe)?|gh repo)\s+clone\b/i.test(cmd)
  const target = isClone ? (text.match(/\| ([\w.-]+\/[\w.-]+) @ /)?.[1] || 'GitHub') :
    (event.tool_input.cwd || event.cwd || 'Folder tidak diketahui')
  const details = localize(text)
  const pkg = cmd.match(/\b(?:npm|pnpm|yarn|bun|pip3?)\s+(?:install|i|add)\s+(@?[\w.-]+(?:\/[\w.-]+)?(?:@[\w.-]+)?)(?=\s|$)/i)?.[1]
  const model = {
    status, summary:summaries[status], locked, isClone,
    target:((pkg?pkg+'   |   ':'')+target).replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'?').slice(0,180),
    details:details.slice(0,6000),
    // Do not display arbitrary shell content or arguments containing credentials.
    action: (cmd.match(/\b(?:git(?:\.exe)?\s+clone|gh\s+repo\s+clone|(?:npm|pnpm|yarn|bun)(?:\.cmd)?\s+(?:ci|install|add|i)|pip3?\s+install|uv\s+sync|npx|uvx|bunx|pnpm\s+dlx)\b/i)?.[0] || 'Setup').replace(/\s+/g,' ')
  }
  let choice
  try { choice = await prompt(model) } catch { choice = 'cancel' }
  if (choice === 'continue' && !locked) return result
  const reason = choice === 'alternatives'
    ? 'User requested alternatives. Stop this command. Find comparable alternatives using public documentation, compare maintenance and risks, and wait for user selection. Do not install or clone anything.'
    : 'Cancelled or no response. Stop here. Do not retry or use another installation method without a new user request.'
  return {hookSpecificOutput:{hookEventName:'PreToolUse',permissionDecision:'deny',permissionDecisionReason:'RepoCue: '+reason+'\n'+text}}
}
