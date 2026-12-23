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
}

export async function loadScene(): Promise<SavedScene | null> {
  const result = await chrome.storage.local.get(SCENE_KEY)
  return (result[SCENE_KEY] as SavedScene | undefined) ?? null
}

export function saveScene(scene: SavedScene): Promise<void> {
  return chrome.storage.local.set({ [SCENE_KEY]: scene })
}
