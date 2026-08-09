import Konva from 'konva'
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Arrow, Ellipse, Group, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva'
import type {
  CircleElement,
  CurveElement,
  DiamondElement,
  DrawElement,
  LineElement,
  RectElement,
  TextElement,
  ToolType,
} from '../../types/elements'
import { DEFAULT_STYLE } from '../../types/elements'
import { downloadDataURL, getBoundsOfAll } from '../../utils/export'
import { getElRect } from '../../utils/connectors'

// ─── constants ───────────────────────────────────────────────────────────────

const GRID_SIZE = 24
const ZOOM_FACTOR = 1.06
const MIN_ZOOM = 0.05
const MAX_ZOOM = 20
const MIN_SHAPE_SIZE = 4

const mod = (a: number, b: number) => ((a % b) + b) % b

// ─── shape builder helpers ────────────────────────────────────────────────────

function buildRect(id: string, x1: number, y1: number, x2: number, y2: number): RectElement {
  return { id, type: 'rectangle', x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), style: { ...DEFAULT_STYLE } }
}
function buildCircle(id: string, x1: number, y1: number, x2: number, y2: number): CircleElement {
  return { id, type: 'circle', x: Math.min(x1, x2), y: Math.min(y1, y2), radiusX: Math.abs(x2 - x1) / 2, radiusY: Math.abs(y2 - y1) / 2, style: { ...DEFAULT_STYLE } }
}
function buildDiamond(id: string, x1: number, y1: number, x2: number, y2: number): DiamondElement {
  return { id, type: 'diamond', x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1), style: { ...DEFAULT_STYLE } }
}
function buildLine(id: string, type: 'line' | 'arrow', x1: number, y1: number, x2: number, y2: number): LineElement {
  return { id, type, x1, y1, x2, y2, style: { ...DEFAULT_STYLE } }
}

// ─── shape renderer ───────────────────────────────────────────────────────────

interface ShapeHandlers {
  onClick?: (shiftKey: boolean) => void
  onDragEnd?: (updated: DrawElement) => void
  onTransformEnd?: (updated: DrawElement) => void
  onDblClick?: () => void
  onMouseEnter?: () => void
  onMouseLeave?: () => void
}

function ShapeNode({ el, draggable = false, handlers }: {
  el: DrawElement
  draggable?: boolean
  handlers?: ShapeHandlers
}) {
  const s = el.style
  const common = { stroke: s.stroke, strokeWidth: s.strokeWidth, opacity: s.opacity }

  const handleClick = handlers?.onClick
    ? (e: Konva.KonvaEventObject<MouseEvent>) => {
        e.cancelBubble = true
        handlers.onClick!(e.evt.shiftKey || e.evt.ctrlKey || e.evt.metaKey)
      }
    : undefined

  const handleDblClick = handlers?.onDblClick
    ? (e: Konva.KonvaEventObject<MouseEvent>) => { e.cancelBubble = true; handlers.onDblClick!() }
    : undefined

  const handleDragEnd = handlers?.onDragEnd
    ? (e: Konva.KonvaEventObject<DragEvent>) => {
        const node = e.target
        const h = handlers.onDragEnd!
        if (el.type === 'curve') {
          const dx = node.x(), dy = node.y()
          node.x(0); node.y(0)
          h({ ...el, points: el.points.map((v, i) => v + (i % 2 === 0 ? dx : dy)) })
        } else if (el.type === 'line' || el.type === 'arrow') {
          const dx = node.x(), dy = node.y()
          node.x(0); node.y(0)
          h({ ...el, x1: el.x1 + dx, y1: el.y1 + dy, x2: el.x2 + dx, y2: el.y2 + dy })
        } else if (el.type === 'circle') {
          h({ ...el, x: node.x() - el.radiusX, y: node.y() - el.radiusY })
        } else {
          h({ ...el, x: node.x(), y: node.y() } as DrawElement)
        }
      }
    : undefined

  const handleTransformEnd = handlers?.onTransformEnd
    ? (e: Konva.KonvaEventObject<Event>) => {
        const node = e.target
        const h = handlers.onTransformEnd!
        switch (el.type) {
          case 'rectangle': {
            const w = Math.max(4, node.width() * Math.abs(node.scaleX()))
            const ht = Math.max(4, node.height() * Math.abs(node.scaleY()))
            node.scaleX(1); node.scaleY(1)
            h({ ...el, x: node.x(), y: node.y(), width: w, height: ht }); break
          }
          case 'circle': {
            const rx = Math.max(2, el.radiusX * Math.abs(node.scaleX()))
            const ry = Math.max(2, el.radiusY * Math.abs(node.scaleY()))
            node.scaleX(1); node.scaleY(1)
            h({ ...el, x: node.x() - rx, y: node.y() - ry, radiusX: rx, radiusY: ry }); break
          }
          case 'diamond': {
            const w = Math.max(4, el.width * Math.abs(node.scaleX()))
            const ht = Math.max(4, el.height * Math.abs(node.scaleY()))
            node.scaleX(1); node.scaleY(1)
            h({ ...el, x: node.x(), y: node.y(), width: w, height: ht }); break
          }
          case 'curve': {
            const dx = node.x(), dy = node.y()
            const sx = node.scaleX(), sy = node.scaleY()
            node.x(0); node.y(0); node.scaleX(1); node.scaleY(1)
            h({ ...el, points: el.points.map((v, i) => i % 2 === 0 ? dx + v * sx : dy + v * sy) }); break
          }
          case 'line': case 'arrow': {
            const dx = node.x(), dy = node.y()
            const sx = node.scaleX(), sy = node.scaleY()
            node.x(0); node.y(0); node.scaleX(1); node.scaleY(1)
            h({ ...el, x1: dx + el.x1 * sx, y1: dy + el.y1 * sy, x2: dx + el.x2 * sx, y2: dy + el.y2 * sy }); break
          }
          case 'text': {
            const scale = Math.max(Math.abs(node.scaleX()), Math.abs(node.scaleY()))
            const newFontSize = Math.max(8, Math.round(el.fontSize * scale))
            node.scaleX(1); node.scaleY(1)
            h({ ...el, x: node.x(), y: node.y(), fontSize: newFontSize }); break
          }
        }
      }
    : undefined

  const handleMouseEnter = handlers?.onMouseEnter ? () => handlers.onMouseEnter!() : undefined
  const handleMouseLeave = handlers?.onMouseLeave ? () => handlers.onMouseLeave!() : undefined

  const shared = {
    id: el.id, draggable,
    onClick: handleClick, onDblClick: handleDblClick,
    onDragEnd: handleDragEnd, onTransformEnd: handleTransformEnd,
    onMouseEnter: handleMouseEnter, onMouseLeave: handleMouseLeave,
  }

  switch (el.type) {
    case 'rectangle':
      return <Rect x={el.x} y={el.y} width={el.width} height={el.height} fill={s.fill} {...common} {...shared} />
    case 'circle':
      return <Ellipse x={el.x + el.radiusX} y={el.y + el.radiusY} radiusX={el.radiusX} radiusY={el.radiusY} fill={s.fill} {...common} {...shared} />
    case 'diamond': {
      const { width: w, height: h } = el
      return <Line x={el.x} y={el.y} points={[w / 2, 0, w, h / 2, w / 2, h, 0, h / 2]} closed fill={s.fill} {...common} {...shared} />
    }
    case 'curve':
      return <Line points={el.points} tension={0.5} lineCap="round" lineJoin="round" {...common} fill={undefined} {...shared} />
    case 'line':
      return <Line points={[el.x1, el.y1, el.x2, el.y2]} dash={s.dash ? [8, 5] : undefined} {...common} {...shared} />
    case 'arrow':
      return <Arrow points={[el.x1, el.y1, el.x2, el.y2]} dash={s.dash ? [8, 5] : undefined} fill={s.stroke} pointerLength={10} pointerWidth={8} {...common} {...shared} />
    case 'text': {
      const fs = [el.bold ? 'bold' : '', el.italic ? 'italic' : ''].filter(Boolean).join(' ') || 'normal'
      return <Text
        x={el.x} y={el.y} text={el.text} fontSize={el.fontSize}
        fontFamily={el.fontFamily ?? 'system-ui, -apple-system, sans-serif'}
        fontStyle={fs}
        textDecoration={el.underline ? 'underline' : ''}
        align={el.align ?? 'left'}
        fill={s.fill}
        {...shared}
      />
    }
  }
}

