import { Suspense, lazy, useEffect, useState } from 'react'
import { FloatingButton } from './components/FloatingButton/FloatingButton'
import { loadCanvasState, saveCanvasState } from './services/storage'
import type { CanvasState, Position } from './types'

// Excalidraw is a few MB: load it only when the canvas is first opened, not on every page
const FloatingCanvas = lazy(async () => {
  const [{ FloatingCanvas }, { setupExcalidraw }] = await Promise.all([
    import('./components/FloatingCanvas/FloatingCanvas'),
    import('./components/FloatingCanvas/excalidrawSetup'),
  ])
  setupExcalidraw(document.getElementById('floatdraw-root')!.shadowRoot!)
  return { default: FloatingCanvas }
})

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
  // The toolbar icon shows/hides FloatDraw on this tab; it starts hidden and the icon click that
  // injected the app turns it on right away
  const [active, setActive] = useState(false)
  // Both stay mounted after the first open and are only hidden: remounting re-initialised Excalidraw on
  // every open (lag) and reset the button to its page-load position.
  const [hasOpened, setHasOpened] = useState(false)
  const [canvasState, setCanvasState] = useState<CanvasState | null>(null)

  useEffect(() => {
    loadCanvasState().then(setCanvasState)
  }, [])

  // toolbar icon (src/background/index.ts): show/hide the floating button only; the button opens the canvas
  useEffect(() => {
    const onMessage = (msg: unknown, _sender: unknown, sendResponse: (ok: boolean) => void) => {
      if ((msg as { type?: string } | null)?.type !== 'floatdraw:toggle') return
      setActive((a) => !a)
      setIsOpen(false) // hiding FloatDraw also closes the canvas; showing it never opens the canvas
      sendResponse(true)
    }
    chrome.runtime.onMessage.addListener(onMessage)
    return () => chrome.runtime.onMessage.removeListener(onMessage)
  }, [])

  const handleStateChange = (state: CanvasState) => {
    setCanvasState(state)
    saveCanvasState(state)
  }

  return (
    <>
      <div hidden={!active || isOpen}>
        <FloatingButton
          initialPosition={buttonInitialPosition}
          onOpen={() => {
            setHasOpened(true)
            setIsOpen(true)
          }}
        />
      </div>
      {hasOpened && (
        <Suspense fallback={null}>
          <FloatingCanvas
            open={isOpen}
            initialState={canvasState ?? defaultCanvasState()}
            onClose={() => setIsOpen(false)}
            onStateChange={handleStateChange}
          />
        </Suspense>
      )}
    </>
  )
}
