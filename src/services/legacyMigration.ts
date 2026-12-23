// One-time import of drawings made with the old Konva canvas (≤ v0.1.0).
// They live in IndexedDB, which for a content script is per site, so each site migrates the first time
// the canvas is opened there. The old data is kept under ARCHIVE_KEY for rollback.
import { ROUNDNESS, convertToExcalidrawElements, getCommonBounds } from '@excalidraw/excalidraw'
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { saveScene, type SavedScene } from './storage'

// ─── legacy format (was src/types/elements.ts) ───────────────────────────────

interface LegacyStyle {
  stroke: string
  strokeWidth: number
  fill: string
  opacity: number
  dash?: boolean
}
type Legacy = { id: string; style: LegacyStyle } & (
  | { type: 'rectangle' | 'diamond'; x: number; y: number; width: number; height: number }
  | { type: 'circle'; x: number; y: number; radiusX: number; radiusY: number }
  | { type: 'line' | 'arrow'; x1: number; y1: number; x2: number; y2: number; startId?: string; endId?: string }
  | { type: 'text'; x: number; y: number; text: string; fontSize: number; align?: 'left' | 'center' | 'right' }
  | { type: 'curve'; points: number[] }
)

// ─── IndexedDB ───────────────────────────────────────────────────────────────

const DB_NAME = 'floatdraw'
const STORE = 'drawings'
const KEY = 'current'
const ARCHIVE_KEY = 'migrated-to-excalidraw'

// Resolves null when this site never had the old canvas, without creating an empty DB on every site.
function openLegacyDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME)
    req.onupgradeneeded = () => req.transaction?.abort()
    req.onsuccess = () => {
      const db = req.result
      if (db.objectStoreNames.contains(STORE)) resolve(db)
      else { db.close(); resolve(null) }
    }
    req.onerror = () => (req.error?.name === 'AbortError' ? resolve(null) : reject(req.error))
  })
}

async function loadLegacy(): Promise<Legacy[]> {
  const db = await openLegacyDB()
  if (!db) return []
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY)
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : [])
      req.onerror = () => reject(req.error)
    })
  } finally {
    db.close()
  }
}

async function archiveLegacy(elements: Legacy[]): Promise<void> {
  const db = await openLegacyDB()
  if (!db) return
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(elements, ARCHIVE_KEY)
      tx.objectStore(STORE).delete(KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

// ─── conversion ──────────────────────────────────────────────────────────────

function toSkeleton(el: Legacy): ExcalidrawElementSkeleton | null {
  const s = el.style ?? ({} as LegacyStyle)
  const common = {
    id: el.id,
    strokeColor: s.stroke ?? '#1e1e2e',
    backgroundColor: s.fill ?? 'transparent',
    fillStyle: 'solid' as const,
    strokeWidth: s.strokeWidth ?? 2,
    strokeStyle: s.dash ? ('dashed' as const) : ('solid' as const),
    opacity: Math.round((s.opacity ?? 1) * 100),
  }
  switch (el.type) {
    case 'rectangle':
    case 'diamond':
      return { ...common, type: el.type, x: el.x, y: el.y, width: el.width, height: el.height }
    case 'circle':
      return { ...common, type: 'ellipse', x: el.x, y: el.y, width: el.radiusX * 2, height: el.radiusY * 2 }
    case 'line':
    case 'arrow':
      return {
        ...common,
        type: el.type,
        backgroundColor: 'transparent',
        x: el.x1,
        y: el.y1,
        points: [[0, 0], [el.x2 - el.x1, el.y2 - el.y1]],
        // only arrows can bind in Excalidraw; old connected lines become free lines
        ...(el.type === 'arrow' && el.startId ? { start: { id: el.startId } } : {}),
        ...(el.type === 'arrow' && el.endId ? { end: { id: el.endId } } : {}),
      } as ExcalidrawElementSkeleton
    case 'text':
      // bold/italic/underline/font family have no Excalidraw equivalent and are dropped
      return {
        ...common,
        type: 'text',
        x: el.x,
        y: el.y,
        text: el.text,
        fontSize: el.fontSize,
        textAlign: el.align ?? 'left',
        strokeColor: s.fill ?? '#1e1e2e',
        backgroundColor: 'transparent',
      }
    case 'curve': {
      if (el.points.length < 4) return null
      const [x0, y0] = el.points
      const points: [number, number][] = []
      for (let i = 0; i + 1 < el.points.length; i += 2) points.push([el.points[i] - x0, el.points[i + 1] - y0])
      return {
        ...common,
        type: 'line',
        backgroundColor: 'transparent',
        x: x0,
        y: y0,
        points,
        roundness: { type: ROUNDNESS.PROPORTIONAL_RADIUS }, // old curves were smoothed (tension 0.5)
      } as ExcalidrawElementSkeleton
    }
    default:
      return null // unknown/corrupt entry
  }
}

export function convertLegacy(legacy: Legacy[]): ExcalidrawElement[] {
  const skeletons = legacy.map(toSkeleton).filter((s): s is ExcalidrawElementSkeleton => s !== null)
  return convertToExcalidrawElements(skeletons, { regenerateIds: false })
}

// Place imported drawings to the right of what's already in the shared scene so they don't overlap.
// Skips ids already present, so a retry after a failed archive step can't duplicate elements.
export function mergeInto(scene: SavedScene | null, converted: ExcalidrawElement[]): SavedScene {
  const existing = scene?.elements ?? []
  const ids = new Set(existing.map((el) => el.id))
  const imported = converted.filter((el) => !ids.has(el.id))
  let dx = 0
  if (existing.length > 0 && imported.length > 0) {
    const [, , existingMaxX] = getCommonBounds(existing)
    const [importedMinX] = getCommonBounds(imported)
    dx = existingMaxX + 100 - importedMinX
  }
  return {
    elements: [...existing, ...imported.map((el) => ({ ...el, x: el.x + dx }))],
    appState: scene?.appState ?? {},
    files: scene?.files ?? {},
  }
}

// Never throws: on any failure the scene is returned unchanged and the old data stays put for a retry.
export async function migrateLegacy(scene: SavedScene | null): Promise<SavedScene | null> {
  try {
    const legacy = await loadLegacy()
    if (legacy.length === 0) return scene
    const merged = mergeInto(scene, convertLegacy(legacy))
    await saveScene(merged)
    await archiveLegacy(legacy) // only once the merged scene is safely stored
    console.info(`[FloatDraw] imported ${legacy.length} elements from the old canvas`)
    return merged
  } catch (err) {
    console.error('[FloatDraw] legacy migration failed, will retry next time:', err)
    return scene
  }
}