// ─── native text input (bypasses React + Konva event system) ──────────────────

interface TextStyle { fontFamily?: string; bold?: boolean; italic?: boolean; fill?: string }

function createNativeTextarea(
  screenX: number,
  screenY: number,
  fontSize: number,
  initialValue: string,
  onCommit: (text: string) => void,
  textStyle?: TextStyle,
): HTMLTextAreaElement {
  const ta = document.createElement('textarea')
  ta.value = initialValue
  ta.placeholder = 'Enter — confirm · Shift+Enter — new line'
  ta.style.cssText = `
    position: fixed;
    left: ${screenX}px;
    top: ${screenY}px;
    min-width: 160px;
    min-height: ${fontSize + 10}px;
    font-size: ${fontSize}px;
    font-family: ${textStyle?.fontFamily ?? 'system-ui, -apple-system, sans-serif'};
    font-weight: ${textStyle?.bold ? 'bold' : 'normal'};
    font-style: ${textStyle?.italic ? 'italic' : 'normal'};
    color: ${textStyle?.fill ?? '#1e1e2e'};
    background: rgba(255,255,255,0.97);
    border: 2px dashed #6366f1;
    border-radius: 4px;
    padding: 3px 6px;
    outline: none;
    resize: both;
    z-index: 2147483647;
    line-height: 1.5;
    box-shadow: 0 4px 16px rgba(99,102,241,0.2);
    overflow: hidden;
  `

  let committed = false
  const commit = () => {
    if (committed) return
    committed = true
    const text = ta.value.trim()
    ta.remove()
    if (text) onCommit(text)
  }

  ta.addEventListener('keydown', (e) => {
    e.stopImmediatePropagation()
    if (e.key === 'Escape') { committed = true; ta.remove(); return }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commit() }
  })

  ta.addEventListener('blur', commit, { once: true })

  document.documentElement.appendChild(ta)
  ta.focus()
  if (initialValue) ta.select()

  return ta
}

// ─── main component ───────────────────────────────────────────────────────────

interface Transform {
  x: number
  y: number
  scale: number
}

interface Props {
  width: number
  height: number
  activeTool: ToolType
  elements: DrawElement[]
  onAddElement: (el: DrawElement) => void
  onUpdateElement: (el: DrawElement) => void
  onReplaceElements: (els: DrawElement[]) => void
  selectedIds: string[]
  onSelect: (ids: string[]) => void
}

