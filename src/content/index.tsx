import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from '../App'
import { loadButtonPosition } from '../services/storage'

async function mount() {
  // Only injected when the toolbar icon got no answer from this tab, so an existing root is a dead copy
  // left by a previous version of the extension (reloaded/updated): replace it.
  document.getElementById('floatdraw-root')?.remove()

  const saved = await loadButtonPosition().catch((err) => {
    console.error('[FloatDraw] storage error:', err)
    return null
  })
  const initialPosition = saved ?? {
    x: window.innerWidth - 80,
    y: Math.floor(window.innerHeight / 3),
  }

  const host = document.createElement('div')
  host.id = 'floatdraw-root'
  host.dir = 'ltr'
  host.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;'

  // Shadow DOM keeps host-page CSS out of the UI (and ours out of the page)
  const shadow = host.attachShadow({ mode: 'open' })
  const reset = document.createElement('style')
  reset.textContent = ':host{all:initial}'
  const mountPoint = document.createElement('div')
  shadow.append(reset, mountPoint)
  document.documentElement.appendChild(host)
  // keep keystrokes made in our UI away from the host page's shortcuts; Excalidraw's own listeners sit deeper
  // and already ran. keydown only: Excalidraw listens for keyup on document.
  host.addEventListener('keydown', (e) => e.stopPropagation())

  ReactDOM.createRoot(mountPoint).render(
    <React.StrictMode>
      <App buttonInitialPosition={initialPosition} />
    </React.StrictMode>,
  )
}

mount()
