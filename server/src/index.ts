import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import { createServer } from 'http'
import { WebSocketServer } from 'ws'
import { createVolcProxyServer } from './volcProxy.js'
import { createMistralProxyServer } from './mistralProxy.js'
import { createDeepgramProxyServer } from './deepgramProxy.js'
import { createAssemblyAIProxyServer } from './assemblyaiProxy.js'
import { createElevenLabsProxyServer } from './elevenlabsProxy.js'
import { createGladiaProxyServer } from './gladiaProxy.js'
import { createSixtydbProxyServer } from './sixtydbProxy.js'
import { isAllowedAppOrigin, isLoopbackHostHeader } from '../../shared/localApiGuard.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = Number(process.env.PORT) || 23456

const server = createServer(app)

const volcWss = new WebSocketServer({ noServer: true })
createVolcProxyServer(volcWss)

const mistralWss = new WebSocketServer({ noServer: true })
createMistralProxyServer(mistralWss)

const deepgramWss = new WebSocketServer({ noServer: true })
createDeepgramProxyServer(deepgramWss)

const assemblyaiWss = new WebSocketServer({ noServer: true })
createAssemblyAIProxyServer(assemblyaiWss)

const elevenlabsWss = new WebSocketServer({ noServer: true })
createElevenLabsProxyServer(elevenlabsWss)

const gladiaWss = new WebSocketServer({ noServer: true })
createGladiaProxyServer(gladiaWss)

const sixtydbWss = new WebSocketServer({ noServer: true })
createSixtydbProxyServer(sixtydbWss)

server.on('upgrade', (request, socket, head) => {
  const { pathname } = new URL(request.url || '', `http://${request.headers.host}`)

  if (pathname === '/ws/volc') {
    volcWss.handleUpgrade(request, socket, head, (ws) => {
      volcWss.emit('connection', ws, request)
    })
  } else if (pathname === '/ws/mistral') {
    mistralWss.handleUpgrade(request, socket, head, (ws) => {
      mistralWss.emit('connection', ws, request)
    })
  } else if (pathname === '/ws/deepgram') {
    deepgramWss.handleUpgrade(request, socket, head, (ws) => {
      deepgramWss.emit('connection', ws, request)
    })
  } else if (pathname === '/ws/assemblyai') {
    assemblyaiWss.handleUpgrade(request, socket, head, (ws) => {
      assemblyaiWss.emit('connection', ws, request)
    })
  } else if (pathname === '/ws/elevenlabs') {
    elevenlabsWss.handleUpgrade(request, socket, head, (ws) => {
      elevenlabsWss.emit('connection', ws, request)
    })
  } else if (pathname === '/ws/gladia') {
    gladiaWss.handleUpgrade(request, socket, head, (ws) => {
      gladiaWss.emit('connection', ws, request)
    })
  } else if (pathname === '/ws/sixtydb') {
    sixtydbWss.handleUpgrade(request, socket, head, (ws) => {
      sixtydbWss.emit('connection', ws, request)
    })
  } else {
    socket.destroy()
  }
})

// 中间件
app.use((req, res, next) => {
  if (!isLoopbackHostHeader(req.headers.host)) {
    res.status(403).json({ error: 'Forbidden host' })
    return
  }
  next()
})
app.use(cors({
  origin: (origin, callback) => {
    callback(null, !origin || isAllowedAppOrigin(origin))
  },
}))
app.use(express.json())

// API路由：生成临时API密钥
app.post('/api/temporary-api-key', async (req, res) => {
  const { apiKey } = req.body

  if (!apiKey) {
    return res.status(400).json({ error: 'API key is required' })
  }

  try {
    const response = await fetch('https://api.soniox.com/v1/auth/temporary-api-key', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        usage_type: 'transcribe_websocket',
        expires_in_seconds: 300, // 5分钟有效期
      }),
    })

    if (!response.ok) {
      const errorData = await response.json()
      return res.status(response.status).json({ 
        error: 'Failed to generate temporary API key',
        details: errorData 
      })
    }

    const data = await response.json()
    res.json(data)
  } catch (error) {
    console.error('Error generating temporary API key:', error)
    res.status(500).json({ 
      error: 'Server error while generating temporary API key',
      message: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// 健康检查
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// 生产环境下提供静态文件
if (process.env.NODE_ENV === 'production') {
  const frontendPath = path.join(__dirname, '../../frontend/dist')
  app.use(express.static(frontendPath))
  app.get('*', (_req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'))
  })
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`)
  console.log(`🔌 WebSocket proxy for Volcengine available at ws://localhost:${PORT}/ws/volc`)
  console.log(`🔌 WebSocket proxy for Mistral available at ws://localhost:${PORT}/ws/mistral`)
})
