import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import type { ToolType } from '../../types/elements'

interface ToolDef {
  id: ToolType
  label: string
  shortcut: string
  icon: React.ReactNode
}

const tools: (ToolDef | 'divider')[] = [
  {
    id: 'select',
    label: 'Select',
    shortcut: 'V',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 3l14 9-7 1-3 7L5 3z" />
      </svg>
    ),
  },
  {
    id: 'hand',
    label: 'Hand',
    shortcut: 'H',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" />
        <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" />
        <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" />
        <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
      </svg>
    ),
  },
  'divider',
  {
    id: 'curve',
    label: 'Curve',
    shortcut: 'C',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 20 C7 20 8 4 12 4 S17 20 21 20" />
      </svg>
    ),
  },
  'divider',
  {
    id: 'rectangle',
    label: 'Rectangle',
    shortcut: 'R',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="6" width="18" height="12" rx="0" />
      </svg>
    ),
  },
  {
    id: 'circle',
    label: 'Circle',
    shortcut: 'O',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <ellipse cx="12" cy="12" rx="9" ry="7" />
      </svg>
    ),
  },
  {
    id: 'diamond',
    label: 'Diamond',
    shortcut: 'D',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12,3 21,12 12,21 3,12" />
      </svg>
    ),
  },
  'divider',
  {
    id: 'line',
    label: 'Line',
    shortcut: 'L',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="4" y1="20" x2="20" y2="4" />
      </svg>
    ),
  },
  {
    id: 'dashed-line',
    label: 'Dashed Line',
    shortcut: '',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="4" y1="20" x2="20" y2="4" strokeDasharray="4 3" />
      </svg>
    ),
  },
  {
    id: 'arrow',
    label: 'Arrow',
    shortcut: 'A',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="5" y1="19" x2="19" y2="5" />
        <polyline points="9,5 19,5 19,15" />
      </svg>
    ),
  },
  {
    id: 'dashed-arrow',
    label: 'Dashed Arrow',
    shortcut: '',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="5" y1="19" x2="19" y2="5" strokeDasharray="4 3" />
        <polyline points="9,5 19,5 19,15" />
      </svg>
    ),
  },
  'divider',
  {
    id: 'text',
    label: 'Text',
    shortcut: 'T',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="4,7 4,4 20,4 20,7" />
        <line x1="9" y1="20" x2="15" y2="20" />
        <line x1="12" y1="4" x2="12" y2="20" />
      </svg>
    ),
  },
]

interface Props {
  activeTool: ToolType
  onChange: (tool: ToolType) => void
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
}

export function Toolbar({ activeTool, onChange, onUndo, onRedo, canUndo, canRedo }: Props) {
  const [helpOpen, setHelpOpen] = useState(false)
  return (
    <div
      style={{
        width: 44,
        minWidth: 44,
        backgroundColor: '#f8fafc',
        borderRight: '1px solid #e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: 8,
        gap: 2,
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      {tools.map((item, i) => {
        if (item === 'divider') {
          return (
            <div
              key={`div-${i}`}
              style={{ width: 28, height: 1, backgroundColor: '#e2e8f0', margin: '4px 0' }}
            />
          )
        }
        const active = activeTool === item.id
        return (
          <button
            key={item.id}
            title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
            onClick={() => onChange(item.id)}
            style={{
              width: 32,
              height: 32,
              borderRadius: 6,
              border: 'none',
              background: active ? '#6366f1' : 'transparent',
              color: active ? '#ffffff' : '#475569',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 6,
              transition: 'background 0.1s, color 0.1s',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              if (!active) {
                (e.currentTarget as HTMLElement).style.background = '#e0e7ff'
                ;(e.currentTarget as HTMLElement).style.color = '#4f46e5'
              }
            }}
            onMouseLeave={(e) => {
              if (!active) {
                (e.currentTarget as HTMLElement).style.background = 'transparent'
                ;(e.currentTarget as HTMLElement).style.color = '#475569'
              }
            }}
          >
            {item.icon}
          </button>
        )
      })}

      {/* Push undo/redo to bottom */}
      <div style={{ flex: 1 }} />
      <div style={{ width: 28, height: 1, backgroundColor: '#e2e8f0', margin: '4px 0' }} />
      <HistoryButton title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={onUndo}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7v6h6" /><path d="M3 13C5 8 9.5 5 15 5c4.5 0 8 2.5 9 7" />
        </svg>
      </HistoryButton>
      <HistoryButton title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={onRedo}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 7v6h-6" /><path d="M21 13C19 8 14.5 5 9 5 4.5 5 1 7.5 0 12" />
        </svg>
      </HistoryButton>
      <div style={{ width: 28, height: 1, backgroundColor: '#e2e8f0', margin: '4px 0' }} />
      <HelpButton onClick={() => setHelpOpen(true)} />
      <div style={{ height: 6 }} />
      {helpOpen && createPortal(<HelpModal onClose={() => setHelpOpen(false)} />, document.documentElement)}
    </div>
  )
}

function HistoryButton({ title, disabled, onClick, children }: {
  title: string; disabled: boolean; onClick: () => void; children: React.ReactNode
}) {
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      style={{
        width: 32, height: 32, borderRadius: 6, border: 'none',
        background: 'transparent',
        color: disabled ? '#cbd5e1' : '#475569',
        cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 6, transition: 'background 0.1s, color 0.1s', flexShrink: 0,
      }}
      onMouseEnter={(e) => {
        if (!disabled) {
          (e.currentTarget as HTMLElement).style.background = '#e0e7ff'
          ;(e.currentTarget as HTMLElement).style.color = '#4f46e5'
        }
      }}
      onMouseLeave={(e) => {
        if (!disabled) {
          (e.currentTarget as HTMLElement).style.background = 'transparent'
          ;(e.currentTarget as HTMLElement).style.color = '#475569'
        }
      }}
    >
      {children}
    </button>
  )
}

function HelpButton({ onClick }: { onClick: () => void }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      title="Help"
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: 32, height: 32, borderRadius: 6, border: 'none',
        background: hov ? '#e0e7ff' : 'transparent',
        color: hov ? '#4f46e5' : '#94a3b8',
        cursor: 'pointer', fontSize: 14, fontWeight: 700,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'background 0.1s, color 0.1s', flexShrink: 0,
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      ?
    </button>
  )
}

