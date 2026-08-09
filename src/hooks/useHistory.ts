import { useCallback, useReducer } from 'react'

interface State<T> {
  past: T[]
  present: T
  future: T[]
}

type Action<T> =
  | { type: 'SET'; payload: T }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'RESET'; payload: T }

function reducer<T>(state: State<T>, action: Action<T>): State<T> {
  switch (action.type) {
    case 'SET': {
      const past = [...state.past, state.present]
      if (past.length > 50) past.shift()
      return { past, present: action.payload, future: [] }
    }
    case 'RESET':
      return { past: [], present: action.payload, future: [] }
    case 'UNDO':
      if (state.past.length === 0) return state
      return {
        past: state.past.slice(0, -1),
        present: state.past[state.past.length - 1],
        future: [state.present, ...state.future],
      }
    case 'REDO':
      if (state.future.length === 0) return state
      return {
        past: [...state.past, state.present],
        present: state.future[0],
        future: state.future.slice(1),
      }
  }
}

export function useHistory<T>(initial: T) {
  const [state, dispatch] = useReducer(
    (s: State<T>, a: Action<T>) => reducer(s, a),
    { past: [], present: initial, future: [] },
  )

  const set   = useCallback((next: T) => dispatch({ type: 'SET',   payload: next }), [])
  const reset = useCallback((next: T) => dispatch({ type: 'RESET', payload: next }), [])
  const undo  = useCallback(() => dispatch({ type: 'UNDO' }), [])
  const redo  = useCallback(() => dispatch({ type: 'REDO' }), [])

  return {
    elements: state.present,
    set,
    reset,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  }
}
