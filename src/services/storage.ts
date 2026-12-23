import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import type { AppState, BinaryFiles } from '@excalidraw/excalidraw/types'
import type { CanvasState, Position } from '../types'

const POSITION_KEY = 'floatdraw_button_position'
const CANVAS_STATE_KEY = 'floatdraw_canvas_state'

export async function loadButtonPosition(): Promise<Position | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get([POSITION_KEY], (result) => {
      resolve((result[POSITION_KEY] as Position) ?? null)
    })
  })
}

export function saveButtonPosition(position: Position): void {
  chrome.storage.local.set({ [POSITION_KEY]: position })
}

export async function loadCanvasState(): Promise<CanvasState | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get([CANVAS_STATE_KEY], (result) => {
      resolve((result[CANVAS_STATE_KEY] as CanvasState) ?? null)
    })
  })
}

export function saveCanvasState(state: CanvasState): void {
  chrome.storage.local.set({ [CANVAS_STATE_KEY]: state })
}

// One scene shared by every site (chrome.storage is per extension; IndexedDB in a content script is per page origin)
const SCENE_KEY = 'floatdraw_scene'

export interface SavedScene {
  elements: readonly ExcalidrawElement[]
  appState: Partial<AppState>
  files: BinaryFiles
  rev?: string // set on every save; tells this tab's own writes apart from other tabs'
}

// crypto.randomUUID needs a secure context, and a content script shares the page's (http:// sites aren't)
export const randomId = () => Math.random().toString(36).slice(2) + Date.now().toString(36)

const ownRevs = new Set<string>()

export async function loadScene(): Promise<SavedScene | null> {
  const result = await chrome.storage.local.get(SCENE_KEY)
  return (result[SCENE_KEY] as SavedScene | undefined) ?? null
}

export function saveScene(scene: SavedScene): Promise<void> {
  const rev = randomId()
  ownRevs.add(rev)
  return chrome.storage.local.set({ [SCENE_KEY]: { ...scene, rev } })
}

// Scene saved by another tab (or another site's tab). Returns an unsubscribe function.
export function onSceneSavedElsewhere(callback: (scene: SavedScene) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    const scene = changes[SCENE_KEY]?.newValue as SavedScene | undefined
    if (area === 'local' && scene && !(scene.rev && ownRevs.has(scene.rev))) callback(scene)
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}
