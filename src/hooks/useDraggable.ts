import { useCallback, useEffect, useRef, useState } from 'react'
import type { Position } from '../types'
import { saveButtonPosition } from '../services/storage'

const BUTTON_SIZE = 56
const EDGE_MARGIN = 16
const DRAG_THRESHOLD = 4

function snapToEdge(pos: Position): Position {
  const { innerWidth, innerHeight } = window
  const snappedX =
    pos.x + BUTTON_SIZE / 2 < innerWidth / 2
      ? EDGE_MARGIN
      : innerWidth - BUTTON_SIZE - EDGE_MARGIN
  const clampedY = Math.max(
    EDGE_MARGIN,
    Math.min(innerHeight - BUTTON_SIZE - EDGE_MARGIN, pos.y),
  )
  return { x: snappedX, y: clampedY }
}

export function useDraggable(initialPosition: Position) {
  const [position, setPosition] = useState(initialPosition)
  const [isDragging, setIsDragging] = useState(false)

  // refs used inside event handlers to avoid stale closures
  const dragging = useRef(false)
  const hasDragged = useRef(false)
  const dragOffset = useRef({ x: 0, y: 0 })
  const currentPos = useRef(initialPosition)

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    dragging.current = true
    hasDragged.current = false
    setIsDragging(true)
    dragOffset.current = {
      x: e.clientX - currentPos.current.x,
      y: e.clientY - currentPos.current.y,
    }
    e.preventDefault()
    e.stopPropagation()
  }, [])

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragging.current) return
      const newPos = {
        x: e.clientX - dragOffset.current.x,
        y: e.clientY - dragOffset.current.y,
      }
      if (
        !hasDragged.current &&
        (Math.abs(newPos.x - currentPos.current.x) > DRAG_THRESHOLD ||
          Math.abs(newPos.y - currentPos.current.y) > DRAG_THRESHOLD)
      ) {
        hasDragged.current = true
      }
      currentPos.current = newPos
      setPosition({ ...newPos })
    }

    const handleMouseUp = () => {
      if (!dragging.current) return
      dragging.current = false
      setIsDragging(false)
      if (hasDragged.current) {
        const snapped = snapToEdge(currentPos.current)
        currentPos.current = snapped
        setPosition(snapped)
        saveButtonPosition(snapped)
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [])

  return { position, isDragging, hasDragged, handleMouseDown }
}
