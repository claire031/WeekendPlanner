import React, { useState } from 'react'

export default function ModifyPanel({ plan, receipts, onBack, onModify }) {
  const [selectedNode, setSelectedNode] = useState(null)
  const [newPoiId, setNewPoiId] = useState('')

  // 已确认订单的 poi_id
  const confirmedIds = new Set(receipts.map(r => {
    // 从 receipt 反推 poi_id 较复杂，简化：假设 timeline 前两个是已执行的
    return r.poi_name
  }))

  const handleReplace = () => {
    if (!selectedNode || !newPoiId) return
    onModify({
      plan_id: plan.plan_id,
      replace_poi_id: selectedNode.poi.poi_id,
      new_poi_id: newPoiId,
      reason: '用户主动修改',
    })
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
      <div style={{ marginBottom: 12 }}>
        <button
          onClick={onBack}
          style={{ background: 'none', border: 'none', color: '#ff6600', cursor: 'pointer', fontSize: 14 }}
        >
          返回结果
        </button>
      </div>

      <h3 style={{ margin: '0 0 12px', fontSize: 16, color: '#333' }}>
        修改行程
      </h3>

      <div style={{ background: '#fff', borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 14, color: '#666', marginBottom: 12 }}>
          点击要替换的节点（灰色为已确认不可改）：
        </div>
        {plan.timeline.map((node, i) => {
          const isConfirmed = receipts.some(r => r.poi_name === node.poi.name && r.status !== 'cancelled')
          const isSelected = selectedNode?.poi.poi_id === node.poi.poi_id

          return (
            <div
              key={i}
              onClick={() => !isConfirmed && setSelectedNode(node)}
              style={{
                padding: '12px',
                borderRadius: 8,
                marginBottom: 8,
                background: isConfirmed ? '#f5f5f5' : isSelected ? '#fff7e6' : '#fafafa',
                border: `1px solid ${isSelected ? '#ff6600' : '#e5e5e5'}`,
                cursor: isConfirmed ? 'not-allowed' : 'pointer',
                opacity: isConfirmed ? 0.6 : 1,
              }}
            >
              <div style={{ fontSize: 14, color: '#333' }}>
                {node.poi.name} {isConfirmed && '(已确认)'}
              </div>
              <div style={{ fontSize: 12, color: '#999' }}>
                {node.start_time}-{node.end_time} | {node.poi.category_l2}
              </div>
            </div>
          )
        })}
      </div>

      {selectedNode && (
        <div style={{ background: '#fff', borderRadius: 12, padding: 16, marginBottom: 16 }}>
          <div style={{ fontSize: 14, color: '#333', marginBottom: 8 }}>
            将 "{selectedNode.poi.name}" 替换为：
          </div>
          <input
            value={newPoiId}
            onChange={e => setNewPoiId(e.target.value)}
            placeholder="输入新 POI ID（如 r011）"
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid #ddd',
              fontSize: 14,
              boxSizing: 'border-box',
              marginBottom: 12,
            }}
          />
          <button
            onClick={handleReplace}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: 20,
              border: 'none',
              background: '#ff6600',
              color: '#fff',
              fontSize: 15,
              cursor: 'pointer',
            }}
          >
            确认替换
          </button>
        </div>
      )}
    </div>
  )
}
