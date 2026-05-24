import React from 'react'

export default function PlanCard({ plan, index, onSelect }) {
  const redFlags = plan.red_flags || []
  const hasBlocking = redFlags.some(f => f.includes('建议替换') || f.includes('未通过'))

  return (
    <div style={{
      background: '#fff',
      borderRadius: 12,
      padding: 16,
      border: hasBlocking ? '1px solid #ff4d4f' : '1px solid #e5e5e5',
      boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontSize: 15, fontWeight: 600, color: '#333' }}>
          方案{index}：{plan.theme}
        </span>
        <span style={{ fontSize: 14, color: '#ff6600', fontWeight: 600 }}>
          预计{plan.total_cost}元
        </span>
      </div>

      <div style={{ marginBottom: 10 }}>
        {plan.timeline.map((node, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <span style={{ fontSize: 12, color: '#999', minWidth: 80 }}>
              {node.start_time}-{node.end_time}
            </span>
            <span style={{ fontSize: 14, color: '#333' }}>{node.poi.name}</span>
            <span style={{ fontSize: 12, color: '#999' }}>({node.poi.category_l2})</span>
          </div>
        ))}
      </div>

      {redFlags.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          {redFlags.map((flag, i) => (
            <div key={i} style={{
              fontSize: 12,
              color: flag.includes('建议替换') || flag.includes('未通过') ? '#ff4d4f' : '#faad14',
              background: flag.includes('建议替换') || flag.includes('未通过') ? '#fff1f0' : '#fffbe6',
              padding: '4px 8px',
              borderRadius: 4,
              marginBottom: 4,
            }}>
              [注意] {flag}
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ flex: 1 }}>
          {Object.entries(plan.radar_scores || {}).map(([k, v]) => (
            <span key={k} style={{ fontSize: 12, color: '#666', marginRight: 10 }}>
              {k}: {typeof v === 'number' ? v.toFixed(1) : v}
            </span>
          ))}
        </div>
        <button
          onClick={onSelect}
          style={{
            padding: '8px 16px',
            borderRadius: 16,
            border: 'none',
            background: '#ff6600',
            color: '#fff',
            fontSize: 14,
            cursor: 'pointer',
          }}
        >
          选这套，一键安排
        </button>
      </div>
    </div>
  )
}
