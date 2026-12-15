import fs from 'fs'
import path from 'path'

function walk(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(file))
    else if (file.endsWith('.ts')) out.push(file)
  }
  return out
}

const violations = []
for (const file of walk('electron')) {
  const source = fs.readFileSync(file, 'utf8')
  const matches = [...source.matchAll(/ipcMain\.(?:handle|on)\(/g)]
  matches.forEach((match, index) => {
    const end = index + 1 < matches.length ? matches[index + 1].index : source.length
    const block = source.slice(match.index, end)
    if (!/assertTrustedSender|isTrustedSender/.test(block)) {
      violations.push(`${file}:${source.slice(0, match.index).split('\n').length}`)
    }
  })
}

if (violations.length > 0) {
  console.error(`IPC handlers missing trusted-sender checks:\n${violations.join('\n')}`)
  process.exit(1)
}
console.log('IPC sender checks: OK')
