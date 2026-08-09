import type { DrawElement } from '../types/elements'

type Dir = 'n' | 's' | 'e' | 'w'

export function getElRect(el: DrawElement): { x: number; y: number; w: number; h: number } {
  switch (el.type) {
    case 'rectangle': return { x: el.x, y: el.y, w: el.width, h: el.height }
    case 'circle':    return { x: el.x, y: el.y, w: el.radiusX * 2, h: el.radiusY * 2 }
    case 'diamond':   return { x: el.x, y: el.y, w: el.width, h: el.height }
    case 'line': case 'arrow':
      return { x: Math.min(el.x1, el.x2), y: Math.min(el.y1, el.y2), w: Math.abs(el.x2 - el.x1), h: Math.abs(el.y2 - el.y1) }
    case 'curve': {
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity
      for (let i = 0; i < el.points.length; i += 2) {
        x1 = Math.min(x1, el.points[i]); x2 = Math.max(x2, el.points[i])
        y1 = Math.min(y1, el.points[i + 1]); y2 = Math.max(y2, el.points[i + 1])
      }
      return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
    }
    case 'text': return { x: el.x, y: el.y, w: el.text.length * el.fontSize * 0.6, h: el.fontSize * 1.5 }
  }
}

function connectionPoint(rect: { x: number; y: number; w: number; h: number }, dir: Dir) {
  switch (dir) {
    case 'n': return { x: rect.x + rect.w / 2, y: rect.y }
    case 's': return { x: rect.x + rect.w / 2, y: rect.y + rect.h }
    case 'e': return { x: rect.x + rect.w,     y: rect.y + rect.h / 2 }
    case 'w': return { x: rect.x,               y: rect.y + rect.h / 2 }
  }
}

export function syncConnectors(elements: DrawElement[]): DrawElement[] {
  return elements.map(el => {
    if (el.type !== 'line' && el.type !== 'arrow') return el
    let { x1, y1, x2, y2 } = el
    if (el.startId && el.startDir) {
      const src = elements.find(e => e.id === el.startId)
      if (src) { const p = connectionPoint(getElRect(src), el.startDir as Dir); x1 = p.x; y1 = p.y }
    }
    if (el.endId && el.endDir) {
      const tgt = elements.find(e => e.id === el.endId)
      if (tgt) { const p = connectionPoint(getElRect(tgt), el.endDir as Dir); x2 = p.x; y2 = p.y }
    }
    if (x1 === el.x1 && y1 === el.y1 && x2 === el.x2 && y2 === el.y2) return el
    return { ...el, x1, y1, x2, y2 }
  })
}
