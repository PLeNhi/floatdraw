import { useCallback, useEffect, useRef, useState } from 'react'
import type { CanvasState, Position, ResizeDir, Size } from '../types'

const MIN_WIDTH = 320
const MIN_HEIGHT = 240
const TITLE_BAR_HEIGHT = 40

function clamp(pos: Position, size: Size): Position {
  const { innerWidth, innerHeight } = window
  return {
    x: Math.max(-(size.width - 80), Math.min(innerWidth - 80, pos.x)),
    y: Math.max(0, Math.min(innerHeight - TITLE_BAR_HEIGHT, pos.y)),
  }
}

function applyResize(
  start: { x: number; y: number; width: number; height: number },
  dx: number,
  dy: number,
  dir: ResizeDir,
) {
  let { x, y, width, height } = start

  if (dir.includes('n')) {
    const next = Math.max(MIN_HEIGHT, height - dy)
    y = y + (height - next)
    height = next
  }
  if (dir.includes('s')) height = Math.max(MIN_HEIGHT, height + dy)
  if (dir.includes('e')) width = Math.max(MIN_WIDTH, width + dx)
  if (dir.includes('w')) {
    const next = Math.max(MIN_WIDTH, width - dx)
    x = x + (width - next)
    width = next
  }

  return { x, y, width, height }
}

export function useCanvasInteraction(
  initial: CanvasState,
  onChangeEnd: (state: CanvasState) => void,
) {
  const [pos, setPos] = useState(initial.position)
  const [size, setSize] = useState(initial.size)

  // use refs so event handlers never become stale
  const mode = useRef<'idle' | 'drag' | ResizeDir>('idle')
  const dragOffset = useRef({ x: 0, y: 0 })
  const startMouse = useRef({ x: 0, y: 0 })
  const startRect = useRef({ x: 0, y: 0, width: 0, height: 0 })
  const live = useRef({ pos: initial.position, size: initial.size })
  const onChangeEndRef = useRef(onChangeEnd)
  useEffect(() => { onChangeEndRef.current = onChangeEnd })

  const handleDragStart = useCallback((e: React.MouseEvent) => {
    mode.current = 'drag'
    dragOffset.current = {
      x: e.clientX - live.current.pos.x,
      y: e.clientY - live.current.pos.y,
    }
    e.preventDefault()
  }, [])

  const handleResizeStart = useCallback(
    (dir: ResizeDir) => (e: React.MouseEvent) => {
      mode.current = dir
      startMouse.current = { x: e.clientX, y: e.clientY }
      startRect.current = { ...live.current.pos, ...live.current.size }
      e.preventDefault()
      e.stopPropagation()
    },
    [],
  )

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (mode.current === 'idle') return

      if (mode.current === 'drag') {
        const raw = {
          x: e.clientX - dragOffset.current.x,
          y: e.clientY - dragOffset.current.y,
        }
        const clamped = clamp(raw, live.current.size)
        live.current.pos = clamped
        setPos({ ...clamped })
      } else {
        const dx = e.clientX - startMouse.current.x
        const dy = e.clientY - startMouse.current.y
        const r = applyResize(startRect.current, dx, dy, mode.current as ResizeDir)
        live.current.pos = { x: r.x, y: r.y }
        live.current.size = { width: r.width, height: r.height }
        setPos({ x: r.x, y: r.y })
        setSize({ width: r.width, height: r.height })
      }
    }

    const onUp = () => {
      if (mode.current === 'idle') return
      mode.current = 'idle'
      onChangeEndRef.current({ position: live.current.pos, size: live.current.size })
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  return { pos, size, handleDragStart, handleResizeStart }
}
