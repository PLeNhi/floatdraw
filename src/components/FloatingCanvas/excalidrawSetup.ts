import css from '@excalidraw/excalidraw/index.css?inline'

// Fonts are bundled under dist/fonts (see vite.config.ts); Excalidraw falls back to its CDN for anything missing (e.g. Xiaolai/CJK)
window.EXCALIDRAW_ASSET_PATH = chrome.runtime.getURL('/')

const FONT_FACE = /@font-face\{[^}]*\}/g

// @font-face is ignored inside a shadow tree and :root never matches there, so split/rewrite the stylesheet
export function injectExcalidrawStyles(shadow: ShadowRoot) {
  if (shadow.querySelector('style[data-excalidraw]')) return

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
    .replace(/:root/g, ':host')
  shadow.appendChild(style)
}
