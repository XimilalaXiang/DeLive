#!/usr/bin/env node
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')
const fail = (message) => failures.push(message)
const listMarkdown = (relDir) => {
  const dir = path.join(root, relDir)
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const rel = path.join(relDir, entry.name)
    if (entry.isDirectory()) return listMarkdown(rel)
    return entry.name.endsWith('.md') ? [rel] : []
  })
}

const pkg = JSON.parse(read('package.json'))
const version = pkg.version

// 1. Version references in release-facing docs.
const versionFiles = ['docs/.vitepress/config.mts', 'docs/index.md', 'docs/zh/index.md']
for (const file of versionFiles) {
  const text = read(file)
  for (const match of text.matchAll(/\bv(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\b/g)) {
    if (match[1] !== version) fail(`${file}: version v${match[1]} does not match package.json ${version}`)
  }
}
for (const file of ['docs/api/rest.md', 'docs/zh/api/rest.md']) {
  const text = read(file)
  for (const match of text.matchAll(/"version":\s*"([^"]+)"/g)) {
    if (match[1] !== version) fail(`${file}: API example version ${match[1]} does not match package.json ${version}`)
  }
}

// 2. Provider count and provider comparison tables.
const registry = read('frontend/src/providers/registry.ts')
const providerCount = [...registry.matchAll(/providerRegistry\.register\(\{/g)].length
if (providerCount === 0) fail('frontend/src/providers/registry.ts: could not find provider registrations')
const providerClaims = [
  ['README.md', /\b(\d+)\s+ASR\s+[Pp]roviders\b/g],
  ['README_ZH.md', /(\d+)\s*种\s*ASR\s*(?:后端|引擎)/g],
  ['README_ZH.md', /(\d+)\s*种\s*Provider/g],
  ['README_TW.md', /(\d+)\s*種\s*ASR\s*(?:後端|引擎)/g],
  ['README_TW.md', /(\d+)\s*種\s*Provider/g],
  ['README_JA.md', /(\d+)\s*種の\s*ASR\s*プロバイダー/g],
  ['README_JA.md', /(\d+)\s*種のプロバイダー/g],
  ['docs/.vitepress/config.mts', /(\d+)\s+ASR\s+Providers/g],
]
for (const [file, pattern] of providerClaims) {
  const text = read(file)
  for (const match of text.matchAll(pattern)) {
    if (Number(match[1]) !== providerCount) fail(`${file}: provider count ${match[1]} does not match registry (${providerCount})`)
  }
}
for (const file of ['docs/guide/providers.md', 'docs/zh/guide/providers.md']) {
  const lines = read(file).split('\n')
  const header = lines.findIndex((line) => /^\|\s*Provider\s*\|/.test(line))
  if (header < 0) {
    fail(`${file}: provider comparison table not found`)
    continue
  }
  let rows = 0
  for (let i = header + 2; i < lines.length && lines[i].startsWith('|'); i += 1) rows += 1
  if (rows !== providerCount) fail(`${file}: provider table has ${rows} rows, registry has ${providerCount}`)
}

// 3. Numeric test/file counts stay aligned across README and docs.
const markdownFiles = ['README.md', 'README_ZH.md', 'README_TW.md', 'README_JA.md', ...listMarkdown('docs')]
const testCounts = new Set()
const fileCounts = new Set()
const numberPattern = (unit) => new RegExp(`(\\d+)\\s*(?:个|個)?\\s*(?:tests?|测试|測試|テスト|${unit})\\b`, 'g')
for (const file of markdownFiles) {
  const text = read(file)
  for (const match of text.matchAll(numberPattern('test'))) testCounts.add(match[1])
  for (const match of text.matchAll(numberPattern('file'))) fileCounts.add(match[1])
}
if (testCounts.size > 1) fail(`Inconsistent documented test counts: ${[...testCounts].join(', ')}`)
if (fileCounts.size > 1) fail(`Inconsistent documented test-file counts: ${[...fileCounts].join(', ')}`)

// 4. Relative markdown links and image targets must exist.
for (const file of markdownFiles) {
  const text = read(file)
  for (const match of text.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
    const rawTarget = match[1].trim().replace(/^<|>$/g, '')
    if (!rawTarget || /^(?:https?:|mailto:|#|\/)/.test(rawTarget)) continue
    const target = rawTarget.split('#')[0].split('?')[0]
    if (!target) continue
    const resolved = path.resolve(path.dirname(path.join(root, file)), decodeURIComponent(target))
    const exists = fs.existsSync(resolved)
      || fs.existsSync(`${resolved}.md`)
      || fs.existsSync(path.join(resolved, 'index.md'))
    if (!exists) fail(`${file}: missing link target ${rawTarget}`)
  }
}


// 5. OpenAPI artifact version and documented REST endpoints.
const openApiPath = 'docs/public/openapi.json'
if (!fs.existsSync(path.join(root, openApiPath))) {
  fail(`${openApiPath}: missing generated OpenAPI spec`)
} else {
  const openApi = JSON.parse(read(openApiPath))
  if (openApi.info?.version !== version) {
    fail(`${openApiPath}: info.version ${openApi.info?.version} does not match package.json ${version}`)
  }
  const documented = new Set()
  for (const file of ['docs/api/rest.md', 'docs/zh/api/rest.md']) {
    for (const match of read(file).matchAll(/^###\s+(GET|POST|PUT|DELETE|PATCH)\s+(\S+)/gm)) {
      documented.add(`${match[1].toLowerCase()} ${match[2].replace(/:id/g, '{id}')}`)
    }
  }
  for (const route of documented) {
    const [method, endpoint] = route.split(' ')
    if (!openApi.paths?.[endpoint]?.[method]) {
      fail(`${openApiPath}: documented endpoint ${method.toUpperCase()} ${endpoint} is missing from routes`)
    }
  }
  for (const [endpoint, operations] of Object.entries(openApi.paths ?? {})) {
    for (const method of Object.keys(operations)) {
      if (!documented.has(`${method} ${endpoint}`)) {
        fail(`${openApiPath}: route ${method.toUpperCase()} ${endpoint} is not documented in docs/api/rest.md`)
      }
    }
  }
}

if (failures.length > 0) {
  console.error('Docs check failed:')
  for (const failure of failures) console.error(`- ${failure}`)
  process.exit(1)
}
console.log(`Docs check OK: ${providerCount} providers, version ${version}, ${markdownFiles.length} markdown files`)
