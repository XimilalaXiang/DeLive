import fs from 'fs'
import path from 'path'
import crypto from 'crypto'

const args = process.argv.slice(2)
if (args.length === 0) {
  console.error('Usage: node scripts/generate-checksums.mjs <file-or-dir>...')
  process.exit(1)
}

const extensions = new Set(['.exe', '.dmg', '.zip', '.AppImage', '.deb'])
const files = []

function walk(target) {
  const stat = fs.statSync(target)
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(target)) walk(path.join(target, name))
    return
  }
  if (extensions.has(path.extname(target))) files.push(target)
}

for (const target of args) walk(target)

function sha256(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256')
    const stream = fs.createReadStream(file)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('end', () => resolve(hash.digest('hex')))
    stream.on('error', reject)
  })
}

const lines = []
for (const file of files.sort((a, b) => a.localeCompare(b))) {
  lines.push(`${await sha256(file)}  ${path.basename(file)}`)
}
process.stdout.write(`${lines.join('\n')}\n`)
