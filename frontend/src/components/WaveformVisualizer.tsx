import { useEffect, useRef, useCallback } from 'react'
import { computeAudioLevel } from '../utils/audioMeter'

interface WaveformVisualizerProps {
  getStream: () => MediaStream | null
  isActive: boolean
  barCount?: number
  height?: number
  className?: string
  ariaLabel?: string
}

export function WaveformVisualizer({
  getStream,
  isActive,
  barCount = 128,
  height = 48,
  className = '',
  ariaLabel,
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number>(0)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const canvasContextRef = useRef<CanvasRenderingContext2D | null>(null)
  const historyRef = useRef<number[]>([])
  const displayedLevelRef = useRef(0)

  const cleanup = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = 0
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
    if (contextRef.current && contextRef.current.state !== 'closed') {
      void contextRef.current.close()
      contextRef.current = null
    }
    analyserRef.current = null
  }, [])

  useEffect(() => {
    if (!isActive) {
      cleanup()
      return
    }

    const stream = getStream()
    if (!stream) return

    let audioCtx: AudioContext
    try {
      audioCtx = new AudioContext()
    } catch {
      return
    }
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.65

    const source = audioCtx.createMediaStreamSource(stream)
    source.connect(analyser)

    contextRef.current = audioCtx
    analyserRef.current = analyser
    sourceRef.current = source

    const maxBars = Math.max(16, barCount)
    const history = new Array<number>(maxBars).fill(0)
    historyRef.current = history
    displayedLevelRef.current = 0

    const samples = new Uint8Array(analyser.fftSize)
    let lastFrameTime = 0
    let cachedColor = ''

    const draw = (time: number) => {
      animationRef.current = requestAnimationFrame(draw)
      if (time - lastFrameTime < 32) return
      lastFrameTime = time

      const canvas = canvasRef.current
      if (!canvas || !analyserRef.current) return

      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return

      const ctx = canvasContextRef.current ?? canvas.getContext('2d')
      if (!ctx) return
      canvasContextRef.current = ctx

      const dpr = window.devicePixelRatio || 1
      const width = Math.max(1, Math.round(rect.width * dpr))
      const heightPx = Math.max(1, Math.round(rect.height * dpr))
      if (canvas.width !== width || canvas.height !== heightPx) {
        canvas.width = width
        canvas.height = heightPx
        cachedColor = ''
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      analyserRef.current.getByteTimeDomainData(samples)
      const level = computeAudioLevel(samples, displayedLevelRef.current)
      displayedLevelRef.current = level
      history.push(level)
      if (history.length > maxBars) history.splice(0, history.length - maxBars)

      ctx.clearRect(0, 0, rect.width, rect.height)
      if (!cachedColor) cachedColor = getComputedStyle(canvas).color || '#60a5fa'

      const visibleBars = Math.max(24, Math.min(maxBars, Math.floor(rect.width / 6)))
      const gap = visibleBars > 80 ? 1.5 : 2
      const barWidth = Math.max(1, (rect.width - (visibleBars - 1) * gap) / visibleBars)
      const maxBarHeight = rect.height * 0.86
      const centerY = rect.height / 2
      const startIndex = history.length - visibleBars

      // A faint centerline gives the meter a stable visual anchor at silence.
      ctx.save()
      ctx.globalAlpha = 0.16
      ctx.fillStyle = cachedColor
      ctx.fillRect(0, centerY - 0.5, rect.width, 1)
      ctx.restore()

      for (let i = 0; i < visibleBars; i += 1) {
        const index = startIndex + i
        const value = index >= 0 ? history[index] ?? 0 : 0
        const barHeight = Math.max(2, value * maxBarHeight)
        const x = i * (barWidth + gap)
        const y = centerY - barHeight / 2
        const recency = (i + 1) / visibleBars
        const alpha = 0.2 + recency * 0.55 + value * recency * 0.25

        ctx.globalAlpha = Math.min(0.95, alpha)
        ctx.fillStyle = cachedColor
        ctx.beginPath()
        ctx.roundRect(x, y, barWidth, barHeight, Math.min(barWidth / 2, 2))
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    animationRef.current = requestAnimationFrame(draw)
    if (audioCtx.state === 'suspended') void audioCtx.resume()

    return cleanup
  }, [isActive, getStream, barCount, cleanup])

  if (!isActive) return null

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={ariaLabel ?? 'Live audio input level'}
      style={{ height }}
      className={`w-full text-primary ${className}`}
    />
  )
}
