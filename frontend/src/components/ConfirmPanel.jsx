import React from 'react'

export default function ConfirmPanel({ plan, onBack, onConfirm }) {
  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
      <div style={{ marginBottom: 12 }}>
        <button
          onClick={onBack}
          style={{ background: 'none', border: 'none', color: '#ff6600', cursor: 'pointer', fontSize: 14 }}
        >
          返回方案列表
        </button>
      </div>

      <h3 style={{ margin: '0 0 12px', fontSize: 16, color: '#333' }}>
        确认执行：{plan.theme}
      </h3>

      <div style={{ background: '#fff', borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 14, color: '#666', marginBottom: 12 }}>
          以下动作将一键完成：
        </div>
        {plan.timeline.map((node, i) => (
          <div key={i} style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 0',
            borderBottom: i < plan.timeline.length - 1 ? '1px solid #f0f0f0' : 'none',
          }}>
            <div>
              <div style={{ fontSize: 14, color: '#333', fontWeight: 500 }}>
                {node.poi.name}
              </div>
              <div style={{ fontSize: 12, color: '#999' }}>
                {node.start_time}-{node.end_time} | {node.poi.category_l2}
              </div>
            </div>
            <div style={{
              fontSize: 12,
              color: '#ff6600',
              background: '#fff7e6',
              padding: '4px 10px',
              borderRadius: 12,
            }}>
              {node.poi.category_l2 === '影城' || node.poi.category_l2 === '展览'
                ? '购票'
                : node.poi.function_tag === '收尾点缀'
                ? '预订'
                : '订位'}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button
          onClick={onBack}
          style={{
            flex: 1,
            padding: '12px',
            borderRadius: 20,
            border: '1px solid #ddd',
            background: '#fff',
            color: '#666',
            fontSize: 15,
            cursor: 'pointer',
          }}
        >
          再想想
        </button>
        <button
          onClick={onConfirm}
          style={{
            flex: 1,
            padding: '12px',
            borderRadius: 20,
            border: 'none',
            background: '#ff6600',
            color: '#fff',
            fontSize: 15,
            cursor: 'pointer',
          }}
        >
          确认，一键安排
        </button>
      </div>
    </div>
  )
}
