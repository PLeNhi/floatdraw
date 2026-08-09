import React from 'react'
import { useDraggable } from '../../hooks/useDraggable'
import type { Position } from '../../types'

const BUTTON_SIZE = 56

interface Props {
  initialPosition: Position
  onOpen: () => void
}

const PencilIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
  </svg>
)

export function FloatingButton({ initialPosition, onOpen }: Props) {
  const { position, isDragging, hasDragged, handleMouseDown } =
    useDraggable(initialPosition)

  const handleClick = () => {
    if (hasDragged.current) return
    onOpen()
  }

  const style: React.CSSProperties = {
    position: 'fixed',
    left: position.x,
    top: position.y,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: isDragging ? 'grabbing' : 'grab',
    zIndex: 2147483647,
    boxShadow: isDragging
      ? '0 8px 28px rgba(99, 102, 241, 0.65)'
      : '0 4px 16px rgba(99, 102, 241, 0.45)',
    transform: isDragging ? 'scale(1.08)' : 'scale(1)',
    transition: isDragging
      ? 'box-shadow 0.1s, transform 0.1s'
      : 'left 0.32s cubic-bezier(0.34, 1.56, 0.64, 1), top 0.32s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s, transform 0.15s',
    userSelect: 'none',
    touchAction: 'none',
    border: 'none',
    outline: 'none',
    pointerEvents: 'all',
  }

  return (
    <div
      style={style}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      title="FloatDraw — kéo để di chuyển, click để mở canvas"
    >
      <PencilIcon />
    </div>
  )
}
