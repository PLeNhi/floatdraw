import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from '../App'
import { loadButtonPosition } from '../services/storage'

async function mount() {
  console.log('[FloatDraw] content script loaded')

  if (document.getElementById('floatdraw-root')) return

  const saved = await loadButtonPosition().catch((err) => {
    console.error('[FloatDraw] storage error:', err)
    return null
  })
  const initialPosition = saved ?? {
    x: window.innerWidth - 80,
    y: Math.floor(window.innerHeight / 3),
  }

  const root = document.createElement('div')
  root.id = 'floatdraw-root'
  root.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;'
  document.documentElement.appendChild(root)

  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <App buttonInitialPosition={initialPosition} />
    </React.StrictMode>,
  )
  console.log('[FloatDraw] mounted at', initialPosition)
}

mount()
