import React, { useState } from 'react'
import type { BaseStyle } from '../../types/elements'

const PALETTE = [
  '#1e1e2e', '#475569', '#94a3b8',
  '#ef4444', '#f97316', '#eab308',
  '#22c55e', '#3b82f6', '#8b5cf6',
  '#ec4899', '#ffffff',
]
const WIDTHS = [1, 2, 3, 4, 6]

export function ShapeStyleBar({ style, onUpdate }: {
  style: BaseStyle
  onUpdate: (patch: Partial<BaseStyle>) => void
}) {
  return (
    <div style={{
      height: 38, display: 'flex', alignItems: 'center', padding: '0 8px', gap: 3,
      background: '#f8fafc', borderBottom: '1px solid #e2e8f0',
      fontFamily: 'system-ui, sans-serif', flexShrink: 0, overflow: 'hidden',
    }}>
      <BarLabel>Fill</BarLabel>
      <TransparentSwatch active={style.fill === 'transparent'} onClick={() => onUpdate({ fill: 'transparent' })} />
      {PALETTE.map(c => (
        <Swatch key={`f-${c}`} color={c} active={style.fill === c} onClick={() => onUpdate({ fill: c })} />
      ))}
      <ColorPicker
        value={style.fill !== 'transparent' ? style.fill : '#ffffff'}
        onChange={fill => onUpdate({ fill })}
      />

      <Sep />

      <BarLabel>Border</BarLabel>
      {PALETTE.map(c => (
        <Swatch key={`s-${c}`} color={c} active={style.stroke === c} onClick={() => onUpdate({ stroke: c })} />
      ))}
      <ColorPicker value={style.stroke} onChange={stroke => onUpdate({ stroke })} />

      <Sep />

      {WIDTHS.map(w => (
        <WBtn key={w} active={style.strokeWidth === w} onClick={() => onUpdate({ strokeWidth: w })}>
          {w}
        </WBtn>
      ))}

      <Sep />

      <DashBtn active={!!style.dash} onClick={() => onUpdate({ dash: !style.dash })} />
    </div>
  )
}

function BarLabel({ children }: { children: string }) {
  return (
    <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600, letterSpacing: '0.04em', marginRight: 2, flexShrink: 0 }}>
      {children}
    </span>
  )
}

function Swatch({ color, active, onClick }: { color: string; active: boolean; onClick: () => void }) {
  const [hov, setHov] = useState(false)
  return (
    <div
      title={color}
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: 14, height: 14, flexShrink: 0,
        background: color,
        border: active
          ? '2px solid #6366f1'
          : hov
            ? '1px solid #6366f1'
            : color === '#ffffff' ? '1px solid #cbd5e1' : '1px solid rgba(0,0,0,0.12)',
        borderRadius: 3, cursor: 'pointer',
        transition: 'border 0.1s',
      }}
    />
  )
}

function TransparentSwatch({ active, onClick }: { active: boolean; onClick: () => void }) {
  const [hov, setHov] = useState(false)
  return (
    <div
      title="No fill"
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: 14, height: 14, flexShrink: 0,
        background: '#fff',
        border: active ? '2px solid #6366f1' : hov ? '1px solid #6366f1' : '1px solid #cbd5e1',
        borderRadius: 3, cursor: 'pointer', position: 'relative', overflow: 'hidden',
        transition: 'border 0.1s',
      }}
    >
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(to bottom right, transparent calc(50% - 0.7px), #ef4444 calc(50% - 0.7px), #ef4444 calc(50% + 0.7px), transparent calc(50% + 0.7px))',
      }} />
    </div>
  )
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <label title="Custom color" style={{ position: 'relative', cursor: 'pointer', flexShrink: 0 }}>
      <div style={{
        width: 14, height: 14,
        background: 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)',
        borderRadius: 3, border: '1px solid rgba(0,0,0,0.15)',
      }} />
      <input
        type="color"
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'}
        onChange={e => onChange(e.target.value)}
        onMouseDown={e => e.stopPropagation()}
        style={{ position: 'absolute', opacity: 0, width: 0, height: 0, top: 0, left: 0, pointerEvents: 'none' }}
      />
    </label>
  )
}

function WBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: 22, height: 22, borderRadius: 4, border: 'none',
        background: active ? '#6366f1' : hov ? '#e0e7ff' : 'transparent',
        color: active ? '#fff' : '#475569',
        cursor: 'pointer', fontSize: 11, fontFamily: 'system-ui, sans-serif',
        flexShrink: 0, transition: 'background 0.1s, color 0.1s',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      {children}
    </button>
  )
}

function DashBtn({ active, onClick }: { active: boolean; onClick: () => void }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      title={active ? 'Solid line' : 'Dashed line'}
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        height: 22, padding: '0 6px', borderRadius: 4, border: 'none',
        background: active ? '#6366f1' : hov ? '#e0e7ff' : 'transparent',
        color: active ? '#fff' : '#475569',
        cursor: 'pointer', fontSize: 12, fontFamily: 'system-ui, sans-serif',
        flexShrink: 0, transition: 'background 0.1s, color 0.1s',
        display: 'flex', alignItems: 'center', gap: 4,
      }}
    >
      <svg width="18" height="8" viewBox="0 0 18 8" fill="none">
        <line x1="1" y1="4" x2="17" y2="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          strokeDasharray={active ? '4 3' : undefined} />
      </svg>
    </button>
  )
}

function Sep() {
  return <div style={{ width: 1, height: 20, background: '#e2e8f0', margin: '0 3px', flexShrink: 0 }} />
}
