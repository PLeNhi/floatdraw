import type { DrawElement } from '../types/elements'

// ─── shared helpers ───────────────────────────────────────────────────────────

export function getBoundsOfAll(elements: DrawElement[]) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity
  for (const el of elements) {
    const b = elBounds(el)
    x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y)
    x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h)
  }
  return { x1, y1, x2, y2 }
}

function elBounds(el: DrawElement) {
  switch (el.type) {
    case 'rectangle': return { x: el.x, y: el.y, w: el.width, h: el.height }
    case 'circle':    return { x: el.x, y: el.y, w: el.radiusX * 2, h: el.radiusY * 2 }
    case 'diamond':   return { x: el.x, y: el.y, w: el.width, h: el.height }
    case 'line': case 'arrow': {
      const x = Math.min(el.x1, el.x2), y = Math.min(el.y1, el.y2)
      return { x, y, w: Math.abs(el.x2 - el.x1), h: Math.abs(el.y2 - el.y1) }
    }
    case 'curve': {
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity
      for (let i = 0; i < el.points.length; i += 2) {
        x1 = Math.min(x1, el.points[i]);   x2 = Math.max(x2, el.points[i])
        y1 = Math.min(y1, el.points[i+1]); y2 = Math.max(y2, el.points[i+1])
      }
      return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
    }
    case 'text': return { x: el.x, y: el.y, w: el.text.length * el.fontSize * 0.6, h: el.fontSize * 1.5 }
  }
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.documentElement.appendChild(a)
  a.click(); a.remove()
  URL.revokeObjectURL(url)
}

export function downloadDataURL(dataURL: string, filename: string) {
  const a = document.createElement('a')
  a.href = dataURL; a.download = filename
  document.documentElement.appendChild(a)
  a.click(); a.remove()
}

// ─── SVG export ───────────────────────────────────────────────────────────────

function escapeXML(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function elToSVG(el: DrawElement, ox: number, oy: number): string {
  const s = el.style
  const fill = s.fill === 'transparent' ? 'none' : s.fill
  const base = `stroke="${s.stroke}" stroke-width="${s.strokeWidth}" fill="${fill}" opacity="${s.opacity}"`

  switch (el.type) {
    case 'rectangle':
      return `<rect x="${el.x - ox}" y="${el.y - oy}" width="${el.width}" height="${el.height}" ${base}/>`
    case 'circle':
      return `<ellipse cx="${el.x + el.radiusX - ox}" cy="${el.y + el.radiusY - oy}" rx="${el.radiusX}" ry="${el.radiusY}" ${base}/>`
    case 'diamond': {
      const x = el.x - ox, y = el.y - oy
      const pts = `${x + el.width / 2},${y} ${x + el.width},${y + el.height / 2} ${x + el.width / 2},${y + el.height} ${x},${y + el.height / 2}`
      return `<polygon points="${pts}" ${base}/>`
    }
    case 'curve': {
      const d = el.points.reduce((acc, v, i) => {
        const c = i % 2 === 0 ? v - ox : v - oy
        return acc + (i === 0 ? `M ${c}` : i === 1 ? `,${c}` : i % 2 === 0 ? ` L ${c}` : `,${c}`)
      }, '')
      return `<path d="${d}" ${base} fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    }
    case 'line':
      return `<line x1="${el.x1 - ox}" y1="${el.y1 - oy}" x2="${el.x2 - ox}" y2="${el.y2 - oy}" ${base}${s.dash ? ' stroke-dasharray="8,5"' : ''}/>`
    case 'arrow':
      return `<line x1="${el.x1 - ox}" y1="${el.y1 - oy}" x2="${el.x2 - ox}" y2="${el.y2 - oy}" ${base} marker-end="url(#arr-e)"${s.dash ? ' stroke-dasharray="8,5"' : ''}/>`
    case 'text': {
      const lh = el.fontSize * 1.5
      const tspans = el.text.split('\n').map((line, i) =>
        `<tspan x="${el.x - ox}" dy="${i === 0 ? 0 : lh}">${escapeXML(line)}</tspan>`
      ).join('')
      const ff = el.fontFamily ?? 'system-ui,sans-serif'
      const fw = el.bold ? ' font-weight="bold"' : ''
      const fi = el.italic ? ' font-style="italic"' : ''
      const td = el.underline ? ' text-decoration="underline"' : ''
      const ta = el.align && el.align !== 'left' ? ` text-anchor="${el.align === 'center' ? 'middle' : 'end'}"` : ''
      return `<text x="${el.x - ox}" y="${el.y - oy + el.fontSize}" font-size="${el.fontSize}" font-family="${ff}"${fw}${fi}${td}${ta} fill="${s.fill}" opacity="${s.opacity}">${tspans}</text>`
    }
  }
}

function sanitize(name: string) {
  return name.trim().replace(/[/\\:*?"<>|]/g, '_') || 'floatdraw'
}

export function exportSVG(elements: DrawElement[], filename = 'floatdraw') {
  if (elements.length === 0) return
  const { x1, y1, x2, y2 } = getBoundsOfAll(elements)
  const pad = 24
  const ox = x1 - pad, oy = y1 - pad
  const w = x2 - x1 + pad * 2, h = y2 - y1 + pad * 2

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <marker id="arr-e" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
      <polygon points="0 0,8 3,0 6" fill="#1e1e2e"/>
    </marker>
    <marker id="arr-s" markerWidth="8" markerHeight="6" refX="0" refY="3" orient="auto-start-reverse">
      <polygon points="0 0,8 3,0 6" fill="#1e1e2e"/>
    </marker>
  </defs>
  ${elements.map(el => elToSVG(el, ox, oy)).join('\n  ')}
</svg>`

  download(new Blob([svg], { type: 'image/svg+xml' }), `${sanitize(filename)}.svg`)
}

// ─── JSON export ──────────────────────────────────────────────────────────────

export function exportJSON(elements: DrawElement[], filename = 'floatdraw') {
  if (elements.length === 0) return
  download(
    new Blob([JSON.stringify(elements, null, 2)], { type: 'application/json' }),
    `${sanitize(filename)}.json`,
  )
}
