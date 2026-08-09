import React, { useState } from 'react'
import type { TextElement } from '../../types/elements'

const FONTS = [
  { label: 'System UI',    value: 'system-ui, sans-serif' },
  { label: 'Arial',        value: 'Arial, sans-serif' },
  { label: 'Georgia',      value: 'Georgia, serif' },
  { label: 'Times New Roman', value: 'Times New Roman, serif' },
  { label: 'Courier New',  value: 'Courier New, monospace' },
  { label: 'Verdana',      value: 'Verdana, sans-serif' },
]

const PALETTE = [
  '#1e1e2e', '#374151', '#64748b',
  '#ef4444', '#f97316', '#eab308',
  '#22c55e', '#3b82f6', '#8b5cf6',
  '#ec4899', '#ffffff',
]

export function TextStyleBar({ el, onUpdate }: { el: TextElement; onUpdate: (el: TextElement) => void }) {
  const up = (patch: Partial<TextElement>) => onUpdate({ ...el, ...patch })
  const upColor = (fill: string) => onUpdate({ ...el, style: { ...el.style, fill } })

  return (
    <div
      style={{
        height: 38, display: 'flex', alignItems: 'center', padding: '0 8px', gap: 3,
        background: '#f8fafc', borderBottom: '1px solid #e2e8f0',
        fontFamily: 'system-ui, sans-serif', flexShrink: 0, overflow: 'hidden',
      }}
    >
      {/* Bold / Italic / Underline */}
      <TSBtn active={!!el.bold} title="Bold" onClick={() => up({ bold: !el.bold })} extraStyle={{ fontWeight: 700 }}>B</TSBtn>
      <TSBtn active={!!el.italic} title="Italic" onClick={() => up({ italic: !el.italic })} extraStyle={{ fontStyle: 'italic' }}>I</TSBtn>
      <TSBtn active={!!el.underline} title="Underline" onClick={() => up({ underline: !el.underline })} extraStyle={{ textDecoration: 'underline' }}>U</TSBtn>

      <Sep />

      {/* Font family */}
      <select
        value={el.fontFamily ?? 'system-ui, sans-serif'}
        onChange={e => up({ fontFamily: e.target.value })}
        onMouseDown={e => e.stopPropagation()}
        style={{
          fontSize: 12, border: '1px solid #e2e8f0', borderRadius: 4,
          background: '#fff', color: '#1e293b', padding: '2px 4px',
          height: 24, cursor: 'pointer', outline: 'none',
        }}
      >
        {FONTS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
      </select>

      {/* Font size */}
      <input
        type="number" min={8} max={200} value={el.fontSize}
        onChange={e => { const v = parseInt(e.target.value); if (v >= 8 && v <= 200) up({ fontSize: v }) }}
        onMouseDown={e => e.stopPropagation()}
        onKeyDown={e => e.stopPropagation()}
        style={{
          width: 46, fontSize: 12, border: '1px solid #e2e8f0', borderRadius: 4,
          background: '#fff', color: '#1e293b', padding: '2px 4px',
          height: 24, outline: 'none', textAlign: 'center',
        }}
      />

      <Sep />

      {/* Align */}
      <TSBtn active={!el.align || el.align === 'left'} title="Align left" onClick={() => up({ align: 'left' })}>
        <AlignSVG type="left" />
      </TSBtn>
      <TSBtn active={el.align === 'center'} title="Center" onClick={() => up({ align: 'center' })}>
        <AlignSVG type="center" />
      </TSBtn>
      <TSBtn active={el.align === 'right'} title="Align right" onClick={() => up({ align: 'right' })}>
        <AlignSVG type="right" />
      </TSBtn>

      <Sep />

      {/* Color palette */}
      {PALETTE.map(c => (
        <div
          key={c}
          title={c}
          onClick={() => upColor(c)}
          style={{
            width: 14, height: 14, flexShrink: 0,
            background: c,
            border: el.style.fill === c
              ? '2px solid #6366f1'
              : c === '#ffffff' ? '1px solid #cbd5e1' : '1px solid rgba(0,0,0,0.12)',
            borderRadius: 3, cursor: 'pointer',
          }}
        />
      ))}

      {/* Custom color */}
      <label title="Custom color" style={{ position: 'relative', cursor: 'pointer', flexShrink: 0 }}>
        <div style={{
          width: 14, height: 14,
          background: 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)',
          borderRadius: 3, border: '1px solid rgba(0,0,0,0.15)',
        }} />
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(el.style.fill) ? el.style.fill : '#1e1e2e'}
          onChange={e => upColor(e.target.value)}
          onMouseDown={e => e.stopPropagation()}
          style={{ position: 'absolute', opacity: 0, width: 0, height: 0, top: 0, left: 0, pointerEvents: 'none' }}
        />
      </label>
    </div>
  )
}

function TSBtn({ active, title, onClick, extraStyle, children }: {
  active: boolean; title: string; onClick: () => void
  extraStyle?: React.CSSProperties; children: React.ReactNode
}) {
  const [hov, setHov] = useState(false)
  return (
    <button
      title={title}
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: 26, height: 26, borderRadius: 5, border: 'none',
        background: active ? '#6366f1' : hov ? '#e0e7ff' : 'transparent',
        color: active ? '#fff' : '#475569',
        cursor: 'pointer', fontSize: 13,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0, transition: 'background 0.1s, color 0.1s',
        fontFamily: 'system-ui, sans-serif',
        ...extraStyle,
      }}
    >
      {children}
    </button>
  )
}

function Sep() {
  return <div style={{ width: 1, height: 20, background: '#e2e8f0', margin: '0 3px', flexShrink: 0 }} />
}

function AlignSVG({ type }: { type: 'left' | 'center' | 'right' }) {
  const lines: Record<string, [number, number, number, number][]> = {
    left:   [[0,2,14,2],[0,6,9,6],[0,10,11,10]],
    center: [[0,2,14,2],[3,6,11,6],[2,10,12,10]],
    right:  [[0,2,14,2],[5,6,14,6],[3,10,14,10]],
  }
  return (
    <svg width="14" height="12" viewBox="0 0 14 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      {lines[type].map(([x1,y1,x2,y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />)}
    </svg>
  )
}