export interface DrawingCanvasHandle {
  exportPNG(filename?: string): void
  cancelPolyline(): boolean
}

export const DrawingCanvas = forwardRef<DrawingCanvasHandle, Props>(
function DrawingCanvas({ width, height, activeTool, elements, onAddElement, onUpdateElement, onReplaceElements, selectedIds, onSelect }: Props, ref) {
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, scale: 1 })
  const [preview, setPreview] = useState<DrawElement | null>(null)
  const [cursor, setCursor] = useState('crosshair')
  const [rubberBand, setRubberBand] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [hoveredElId, setHoveredElId] = useState<string | null>(null)
  const [qcMenu, setQcMenu] = useState<{ sourceElId: string; dir: 'n'|'s'|'e'|'w'; screenX: number; screenY: number } | null>(null)

  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage>(null)
  const transformerRef = useRef<Konva.Transformer>(null)
  const isPanning = useRef(false)
  const lastPointer = useRef({ x: 0, y: 0 })
  const spaceHeld = useRef(false)
  const drawing = useRef<{ id: string; startX: number; startY: number } | null>(null)
  const polylineRef = useRef<{ id: string; pts: number[] } | null>(null)
  const activeTextarea = useRef<HTMLTextAreaElement | null>(null)
  const rubberBandJustSelected = useRef(false)
  const multiDragCommitted = useRef(false)
  const hideHandlesTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const activeToolRef = useRef(activeTool)
  useEffect(() => { activeToolRef.current = activeTool }, [activeTool])

  // Reset multi-drag dedup flag after each state change so the next drag works
  useEffect(() => { multiDragCommitted.current = false }, [elements])

  // ── zoom helpers ─────────────────────────────────────────────────────────
  const zoomBy = (factor: number) => {
    setTransform(t => {
      const cx = width / 2, cy = height / 2
      const newScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, t.scale * factor))
      const ratio = newScale / t.scale
      return { scale: newScale, x: cx - (cx - t.x) * ratio, y: cy - (cy - t.y) * ratio }
    })
  }
  const zoomReset = () => setTransform({ x: 0, y: 0, scale: 1 })

  // Opens native textarea over an existing text element for editing
  const editTextElement = (el: TextElement) => {
    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    const t = transformRef.current
    const screenX = rect.left + el.x * t.scale + t.x
    const screenY = rect.top + el.y * t.scale + t.y
    activeTextarea.current?.blur()
    activeTextarea.current = createNativeTextarea(
      screenX, screenY,
      Math.max(10, Math.round(el.fontSize * t.scale)),
      el.text,
      (newText) => {
        activeTextarea.current = null
        onUpdateElementRef.current({ ...el, text: newText })
      },
      { fontFamily: el.fontFamily, bold: el.bold, italic: el.italic, fill: el.style.fill },
    )
  }

  // Always-current closure for export (updated every render)
  const exportPNGFn = useRef((_filename?: string) => {})
  exportPNGFn.current = (filename = 'floatdraw') => {
    const stage = stageRef.current
    if (!stage) return
    const safeName = filename.trim().replace(/[/\\:*?"<>|]/g, '_') || 'floatdraw'
    if (elements.length === 0) {
      downloadDataURL(stage.toDataURL({ pixelRatio: 2 }), `${safeName}.png`)
      return
    }
    const { x1, y1, x2, y2 } = getBoundsOfAll(elements)
    const pad = 32
    const cw = x2 - x1 + pad * 2, ch = y2 - y1 + pad * 2
    const scale = Math.min(width / cw, height / ch, 3)
    const tx = -x1 * scale + pad * scale + (width - cw * scale) / 2
    const ty = -y1 * scale + pad * scale + (height - ch * scale) / 2
    // save → apply fit transform → export → restore
    const [ox, oy, osx, osy] = [stage.x(), stage.y(), stage.scaleX(), stage.scaleY()]
    stage.x(tx); stage.y(ty); stage.scaleX(scale); stage.scaleY(scale)
    const uri = stage.toDataURL({ pixelRatio: 2 })
    stage.x(ox); stage.y(oy); stage.scaleX(osx); stage.scaleY(osy)
    stage.batchDraw()
    downloadDataURL(uri, `${safeName}.png`)
  }

  useImperativeHandle(ref, () => ({
    exportPNG: (filename?: string) => exportPNGFn.current(filename),
    cancelPolyline: () => {
      if (!polylineRef.current) return false
      polylineRef.current = null
      setPreview(null)
      return true
    },
  }), [])

  const transformRef = useRef(transform)
  useEffect(() => { transformRef.current = transform }, [transform])

  const onAddElementRef = useRef(onAddElement)
  useEffect(() => { onAddElementRef.current = onAddElement }, [onAddElement])

  const onUpdateElementRef = useRef(onUpdateElement)
  useEffect(() => { onUpdateElementRef.current = onUpdateElement }, [onUpdateElement])

  // Attach Transformer to selected Konva nodes after every render
  useEffect(() => {
    const tr = transformerRef.current
    const stage = stageRef.current
    if (!tr || !stage) return
    if (activeTool !== 'select' || selectedIds.length === 0) {
      tr.nodes([])
    } else {
      const nodes = selectedIds.map(id => stage.findOne(`#${id}`)).filter(Boolean) as Konva.Node[]
      tr.nodes(nodes)
    }
    tr.getLayer()?.batchDraw()
  })

  // Cancel in-progress curve when switching away from the curve tool
  useEffect(() => {
    if (activeTool !== 'curve' && polylineRef.current) {
      polylineRef.current = null
      setPreview(null)
    }
  }, [activeTool])

  // cursor sync
  useEffect(() => {
    if (activeTool === 'hand') setCursor('grab')
    else if (activeTool === 'text') setCursor('text')
    else if (activeTool === 'select') setCursor('default')
    else setCursor('crosshair')
  }, [activeTool])


  const showHandles = (id: string) => {
    if (hideHandlesTimer.current) clearTimeout(hideHandlesTimer.current)
    setHoveredElId(id)
  }
  const scheduleHideHandles = () => {
    if (hideHandlesTimer.current) clearTimeout(hideHandlesTimer.current)
    hideHandlesTimer.current = setTimeout(() => { setHoveredElId(null); setQcMenu(null) }, 450)
  }

  // cleanup on unmount
  useEffect(() => {
    return () => {
      activeTextarea.current?.remove()
      if (hideHandlesTimer.current) clearTimeout(hideHandlesTimer.current)
    }
  }, [])

  // Space key + zoom shortcuts ([ zoom out · ] zoom in · \ reset)
  // Keep zoomBy/zoomReset in refs so the effect closure stays stable
  const zoomByRef = useRef(zoomBy)
  const zoomResetRef = useRef(zoomReset)
  zoomByRef.current = zoomBy
  zoomResetRef.current = zoomReset

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const active = document.activeElement
      if (active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA') return

      if (e.code === 'Space' && !e.repeat) {
        spaceHeld.current = true
        if (activeToolRef.current !== 'hand') setCursor('grab')
        e.preventDefault()
        return
      }
      if (e.key === ']') { zoomByRef.current(ZOOM_FACTOR); return }
      if (e.key === '[') { zoomByRef.current(1 / ZOOM_FACTOR); return }
      if (e.key === '\\') { zoomResetRef.current(); return }
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      spaceHeld.current = false
      if (!isPanning.current) {
        const t = activeToolRef.current
        setCursor(t === 'hand' ? 'grab' : t === 'text' ? 'text' : t === 'select' ? 'default' : 'crosshair')
      }
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp) }
  }, [])

  // Pan and zoom
  useEffect(() => {
    const el = containerRef.current!

    const onMouseDown = (e: MouseEvent) => {
      const tool = activeToolRef.current

      // Text tool: handle natively here, bypass Konva entirely
      if (tool === 'text' && e.button === 0) {
        const rect = el.getBoundingClientRect()
        const t = transformRef.current
        const canvasX = (e.clientX - rect.left - t.x) / t.scale
        const canvasY = (e.clientY - rect.top - t.y) / t.scale
        activeTextarea.current?.blur()
        activeTextarea.current = createNativeTextarea(
          e.clientX,
          e.clientY,
          Math.max(10, Math.round(16 * t.scale)),
          '',
          (text) => {
            activeTextarea.current = null
            onAddElementRef.current({
              id: crypto.randomUUID(),
              type: 'text',
              x: canvasX,
              y: canvasY,
              text,
              fontSize: 16,
              style: { ...DEFAULT_STYLE, fill: DEFAULT_STYLE.stroke, stroke: 'transparent', strokeWidth: 0 },
            } as TextElement)
          },
        )
        e.preventDefault()
        return
      }

      if (!(e.button === 1 || (e.button === 0 && (spaceHeld.current || tool === 'hand')))) return
      isPanning.current = true
      lastPointer.current = { x: e.clientX, y: e.clientY }
      setCursor('grabbing')
      e.preventDefault()
    }

    const onMouseMove = (e: MouseEvent) => {
      if (!isPanning.current) return
      const dx = e.clientX - lastPointer.current.x
      const dy = e.clientY - lastPointer.current.y
      lastPointer.current = { x: e.clientX, y: e.clientY }
      setTransform(t => ({ ...t, x: t.x + dx, y: t.y + dy }))
    }

    const onMouseUp = () => {
      if (!isPanning.current) return
      isPanning.current = false
      const t = activeToolRef.current
      setCursor(spaceHeld.current || t === 'hand' ? 'grab' : t === 'text' ? 'text' : t === 'select' ? 'default' : 'crosshair')
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      setTransform(t => {
        const dir = e.deltaY < 0 ? 1 : -1
        const newScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, t.scale * (dir > 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR)))
        const ratio = newScale / t.scale
        return { scale: newScale, x: mx - (mx - t.x) * ratio, y: my - (my - t.y) * ratio }
      })
    }

    el.addEventListener('mousedown', onMouseDown, true)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('mousedown', onMouseDown, true)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      el.removeEventListener('wheel', onWheel)
    }
  }, [])

  // ── canvas point conversion ───────────────────────────────────────────────

  const getCanvasPoint = (stage: Konva.Stage) => {
    const pos = stage.getPointerPosition()!
    const t = transformRef.current
    return { x: (pos.x - t.x) / t.scale, y: (pos.y - t.y) / t.scale }
  }

  // ── drawing via Konva events ──────────────────────────────────────────────

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (isPanning.current || spaceHeld.current || e.evt.button !== 0) return
    const tool = activeToolRef.current

    // Dismiss quick-connect menu when starting any new action on the stage
    if (qcMenu) { setQcMenu(null); setHoveredElId(null) }

    if (tool === 'select') {
      // Start rubber-band only when clicking the empty canvas (not a shape)
      if (e.target === stageRef.current) {
        const stage = e.target.getStage()!
        const { x, y } = getCanvasPoint(stage)
        drawing.current = { id: '__rb__', startX: x, startY: y }
      }
      return
    }
    if (tool === 'hand' || tool === 'text' || tool === 'curve') return

    const stage = e.target.getStage()!
    const { x, y } = getCanvasPoint(stage)
    const id = crypto.randomUUID()
    drawing.current = { id, startX: x, startY: y }
    setPreview(buildPreview(tool, id, x, y, x, y))
  }

  const handleStageMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = e.target.getStage()!
    const { x, y } = getCanvasPoint(stage)

    if (drawing.current?.id === '__rb__') {
      const { startX, startY } = drawing.current
      setRubberBand({ x: Math.min(startX, x), y: Math.min(startY, y), w: Math.abs(x - startX), h: Math.abs(y - startY) })
      return
    }

    if (polylineRef.current) {
      const { id, pts } = polylineRef.current
      setPreview({ id, type: 'curve', points: [...pts, x, y], style: { ...DEFAULT_STYLE } } as CurveElement)
      return
    }

    if (!drawing.current) return
    const { id, startX, startY } = drawing.current
    setPreview(buildPreview(activeToolRef.current, id, startX, startY, x, y))
  }

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (activeToolRef.current === 'curve') {
      if (isPanning.current || spaceHeld.current) return
      const stage = e.target.getStage()!
      const { x, y } = getCanvasPoint(stage)
      if (!polylineRef.current) {
        const id = crypto.randomUUID()
        polylineRef.current = { id, pts: [x, y] }
      } else {
        polylineRef.current.pts.push(x, y)
      }
      return
    }
    if (activeToolRef.current !== 'select') return
    // Rubber-band just committed a selection — skip the ghost click that follows
    if (rubberBandJustSelected.current) { rubberBandJustSelected.current = false; return }
    if (e.target === stageRef.current) onSelect([])
  }

  const handleStageMouseUp = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (drawing.current?.id === '__rb__') {
      const stage = e.target.getStage()!
      const { x, y } = getCanvasPoint(stage)
      const { startX, startY } = drawing.current
      const rb = { x: Math.min(startX, x), y: Math.min(startY, y), w: Math.abs(x - startX), h: Math.abs(y - startY) }
      if (rb.w > 4 || rb.h > 4) {
        const hits = elements.filter(el => rectsOverlap(getElRect(el), rb))
        if (hits.length > 0) {
          rubberBandJustSelected.current = true
          onSelect(hits.map(el => el.id))
        }
      }
      drawing.current = null
      setRubberBand(null)
      return
    }

    if (!drawing.current || !preview) return
    const { startX, startY, id } = drawing.current
    drawing.current = null

    const stage = e.target.getStage()!
    const { x: ex, y: ey } = getCanvasPoint(stage)
    const finalEl = buildPreview(activeToolRef.current, id, startX, startY, ex, ey)

    if (!isShapeTooSmall(finalEl)) onAddElement(finalEl)
    setPreview(null)
  }

  const handleStageDblClick = (_e: Konva.KonvaEventObject<MouseEvent>) => {
    if (activeToolRef.current !== 'curve') return
    if (!polylineRef.current) return
    const { id, pts } = polylineRef.current
    // The click event just before dblclick added a duplicate point — remove it
    const trimmed = pts.slice(0, -2)
    if (trimmed.length >= 4) {
      onAddElementRef.current({ id, type: 'curve', points: trimmed, style: { ...DEFAULT_STYLE } } as CurveElement)
    }
    polylineRef.current = null
    setPreview(null)
  }

  // ── render ────────────────────────────────────────────────────────────────

  const spacing = GRID_SIZE * transform.scale

  return (
    <div
      ref={containerRef}
      style={{ position: 'relative', width, height, overflow: 'hidden', cursor }}
    >
      {/* Dot grid */}
      <div
        style={{
          position: 'absolute', inset: 0,
          backgroundColor: '#fafafa',
          backgroundImage: 'radial-gradient(circle, #c5cad6 1.2px, transparent 1.2px)',
          backgroundSize: `${spacing}px ${spacing}px`,
          backgroundPosition: `${mod(transform.x, spacing)}px ${mod(transform.y, spacing)}px`,
          pointerEvents: 'none',
        }}
      />

      {/* Konva Stage */}
      <Stage
        ref={stageRef}
        width={width}
        height={height}
        x={transform.x}
        y={transform.y}
        scaleX={transform.scale}
        scaleY={transform.scale}
        style={{ position: 'absolute', top: 0, left: 0 }}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onClick={handleStageClick}
        onDblClick={handleStageDblClick}
      >
        <Layer>
          {elements.map(el => (
            <ShapeNode
              key={el.id}
              el={el}
              draggable={activeTool === 'select'}
              handlers={{
                ...(activeTool === 'select' ? {
                  onClick: (shiftKey: boolean) => {
                    if (shiftKey) {
                      if (selectedIds.includes(el.id)) {
                        onSelect(selectedIds.filter(id => id !== el.id))
                      } else {
                        onSelect([...selectedIds, el.id])
                      }
                    } else {
                      onSelect([el.id])
                    }
                  },
                  onDragEnd: (updated: DrawElement) => {
                    if (selectedIds.length <= 1) { onUpdateElement(updated); return }
                    if (multiDragCommitted.current) return
                    multiDragCommitted.current = true
                    const original = elements.find(el => el.id === updated.id)!
                    const dx = primaryX(updated) - primaryX(original)
                    const dy = primaryY(updated) - primaryY(original)
                    onReplaceElements(elements.map(e => {
                      if (e.id === updated.id) return updated
                      return selectedIds.includes(e.id) ? shiftElement(e, dx, dy) : e
                    }))
                  },
                  onTransformEnd: (updated: DrawElement) => onUpdateElement(updated),
                  onDblClick: el.type === 'text'
                    ? () => editTextElement(el as TextElement)
                    : undefined,
                } : {}),
                onMouseEnter: () => showHandles(el.id),
                onMouseLeave: scheduleHideHandles,
              }}
            />
          ))}
          {preview && <ShapeNode key="preview" el={preview} />}
          {rubberBand && rubberBand.w > 0 && rubberBand.h > 0 && (
            <Rect
              x={rubberBand.x} y={rubberBand.y}
              width={rubberBand.w} height={rubberBand.h}
              fill="rgba(99,102,241,0.07)"
              stroke="#6366f1"
              strokeWidth={1 / transform.scale}
              dash={[4 / transform.scale, 3 / transform.scale]}
              listening={false}
            />
          )}
          {/* Quick-connect handles */}
          {hoveredElId && !rubberBand && (() => {
            const srcEl = elements.find(el => el.id === hoveredElId)
            if (!srcEl || srcEl.type === 'line' || srcEl.type === 'arrow' || srcEl.type === 'curve' || srcEl.type === 'text') return null
            const r = getElRect(srcEl)
            const pad = 22 / transform.scale
            const handles: Array<{ dir: 'n'|'s'|'e'|'w'; cx: number; cy: number }> = [
              { dir: 'n', cx: r.x + r.w / 2, cy: r.y - pad },
              { dir: 's', cx: r.x + r.w / 2, cy: r.y + r.h + pad },
              { dir: 'e', cx: r.x + r.w + pad, cy: r.y + r.h / 2 },
              { dir: 'w', cx: r.x - pad,       cy: r.y + r.h / 2 },
            ]
            return handles.map(h => (
              <QCHandle
                key={h.dir}
                x={h.cx} y={h.cy} dir={h.dir}
                scale={transform.scale}
                onEnter={() => { if (hideHandlesTimer.current) clearTimeout(hideHandlesTimer.current) }}
                onLeave={scheduleHideHandles}
                onClick={() => {
                  if (hideHandlesTimer.current) clearTimeout(hideHandlesTimer.current)
                  const bRect = containerRef.current!.getBoundingClientRect()
                  const sx = bRect.left + h.cx * transform.scale + transform.x
                  const sy = bRect.top  + h.cy * transform.scale + transform.y
                  setQcMenu({ sourceElId: hoveredElId, dir: h.dir, screenX: sx, screenY: sy })
                }}
              />
            ))
          })()}
          <Transformer
            ref={transformerRef}
            rotateEnabled={false}
            keepRatio={false}
            borderStroke="#6366f1"
            borderStrokeWidth={1}
            anchorStroke="#6366f1"
            anchorFill="#ffffff"
            anchorSize={8}
            anchorCornerRadius={2}
            anchorStrokeWidth={1}
            boundBoxFunc={(oldBox, newBox) =>
              Math.abs(newBox.width) < 4 || Math.abs(newBox.height) < 4 ? oldBox : newBox
            }
          />
        </Layer>
      </Stage>

      {/* Quick-connect menu (portaled to body so it escapes overflow:hidden) */}
      {qcMenu && (() => {
        const srcEl = elements.find(el => el.id === qcMenu.sourceElId)
        if (!srcEl) return null
        return createPortal(
          <QCMenu
            screenX={qcMenu.screenX} screenY={qcMenu.screenY}
            onEnter={() => { if (hideHandlesTimer.current) clearTimeout(hideHandlesTimer.current) }}
            onLeave={scheduleHideHandles}
            onClose={() => { setQcMenu(null); setHoveredElId(null) }}
            onCreate={(newType, connType) => {
              const { newEl, connEl } = buildQuickConnection(srcEl, qcMenu.dir, newType, connType)
              onReplaceElements([...elements, connEl, newEl])
              onSelect([newEl.id])
              setQcMenu(null)
              setHoveredElId(null)
            }}
          />,
          document.documentElement,
        )
      })()}

      {/* Empty canvas hint */}
      {elements.length === 0 && !preview && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          pointerEvents: 'none', userSelect: 'none',
        }}>
          <div style={{ textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
            <div style={{ fontSize: 13, color: '#94a3b8', fontWeight: 500, marginBottom: 6 }}>
              Start drawing
            </div>
            <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.7 }}>
              R rect · O circle · D diamond · L line · A arrow · T text
            </div>
            <div style={{ fontSize: 11, color: '#e2e8f0', marginTop: 4 }}>
              Scroll to zoom · Space+drag to pan · [ ] to step zoom
            </div>
          </div>
        </div>
      )}

      {/* Zoom controls */}
      <div style={{
        position: 'absolute', bottom: 10, left: 12,
        display: 'flex', alignItems: 'center', gap: 2,
        fontFamily: 'system-ui, sans-serif', userSelect: 'none',
      }}>
        <ZoomBtn onClick={() => zoomBy(1 / ZOOM_FACTOR)} title="Zoom out ([)">-</ZoomBtn>
        <button
          title="Reset zoom (\\)"
          onClick={zoomReset}
          style={{
            fontSize: 11, color: '#94a3b8', background: 'transparent', border: 'none',
            cursor: 'pointer', padding: '2px 4px', borderRadius: 4,
            minWidth: 36, textAlign: 'center',
          }}
        >
          {Math.round(transform.scale * 100)}%
        </button>
        <ZoomBtn onClick={() => zoomBy(ZOOM_FACTOR)} title="Zoom in (])">+</ZoomBtn>
      </div>
    </div>
  )
})

