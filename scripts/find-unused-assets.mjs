import fs from 'fs'
import path from 'path'

const roots = ['.']
const textExtensions = new Set(['.md', '.mdx', '.ts', '.tsx', '.html', '.vue', '.js', '.json', '.yml', '.yaml', '.mts'])
const ignored = new Set(['node_modules', '.git', 'assets', 'dist', 'dist-electron', 'release', 'coverage'])

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(p, out)
    else if (textExtensions.has(path.extname(entry.name))) out.push(p)
  }
}

const texts = []
for (const root of roots) {
  const files = []
  walk(root, files)
  for (const file of files) {
    try { texts.push(fs.readFileSync(file, 'utf8')) } catch { /* ignore */ }
  }
}
const blob = texts.join('\n')

const assets = fs.readdirSync('assets').filter((name) => fs.statSync(path.join('assets', name)).isFile())
const unused = assets.filter((name) => !blob.includes(name))
const used = assets.length - unused.length

console.log(`Assets: ${assets.length}, referenced: ${used}, unreferenced: ${unused.length}`)
for (const name of unused) console.log(`  assets/${name}`)