const HELP_SECTIONS: { title: string; items: { key: string; desc: string }[] }[] = [
  {
    title: 'Drawing tools',
    items: [
      { key: 'R — Rectangle', desc: 'Drag to draw a rectangle' },
      { key: 'O — Circle', desc: 'Drag to draw a circle or ellipse' },
      { key: 'D — Diamond', desc: 'Drag to draw a diamond shape' },
      { key: 'L — Line', desc: 'Drag to draw a straight line' },
      { key: 'A — Arrow', desc: 'Drag to draw an arrow' },
      { key: 'C — Curve', desc: 'Click to place points, double-click to finish the curve' },
      { key: 'T — Text', desc: 'Click to add text, Enter to confirm, Shift+Enter for new line' },
    ],
  },
  {
    title: 'Navigation',
    items: [
      { key: 'Scroll', desc: 'Zoom in / zoom out' },
      { key: '[ / ]', desc: 'Step zoom out / in' },
      { key: '\\ (backslash)', desc: 'Reset zoom to 100%' },
      { key: 'Space + drag', desc: 'Pan the canvas' },
      { key: 'H — Hand', desc: 'Switch to pan mode' },
    ],
  },
  {
    title: 'Selection & editing',
    items: [
      { key: 'V — Select', desc: 'Click to select, drag corners to resize' },
      { key: 'Shift+click', desc: 'Add or remove from selection' },
      { key: 'Drag on empty area', desc: 'Rubber-band select multiple elements at once' },
      { key: 'Ctrl+A', desc: 'Select all' },
      { key: 'Double-click text', desc: 'Edit text content inline' },
    ],
  },
  {
    title: 'Keyboard shortcuts',
    items: [
      { key: 'Ctrl+Z / Ctrl+Y', desc: 'Undo / Redo' },
      { key: 'Ctrl+Shift+Z', desc: 'Redo (alternative)' },
      { key: 'Delete / Backspace', desc: 'Delete selected elements' },
      { key: 'Ctrl+D', desc: 'Duplicate selected elements' },
      { key: 'ESC', desc: 'Cancel action / deselect / close canvas' },
    ],
  },
  {
    title: 'Advanced features',
    items: [
      { key: 'Quick-connect', desc: 'Hover a shape in Select mode → click a blue handle → choose a shape and connector type to build diagrams fast' },
      { key: 'Smart connectors', desc: 'Connectors created via quick-connect automatically update when you move shapes' },
      { key: 'Shape style bar', desc: 'Select a shape → style bar appears to change fill, border color, stroke width, and dash' },
      { key: 'Text style bar', desc: 'Select a text element → style bar appears to change font, size, color, bold, and italic' },
      { key: 'Export', desc: 'Click the ↓ button in the title bar to export as PNG, SVG, or JSON' },
    ],
  },
]

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      data-floatdraw-menu="true"
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 2147483647,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(0,0,0,0.4)',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#1e1e2e',
          borderRadius: 12,
          boxShadow: '0 24px 64px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.08)',
          width: 560, maxWidth: '90vw', maxHeight: '80vh',
          display: 'flex', flexDirection: 'column',
          fontFamily: 'system-ui, sans-serif',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{
          padding: '16px 20px 12px',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <span style={{ color: '#e2e8f0', fontWeight: 700, fontSize: 15 }}>
            FloatDraw — Quick Reference
          </span>
          <button
            onClick={onClose}
            style={{
              background: 'transparent', border: 'none', color: '#64748b',
              cursor: 'pointer', fontSize: 18, lineHeight: 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 28, height: 28, borderRadius: 6,
            }}
          >✕</button>
        </div>

        {/* Body */}
        <div style={{ overflowY: 'auto', padding: '12px 20px 20px' }}>
          {HELP_SECTIONS.map(section => (
            <div key={section.title} style={{ marginBottom: 16 }}>
              <div style={{
                fontSize: 11, fontWeight: 700, letterSpacing: '0.08em',
                color: '#6366f1', textTransform: 'uppercase', marginBottom: 6,
              }}>
                {section.title}
              </div>
              {section.items.map(item => (
                <div key={item.key} style={{
                  display: 'flex', gap: 12, padding: '4px 0',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                }}>
                  <span style={{
                    flexShrink: 0, minWidth: 160,
                    fontSize: 12, color: '#a78bfa', fontWeight: 600,
                    fontFamily: 'monospace',
                  }}>
                    {item.key}
                  </span>
                  <span style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>
                    {item.desc}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
