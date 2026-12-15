import fs from 'fs'
import path from 'path'
import crypto from 'crypto'

const cwd = process.cwd()
const pkg = JSON.parse(fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'))
const version = pkg.version
const changelog = fs.readFileSync(path.join(cwd, 'CHANGELOG.md'), 'utf8')
const errors = []

if (!changelog.includes(`[${version}]`)) {
  errors.push(`CHANGELOG.md has no [${version}] section`)
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(file, out)
    else out.push(file)
  }
  return out
}

const platformDirs = ['release-win', 'release-mac', 'release-linux']
const allFiles = platformDirs.flatMap((dir) => walk(path.join(cwd, dir)))

const expect = {
  'release-win': /\.exe$/,
  'release-mac': /\.(dmg|zip)$/,
  'release-linux': /\.(AppImage|deb)$/,
}
for (const [dir, pattern] of Object.entries(expect)) {
  const files = allFiles.filter((file) => file.startsWith(path.join(cwd, dir) + path.sep))
  if (fs.existsSync(path.join(cwd, dir)) && !files.some((file) => pattern.test(file))) {
    errors.push(`${dir} has no matching release artifact`)
  }
}

if (process.argv.includes('--checksums')) {
  const sumPath = path.join(cwd, 'SHA256SUMS')
  if (!fs.existsSync(sumPath)) {
    errors.push('SHA256SUMS is missing')
  } else {
    const byName = new Map(allFiles.map((file) => [path.basename(file), file]))
    for (const line of fs.readFileSync(sumPath, 'utf8').trim().split(/\r?\n/)) {
      if (!line.trim()) continue
      const match = line.match(/^([a-f0-9]{64})\s+(.+)$/)
      if (!match) {
        errors.push(`Malformed SHA256SUMS line: ${line}`)
        continue
      }
      const [, expected, name] = match
      const file = byName.get(path.basename(name))
      if (!file) {
        errors.push(`Checksum target not found: ${name}`)
        continue
      }
      const actual = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
      if (actual !== expected) errors.push(`Checksum mismatch: ${name}`)
    }
  }
}

if (errors.length > 0) {
  console.error(`Release verification failed for v${version}:`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}

console.log(`Release verification OK for v${version} (${allFiles.length} artifacts checked)`)
