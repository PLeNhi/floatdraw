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
