import css from '@excalidraw/excalidraw/index.css?inline'

// Fonts are bundled under dist/fonts (see vite.config.ts); Excalidraw falls back to its CDN for anything missing (e.g. Xiaolai/CJK)
window.EXCALIDRAW_ASSET_PATH = chrome.runtime.getURL('/')

const FONT_FACE = /@font-face\{[^}]*\}/g

const RETARGETED_EVENTS = new Set(['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'click'])

function withRealTarget(e: Event): Event {
  const target = e.composedPath()[0]
  if (!target || target === e.target) return e
  return new Proxy(e, {
    get(ev, prop) {
      if (prop === 'target') return target
      const value = Reflect.get(ev, prop, ev)
      return typeof value === 'function' ? value.bind(ev) : value
    },
  })
}

// Listeners on document/window see event.target retargeted to our shadow host, so Excalidraw's
// "click outside" checks (ref.contains(e.target)) treat every click inside the canvas as outside and close
// menus before their items can be clicked. Give those listeners the real target. Isolated world only:
// the host page's own listeners are untouched.
// shortcut: monkey-patches Excalidraw's environment, re-test menus/popovers on every Excalidraw upgrade
function patchShadowRetargeting() {
  for (const obj of [document, window] as EventTarget[]) {
    const add = obj.addEventListener.bind(obj)
    const remove = obj.removeEventListener.bind(obj)
    const wrappers = new WeakMap<EventListenerOrEventListenerObject, EventListener>()
    obj.addEventListener = (type, listener, options) => {
      if (!listener || !RETARGETED_EVENTS.has(type)) return add(type, listener, options)
      let wrapped = wrappers.get(listener)
      if (!wrapped) {
        wrapped =
          typeof listener === 'function'
            ? (e) => listener.call(obj, withRealTarget(e))
            : (e) => listener.handleEvent(withRealTarget(e))
        wrappers.set(listener, wrapped)
      }
      add(type, wrapped, options)
    }
    obj.removeEventListener = (type, listener, options) =>
      remove(type, (listener && wrappers.get(listener)) ?? listener, options)
  }

  // with the real target, `document.documentElement.contains(target)` is false for shadow nodes, which
  // Excalidraw reads as "detached node, ignore". Make it shadow-aware.
  const root = document.documentElement
  root.contains = (node) => !!node && node.getRootNode({ composed: true }) === document
}

export function setupExcalidraw(shadow: ShadowRoot) {
  if (shadow.querySelector('style[data-excalidraw]')) return

  // Excalidraw portals modals (export, help…) and tooltips into document.body, i.e. outside our shadow tree:
  // unstyled, and counted as clicks outside the canvas. Content scripts run in an isolated world, so this
  // override is invisible to the host page and only redirects our own code.
  // Full-viewport (modals size themselves to it) but click-through, except for an open modal.
  const portal = document.createElement('div')
  portal.dataset.floatdrawPortal = ''
  portal.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none'
  shadow.appendChild(portal)
  Object.defineProperty(document, 'body', { configurable: true, get: () => portal })
  patchShadowRetargeting()

  // @font-face is ignored inside a shadow tree and :root never matches there, so split/rewrite the stylesheet
  if (!document.getElementById('floatdraw-fonts')) {
    const fonts = document.createElement('style')
    fonts.id = 'floatdraw-fonts'
    fonts.textContent = (css.match(FONT_FACE) ?? [])
      .join('')
      // Vite rewrites the url()s to root-relative /assets/...; on a host page that would hit the site, not the extension
      .replace(/url\(\//g, `url(${chrome.runtime.getURL('/')}`)
    ;(document.head ?? document.documentElement).appendChild(fonts)
  }

  const style = document.createElement('style')
  style.dataset.excalidraw = ''
  style.textContent = css
    .replace(FONT_FACE, '')
    .replace(/:root\[dir=(ltr|rtl)\]/g, ':host([dir=$1])')
    .replace(/:root/g, ':host') +
    '[data-floatdraw-portal]>.excalidraw-modal-container{pointer-events:auto}' +
    // no prop hides the Library button in 0.18
    '.excalidraw .default-sidebar-trigger{display:none}'
  shadow.appendChild(style)
}
