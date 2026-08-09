import React, { useEffect, useState } from 'react'
import { FloatingButton } from './components/FloatingButton/FloatingButton'
import { FloatingCanvas } from './components/FloatingCanvas/FloatingCanvas'
import { loadCanvasState, saveCanvasState } from './services/storage'
import type { CanvasState, Position } from './types'

function defaultCanvasState(): CanvasState {
  const w = Math.min(860, Math.floor(window.innerWidth * 0.85))
  const h = Math.min(540, Math.floor(window.innerHeight * 0.8))
  return {
    position: {
      x: Math.floor((window.innerWidth - w) / 2),
      y: Math.floor((window.innerHeight - h) / 2),
    },
    size: { width: w, height: h },
  }
}

interface Props {
  buttonInitialPosition: Position
}

export function App({ buttonInitialPosition }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [canvasState, setCanvasState] = useState<CanvasState | null>(null)

  useEffect(() => {
    loadCanvasState().then(setCanvasState)
  }, [])

  const handleStateChange = (state: CanvasState) => {
    setCanvasState(state)
    saveCanvasState(state)
  }

  return (
    <>
      {!isOpen && (
        <FloatingButton
          initialPosition={buttonInitialPosition}
          onOpen={() => setIsOpen(true)}
        />
      )}
      {isOpen && (
        <FloatingCanvas
          initialState={canvasState ?? defaultCanvasState()}
          onClose={() => setIsOpen(false)}
          onStateChange={handleStateChange}
        />
      )}
    </>
  )
}
