#!/usr/bin/env node
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const outputPath = path.join(root, 'docs/public/openapi.json')
const checkOnly = process.argv.includes('--check')

function extractRoutes(source) {
  const routes = new Map()
  for (const match of source.matchAll(/pathname\s*===\s*'([^']+)'\s*&&\s*req\.method\s*===\s*'([A-Z]+)'/g)) {
    const [, endpoint, method] = match
    routes.set(`${method} ${endpoint}`, { method, endpoint })
  }
  const matchers = [...source.matchAll(/const\s+(\w+)\s*=\s*pathname\.match\(\s*\/\^(.+?)\$\/\s*\)/g)]
  for (const [, variable, rawPattern] of matchers) {
    const methodMatch = source.match(new RegExp(`${variable}\\s*&&\\s*req\\.method\\s*===\\s*'([A-Z]+)'`))
    if (!methodMatch) continue
    const pattern = rawPattern.replace(/\\\//g, '/')
    const endpoint = pattern.replace(/\(\[\^\/\]\+\)/g, '{id}')
    const method = methodMatch[1]
    routes.set(`${method} ${endpoint}`, { method, endpoint })
  }
  return [...routes.values()].sort((a, b) => a.endpoint.localeCompare(b.endpoint))
}

const routeMeta = {
  '/health': {
    summary: 'Health check and server metadata',
    security: [],
    response: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        version: { type: 'string', example: pkg.version },
        apiEnabled: { type: 'boolean' },
        timestamp: { type: 'string', format: 'date-time' },
        liveClients: { type: 'integer' },
      },
      required: ['status', 'version', 'apiEnabled', 'liveClients'],
    },
  },
  '/sessions': {
    summary: 'List or search sessions',
    parameters: [
      { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Search title and transcript' },
      { name: 'limit', in: 'query', schema: { type: 'integer', default: 50, minimum: 1 } },
      { name: 'offset', in: 'query', schema: { type: 'integer', default: 0, minimum: 0 } },
      { name: 'topicId', in: 'query', schema: { type: 'string' } },
      { name: 'status', in: 'query', schema: { type: 'string' } },
    ],
    response: {
      type: 'object',
      properties: {
        sessions: { type: 'array', items: { type: 'object' } },
        total: { type: 'integer' },
        limit: { type: 'integer' },
        offset: { type: 'integer' },
      },
      required: ['sessions', 'total', 'limit', 'offset'],
    },
  },
  '/sessions/{id}': {
    summary: 'Get full session detail',
    pathParams: ['id'],
    response: { type: 'object', additionalProperties: true },
  },
  '/sessions/{id}/transcript': {
    summary: 'Get transcript fields for a session',
    pathParams: ['id'],
    response: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        transcript: { type: 'string' },
        translatedTranscript: { type: 'string', nullable: true },
        correctedTranscript: { type: 'string', nullable: true },
      },
      required: ['sessionId', 'transcript'],
    },
  },
  '/sessions/{id}/summary': {
    summary: 'Get AI summary and mind map for a session',
    pathParams: ['id'],
    response: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        postProcess: { type: 'object', nullable: true },
        mindMap: { type: 'object', nullable: true },
      },
      required: ['sessionId'],
    },
  },
  '/topics': { summary: 'List topics', response: { type: 'object', properties: { topics: { type: 'array', items: { type: 'object' } } }, required: ['topics'] } },
  '/tags': { summary: 'List tags', response: { type: 'object', properties: { tags: { type: 'array', items: { type: 'object' } } }, required: ['tags'] } },
  '/status': { summary: 'Get recording status', response: { type: 'object', additionalProperties: true } },
}

export function buildOpenApi(source) {
  const routes = extractRoutes(source)
  const paths = {}
  for (const route of routes) {
    if (!route.endpoint.startsWith('/api/v1/')) continue
    const pathName = route.endpoint.slice('/api/v1'.length)
    const meta = routeMeta[pathName] ?? { summary: `${route.method} ${pathName}`, response: { type: 'object' } }
    const parameters = [
      ...(meta.pathParams ?? []).map((name) => ({
        name,
        in: 'path',
        required: true,
        schema: { type: 'string' },
      })),
      ...(meta.parameters ?? []),
    ]
    const operation = {
      summary: meta.summary,
      operationId: `${route.method.toLowerCase()}_${pathName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'root'}`,
      ...(parameters.length > 0 ? { parameters } : {}),
      responses: {
        200: {
          description: 'Success',
          content: { 'application/json': { schema: meta.response ?? { type: 'object' } } },
        },
        ...(meta.security?.length === 0 ? {} : {
          401: { description: 'Missing or invalid bearer token' },
          403: { description: 'Open API disabled or forbidden host' },
        }),
      },
      ...(meta.security !== undefined ? { security: meta.security } : { security: [{ bearerAuth: [] }] }),
    }
    paths[pathName] = { ...(paths[pathName] ?? {}), [route.method.toLowerCase()]: operation }
  }
  return {
    openapi: '3.0.3',
    info: {
      title: 'DeLive Local API',
      version: pkg.version,
      description: 'Local REST API for DeLive sessions, transcripts, summaries, tags and topics.',
    },
    servers: [{ url: 'http://localhost:23456/api/v1' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', description: 'DeLive Open API token' },
      },
    },
    paths,
  }
}

const source = fs.readFileSync(path.join(root, 'electron/apiServer.ts'), 'utf8')
const spec = `${JSON.stringify(buildOpenApi(source), null, 2)}\n`
if (checkOnly) {
  if (!fs.existsSync(outputPath)) {
    console.error('OpenAPI check failed: docs/public/openapi.json does not exist. Run npm run docs:openapi.')
    process.exit(1)
  }
  const current = fs.readFileSync(outputPath, 'utf8')
  if (current !== spec) {
    console.error('OpenAPI check failed: docs/public/openapi.json is stale. Run npm run docs:openapi.')
    process.exit(1)
  }
  console.log(`OpenAPI check OK: ${Object.keys(JSON.parse(spec).paths).length} paths`)
} else {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, spec)
  console.log(`OpenAPI written: ${path.relative(root, outputPath)} (${Object.keys(JSON.parse(spec).paths).length} paths)`)
}