// ─── quick-connect handle (Konva) ────────────────────────────────────────────

function QCHandle({ x, y, dir, scale, onEnter, onLeave, onClick }: {
  x: number; y: number; dir: 'n'|'s'|'e'|'w'; scale: number
  onEnter: () => void; onLeave: () => void; onClick: () => void
}) {
  const [hovered, setHovered] = useState(false)
  const r = Math.max(6, 11 / scale)
  const a = Math.max(3, 5.5 / scale)
  const arrowPts: Record<string, number[]> = {
    n: [-a, a * 0.65, a, a * 0.65, 0, -a * 0.65],
    s: [-a, -a * 0.65, a, -a * 0.65, 0, a * 0.65],
    e: [-a * 0.65, -a, -a * 0.65, a, a * 0.65, 0],
    w: [a * 0.65, -a, a * 0.65, a, -a * 0.65, 0],
  }
  return (
    <Group
      x={x} y={y}
      onClick={(e) => { e.cancelBubble = true; onClick() }}
      onMouseEnter={() => { setHovered(true); onEnter() }}
      onMouseLeave={() => { setHovered(false); onLeave() }}
    >
      <Ellipse
        radiusX={r} radiusY={r}
        fill={hovered ? 'rgba(99,102,241,0.35)' : 'rgba(99,102,241,0.18)'}
        stroke="#6366f1"
        strokeWidth={Math.max(0.5, 1.5 / scale)}
      />
      <Line points={arrowPts[dir]} closed fill="#6366f1" strokeWidth={0} listening={false} />
    </Group>
  )
}

