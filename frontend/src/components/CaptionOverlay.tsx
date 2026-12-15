/**
 * 字幕叠加层组件
 * 用于在透明窗口中显示实时转录的字幕
 * 
 * 字幕显示逻辑：
 * - 显示固定的 maxLines 行
 * - 新文字追加到最后一行的末尾
 * - 当最后一行满了，整体向上滚动，最上面一行消失
 * - 已确认的行不会改变
 * 
 * 交互逻辑：
 * - 鼠标移动到字幕上时，右上角显示锁/解锁按钮
 * - 解锁状态下可以拖动字幕移动位置
 * - 锁定状态下字幕固定，鼠标穿透
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { Move, Lock, Unlock, X } from 'lucide-react'
import { wrapCaptionIncremental, type CaptionWrapCache } from '../utils/captionLineWrap'
import { useUIStore } from '../stores/uiStore'

// 字幕样式接口
interface CaptionStyle {
  fontSize: number
  fontFamily: string
  textColor: string
  backgroundColor: string
  textShadow: boolean
  maxLines: number
  width: number
  displayMode?: 'source' | 'translated' | 'dual'
}

// 默认样式
const defaultStyle: CaptionStyle = {
  fontSize: 24,
  fontFamily: '-apple-system, BlinkMacSystemFont, "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Hiragino Sans GB", "WenQuanYi Micro Hei", sans-serif',
  textColor: '#ffffff',
  backgroundColor: 'rgba(0, 0, 0, 0.7)',
  textShadow: true,
  maxLines: 2,
  width: 800,
  displayMode: 'source',
}

export function CaptionOverlay() {
  const { t } = useUIStore()
  const [stableText, setStableText] = useState('')
  const [activeText, setActiveText] = useState('')
  const [translatedStableText, setTranslatedStableText] = useState('')
  const [translatedActiveText, setTranslatedActiveText] = useState('')
  const [isFinalText, setIsFinalText] = useState(false)
  const [style, setStyle] = useState<CaptionStyle>(defaultStyle)
  const [isDraggable, setIsDraggable] = useState(false)
  const [isInteractive, setIsInteractive] = useState(false)
  const [isHoverLocal, setIsHoverLocal] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const measureCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const measureContextRef = useRef<CanvasRenderingContext2D | null>(null)
  const sourceWrapCacheRef = useRef<CaptionWrapCache | null>(null)
  const translatedWrapCacheRef = useRef<CaptionWrapCache | null>(null)
  const [containerWidth, setContainerWidth] = useState(720)

  useEffect(() => {
    let cancelled = false

    if (!window.electronAPI?.captionGetStatus) return

    window.electronAPI.captionGetStatus().then((status) => {
      if (cancelled) return

      setStyle(status.style)
      setIsDraggable(status.draggable)
      setStableText(status.stableText ?? (status.isFinal ? status.text : ''))
      setActiveText(status.activeText ?? (status.isFinal ? '' : status.text))
      setTranslatedStableText(status.translatedStableText ?? '')
      setTranslatedActiveText(status.translatedActiveText ?? '')
      setIsFinalText(status.isFinal)
    }).catch(() => {
      // 忽略初始化同步失败，后续实时事件仍会更新字幕状态
    })

    return () => {
      cancelled = true
    }
  }, [])

  // 监听容器宽度变化
  useEffect(() => {
    const updateWidth = () => {
      if (contentRef.current) {
        const width = contentRef.current.clientWidth
        if (width > 0 && width !== containerWidth) {
          setContainerWidth(width)
        }
      }
    }

    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    if (contentRef.current) {
      observer.observe(contentRef.current)
    }
    window.addEventListener('resize', updateWidth)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updateWidth)
    }
  }, [containerWidth])

  // 监听字幕文字更新
  useEffect(() => {
    if (!window.electronAPI?.onCaptionTextUpdate) return

    const cleanup = window.electronAPI.onCaptionTextUpdate((data) => {
      const {
        stableText: nextStableText = data.isFinal ? data.text : '',
        activeText: nextActiveText = data.isFinal ? '' : data.text,
        translatedStableText: nextTranslatedStableText = '',
        translatedActiveText: nextTranslatedActiveText = '',
        isFinal,
      } = data
      setStableText(nextStableText)
      setActiveText(nextActiveText)
      setTranslatedStableText(nextTranslatedStableText)
      setTranslatedActiveText(nextTranslatedActiveText)
      setIsFinalText(isFinal)
    })

    return cleanup
  }, [])

  // 监听字幕样式更新
  useEffect(() => {
    if (!window.electronAPI?.onCaptionStyleUpdate) return

    const cleanup = window.electronAPI.onCaptionStyleUpdate((newStyle) => {
      setStyle(newStyle)
    })

    return cleanup
  }, [])

  // 监听拖拽状态变化
  useEffect(() => {
    if (!window.electronAPI?.onCaptionDraggableChanged) return

    const cleanup = window.electronAPI.onCaptionDraggableChanged((draggable) => {
      setIsDraggable(draggable)
    })

    return cleanup
  }, [])

  // 监听交互状态变化（主进程检测鼠标命中字幕窗口）
  useEffect(() => {
    if (!window.electronAPI?.onCaptionInteractiveChanged) return

    const cleanup = window.electronAPI.onCaptionInteractiveChanged((interactive) => {
      setIsInteractive(interactive)
      if (!interactive) {
        setIsHoverLocal(false)
      }
    })

    return cleanup
  }, [])

  // 本地悬停：用于控制按钮显隐（交互开关由主进程命中检测决定）
  const handleMouseEnter = useCallback(() => {
    setIsHoverLocal(true)
    void window.electronAPI?.captionSetInteractive?.(true)
  }, [])

  const handleMouseLeave = useCallback(() => {
    setIsHoverLocal(false)
    if (!isDraggable) {
      void window.electronAPI?.captionSetInteractive?.(false)
    }
  }, [isDraggable])

  // 切换锁定状态
  const handleToggleLock = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.electronAPI?.captionToggleDraggable) return
    await window.electronAPI.captionToggleDraggable()
  }, [])

  // 关闭字幕窗口
  const handleClose = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.electronAPI?.captionToggle) return
    await window.electronAPI.captionToggle(false, 'caption-overlay-close-button')
  }, [])

  const availableWidth = Math.max(1, containerWidth - 48)
  const fontSpec = `${style.fontSize}px ${style.fontFamily}`
  if (!measureContextRef.current) {
    if (!measureCanvasRef.current) {
      measureCanvasRef.current = document.createElement('canvas')
    }
    measureContextRef.current = measureCanvasRef.current.getContext('2d')
  }
  const measureContext = measureContextRef.current
  if (measureContext) {
    measureContext.font = fontSpec
  }

  let sourceLines: string[] = []
  let translatedLines: string[] = []
  if (measureContext) {
    const wrapOptions = {
      maxLines: style.maxLines,
      maxWidth: availableWidth,
      font: fontSpec,
      measureText: (text: string) => measureContext.measureText(text).width,
    }
    const sourceResult = wrapCaptionIncremental(
      stableText,
      activeText,
      wrapOptions,
      sourceWrapCacheRef.current,
    )
    sourceWrapCacheRef.current = sourceResult.cache
    sourceLines = sourceResult.lines

    const translatedResult = wrapCaptionIncremental(
      translatedStableText,
      translatedActiveText,
      wrapOptions,
      translatedWrapCacheRef.current,
    )
    translatedWrapCacheRef.current = translatedResult.cache
    translatedLines = translatedResult.lines
  } else {
    const fallback = (base: string, live: string) => {
      const text = base + live
      return text ? [text].slice(-style.maxLines) : []
    }
    sourceLines = fallback(stableText, activeText)
    translatedLines = fallback(translatedStableText, translatedActiveText)
  }

  const displayMode = style.displayMode ?? 'source'
  const shouldShowSource = displayMode !== 'translated' || translatedLines.length === 0
  const shouldShowTranslated = displayMode !== 'source' && translatedLines.length > 0
  const hasContent = sourceLines.length > 0 || translatedLines.length > 0
  const showPlaceholder = !hasContent && !isDraggable

  // 是否显示锁按钮：鼠标悬停时或处于拖拽模式时
  const showLockButton = isInteractive || isHoverLocal || isDraggable

  return (
    <div
      ref={containerRef}
      className={`
        w-full h-full flex items-center justify-center relative
        ${isDraggable ? 'cursor-move' : 'cursor-default'}
      `}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        // 解锁时使用原生拖拽，锁定时关闭拖拽
        WebkitAppRegion: isDraggable ? 'drag' : 'no-drag',
        padding: '10px',
      } as React.CSSProperties}
    >
      {/* 锁/关闭按钮组 - 悬停或拖拽模式时显示 */}
      {showLockButton && (
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1">
          <button
            className={`
              lock-button flex items-center justify-center
              w-7 h-7 rounded-md
              transition-all duration-200
              ${isDraggable
                ? 'bg-primary text-primary-foreground shadow-lg hover:opacity-90'
                : 'bg-muted/80 text-muted-foreground hover:bg-muted hover:text-foreground'
              }
            `}
            onClick={handleToggleLock}
            title={isDraggable ? t.captionOverlay.lockPosition : t.captionOverlay.unlockToMove}
            style={{
              WebkitAppRegion: 'no-drag',
            } as React.CSSProperties}
          >
            {isDraggable ? (
              <Unlock className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
          </button>

          <button
            className="flex items-center justify-center w-7 h-7 rounded-md bg-muted/80 text-muted-foreground hover:bg-muted hover:text-foreground transition-all duration-200"
            onClick={handleClose}
            title={t.captionOverlay.closeCaption}
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 拖拽模式指示器 */}
      {isDraggable && (
        <div className="absolute top-2 left-2 flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary text-primary-foreground text-xs font-medium shadow-lg z-10">
          <Move className="w-3 h-3" />
          <span>{t.captionOverlay.dragToAdjust}</span>
        </div>
      )}

      {/* 字幕内容 */}
      <div
        ref={contentRef}
        className={`
          px-6 py-3 transition-opacity duration-200 relative
          ${showPlaceholder ? 'opacity-0' : 'opacity-100'}
          ${isDraggable ? 'border-2 border-dashed border-primary' : ''}
        `}
        style={{
          backgroundColor: style.backgroundColor,
          fontFamily: style.fontFamily,
          fontSize: `${style.fontSize}px`,
          color: style.textColor,
          textShadow: style.textShadow
            ? '2px 2px 4px rgba(0, 0, 0, 0.8), -1px -1px 2px rgba(0, 0, 0, 0.5)'
            : 'none',
          width: '100%',
          maxWidth: '100%',
          textAlign: 'left',
          lineHeight: 1.5,
          borderRadius: '12px', // 四个角都是圆角
        }}
      >
        {/* 渲染每一行 */}
        {shouldShowSource && sourceLines.map((line, index) => (
          <div
            key={`source-${index}`}
            style={{
              minHeight: `${style.fontSize * 1.5}px`,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
            }}
          >
            {line}
            {index === sourceLines.length - 1 && !isFinalText && (
              <span
                className="inline-block w-0.5 ml-0.5 bg-current animate-pulse"
                style={{
                  height: `${style.fontSize}px`,
                  verticalAlign: 'middle',
                }}
              />
            )}
          </div>
        ))}

        {shouldShowSource && shouldShowTranslated && (
          <div
            className="my-2 border-t border-current/20"
            style={{ opacity: 0.7 }}
          />
        )}

        {shouldShowTranslated && translatedLines.map((line, index) => (
          <div
            key={`translated-${index}`}
            style={{
              minHeight: `${style.fontSize * 1.5}px`,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              opacity: 0.92,
            }}
          >
            {line}
          </div>
        ))}

        {/* 拖拽模式下的占位文字 */}
        {isDraggable && !hasContent && (
          <div style={{ minHeight: `${style.fontSize * 1.5}px` }}>
            {t.captionOverlay.captionPlaceholder}
          </div>
        )}
      </div>
    </div>
  )
}

export default CaptionOverlay
