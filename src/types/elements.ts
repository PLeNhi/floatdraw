export type ToolType =
  | 'select'
  | 'hand'
  | 'curve'
  | 'rectangle'
  | 'circle'
  | 'diamond'
  | 'line'
  | 'dashed-line'
  | 'arrow'
  | 'dashed-arrow'
  | 'text'

export interface BaseStyle {
  stroke: string
  strokeWidth: number
  fill: string
  opacity: number
  dash?: boolean
}

export const DEFAULT_STYLE: BaseStyle = {
  stroke: '#1e1e2e',
  strokeWidth: 2,
  fill: 'transparent',
  opacity: 1,
}

export interface RectElement {
  id: string
  type: 'rectangle'
  x: number
  y: number
  width: number
  height: number
  style: BaseStyle
}

export interface CircleElement {
  id: string
  type: 'circle'
  x: number       // top-left (not center)
  y: number
  radiusX: number
  radiusY: number
  style: BaseStyle
}

export interface DiamondElement {
  id: string
  type: 'diamond'
  x: number
  y: number
  width: number
  height: number
  style: BaseStyle
}

export interface LineElement {
  id: string
  type: 'line' | 'arrow'
  x1: number
  y1: number
  x2: number
  y2: number
  style: BaseStyle
  // smart connector: which element + which side each endpoint is anchored to
  startId?: string
  startDir?: 'n' | 's' | 'e' | 'w'
  endId?: string
  endDir?: 'n' | 's' | 'e' | 'w'
}

export interface TextElement {
  id: string
  type: 'text'
  x: number
  y: number
  text: string
  fontSize: number
  fontFamily?: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  align?: 'left' | 'center' | 'right'
  style: BaseStyle
}

export interface CurveElement {
  id: string
  type: 'curve'
  points: number[]   // [x1, y1, x2, y2, ...]
  style: BaseStyle
}

export type DrawElement =
  | RectElement
  | CircleElement
  | DiamondElement
  | LineElement
  | TextElement
  | CurveElement