// ─── quick-connect popup menu (DOM, portaled to body) ─────────────────────────

type QCShape = 'rectangle' | 'diamond' | 'text'
type QCConn  = 'line' | 'dashed' | 'arrow'

function QCMenu({ screenX, screenY, onEnter, onLeave, onClose, onCreate }: {
  screenX: number; screenY: number
  onEnter: () => void; onLeave: () => void; onClose: () => void
  onCreate: (shape: QCShape, conn: QCConn) => void
}) {
  const [connType, setConnType] = useState<QCConn>('arrow')
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) onClose()
    }
    window.addEventListener('mousedown', handler, true)
    return () => window.removeEventListener('mousedown', handler, true)
  }, [onClose])

  const shapes: Array<{ type: QCShape; label: string; title: string }> = [
    { type: 'rectangle', label: '□', title: 'Rectangle' },
    { type: 'diamond',   label: '◇', title: 'Diamond' },
    { type: 'text',      label: 'T', title: 'Text' },
  ]
  const conns: Array<{ type: QCConn; label: string; title: string }> = [
    { type: 'line',   label: '─',  title: 'Line' },
    { type: 'dashed', label: '╌',  title: 'Dashed' },
    { type: 'arrow',  label: '→',  title: 'Arrow' },
  ]

  return (
    <div
      ref={menuRef}
      data-floatdraw-menu="true"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      style={{
        position: 'fixed',
        left: screenX + 18,
        top: screenY - 44,
        zIndex: 2147483647,
        background: '#1e1e2e',
        borderRadius: 8,
        padding: '6px 6px 5px',
        boxShadow: '0 6px 24px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.09)',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        userSelect: 'none',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div style={{ display: 'flex', gap: 3 }}>
        {shapes.map(s => (
          <QCBtn key={s.type} title={s.title} onClick={() => onCreate(s.type, connType)}>
            {s.label}
          </QCBtn>
        ))}
      </div>
      <div style={{ height: 1, background: 'rgba(255,255,255,0.08)', margin: '1px 0' }} />
      <div style={{ display: 'flex', gap: 3 }}>
        {conns.map(c => (
          <QCBtn key={c.type} title={c.title} active={connType === c.type} onClick={() => setConnType(c.type)}>
            {c.label}
          </QCBtn>
        ))}
      </div>
    </div>
  )
}

function QCBtn({ children, title, active, onClick }: {
  children: React.ReactNode; title: string; active?: boolean; onClick: () => void
}) {
  const [hov, setHov] = useState(false)
  return (
    <button
      title={title}
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: 32, height: 28, border: 'none', borderRadius: 5,
        background: active ? '#6366f1' : hov ? 'rgba(99,102,241,0.28)' : 'rgba(255,255,255,0.06)',
        color: active ? '#fff' : '#e2e8f0',
        cursor: 'pointer', fontSize: 15,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'background 0.1s',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      {children}
    </button>
  )
}

// ─── buildQuickConnection ─────────────────────────────────────────────────────

function buildQuickConnection(
  srcEl: DrawElement,
  dir: 'n'|'s'|'e'|'w',
  newType: QCShape,
  connType: QCConn,
): { newEl: DrawElement; connEl: DrawElement } {
  const src = getElRect(srcEl)
  const GAP = 80
  const NW = 120, NH = 60

  let nx = 0, ny = 0, cx1 = 0, cy1 = 0, cx2 = 0, cy2 = 0
  const nh = newType === 'text' ? 24 : NH

  switch (dir) {
    case 'e':
      nx = src.x + src.w + GAP; ny = src.y + src.h / 2 - nh / 2
      cx1 = src.x + src.w; cy1 = src.y + src.h / 2
      cx2 = nx;             cy2 = ny + nh / 2
      break
    case 'w':
      nx = src.x - GAP - NW; ny = src.y + src.h / 2 - nh / 2
      cx1 = src.x;           cy1 = src.y + src.h / 2
      cx2 = nx + NW;         cy2 = ny + nh / 2
      break
    case 's':
      nx = src.x + src.w / 2 - NW / 2; ny = src.y + src.h + GAP
      cx1 = src.x + src.w / 2;          cy1 = src.y + src.h
      cx2 = nx + NW / 2;                cy2 = ny
      break
    case 'n':
      nx = src.x + src.w / 2 - NW / 2; ny = src.y - GAP - nh
      cx1 = src.x + src.w / 2;          cy1 = src.y
      cx2 = nx + NW / 2;                cy2 = ny + nh
      break
  }

  let newEl: DrawElement
  if (newType === 'rectangle') {
    newEl = buildRect(crypto.randomUUID(), nx, ny, nx + NW, ny + NH)
  } else if (newType === 'diamond') {
    newEl = buildDiamond(crypto.randomUUID(), nx, ny, nx + NW, ny + NH)
  } else {
    newEl = {
      id: crypto.randomUUID(), type: 'text',
      x: nx, y: ny, text: 'Text', fontSize: 16,
      style: { ...DEFAULT_STYLE, fill: DEFAULT_STYLE.stroke, stroke: 'transparent', strokeWidth: 0 },
    } as TextElement
  }

  const opposite: Record<string, 'n'|'s'|'e'|'w'> = { n: 's', s: 'n', e: 'w', w: 'e' }
  const connEl: DrawElement = {
    id: crypto.randomUUID(),
    type: connType === 'arrow' ? 'arrow' : 'line',
    x1: cx1, y1: cy1, x2: cx2, y2: cy2,
    style: { ...DEFAULT_STYLE, ...(connType === 'dashed' ? { dash: true } : {}) },
    startId: srcEl.id,
    startDir: dir,
    endId: newEl.id,
    endDir: opposite[dir],
  } as LineElement

  return { newEl, connEl }
}

// ─── zoom button ─────────────────────────────────────────────────────────────

function ZoomBtn({ onClick, title, children }: { onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button
      title={title}
      onClick={onClick}
      style={{
        width: 20, height: 20, borderRadius: 4, border: 'none', background: 'transparent',
        color: '#94a3b8', cursor: 'pointer', fontSize: 14, lineHeight: 1,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
      }}
    >
      {children}
    </button>
  )
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function buildPreview(tool: ToolType, id: string, x1: number, y1: number, x2: number, y2: number): DrawElement {
  switch (tool) {
    case 'rectangle':    return buildRect(id, x1, y1, x2, y2)
    case 'circle':       return buildCircle(id, x1, y1, x2, y2)
    case 'diamond':      return buildDiamond(id, x1, y1, x2, y2)
    case 'line':         return buildLine(id, 'line', x1, y1, x2, y2)
    case 'dashed-line':  return { ...buildLine(id, 'line', x1, y1, x2, y2), style: { ...DEFAULT_STYLE, dash: true } }
    case 'arrow':        return buildLine(id, 'arrow', x1, y1, x2, y2)
    case 'dashed-arrow': return { ...buildLine(id, 'arrow', x1, y1, x2, y2), style: { ...DEFAULT_STYLE, dash: true } }
    default:             return buildRect(id, x1, y1, x2, y2)
  }
}


function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

function primaryX(el: DrawElement): number {
  switch (el.type) {
    case 'line': case 'arrow': return el.x1
    case 'curve': return el.points[0]
    default: return (el as { x: number }).x
  }
}
function primaryY(el: DrawElement): number {
  switch (el.type) {
    case 'line': case 'arrow': return el.y1
    case 'curve': return el.points[1]
    default: return (el as { y: number }).y
  }
}

function shiftElement(el: DrawElement, dx: number, dy: number): DrawElement {
  switch (el.type) {
    case 'line': case 'arrow':
      return { ...el, x1: el.x1 + dx, y1: el.y1 + dy, x2: el.x2 + dx, y2: el.y2 + dy }
    case 'curve':
      return { ...el, points: el.points.map((v, i) => v + (i % 2 === 0 ? dx : dy)) }
    default:
      return { ...el, x: (el as { x: number }).x + dx, y: (el as { y: number }).y + dy } as DrawElement
  }
}

function isShapeTooSmall(el: DrawElement): boolean {
  switch (el.type) {
    case 'rectangle': return el.width < MIN_SHAPE_SIZE || el.height < MIN_SHAPE_SIZE
    case 'circle':    return el.radiusX < MIN_SHAPE_SIZE || el.radiusY < MIN_SHAPE_SIZE
    case 'diamond':   return el.width < MIN_SHAPE_SIZE || el.height < MIN_SHAPE_SIZE
    case 'line': case 'arrow': {
      const dx = el.x2 - el.x1, dy = el.y2 - el.y1
      return Math.sqrt(dx * dx + dy * dy) < MIN_SHAPE_SIZE * 2
    }
    default: return false
  }
}
