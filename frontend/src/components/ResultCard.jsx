import React, { useState } from 'react'

export default function ResultCard({ result, payload, onModify, onReset }) {
  const [showDetail, setShowDetail] = useState(false)
  const isSuccess = result.state === 'done'
  const receipts = result.receipts || []
  const failures = result.failures || []

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
      <div style={{
        background: isSuccess ? '#f6ffed' : '#fff1f0',
        border: `1px solid ${isSuccess ? '#b7eb8f' : '#ffccc7'}`,
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
      }}>
        <div style={{ fontSize: 18, fontWeight: 600, color: isSuccess ? '#52c41a' : '#ff4d4f', marginBottom: 8 }}>
          {isSuccess ? '搞定了！' : '部分订单遇到问题'}
        </div>
        <div style={{ fontSize: 14, color: '#333' }}>
          {payload?.summary || result.message || ''}
        </div>
        {payload?.diff_alert && (
          <div style={{ fontSize: 14, color: '#ff6600', marginTop: 8 }}>
            差价：{payload.diff_alert}
          </div>
        )}
        {payload?.recipient_tips && (
          <div style={{ fontSize: 13, color: '#666', marginTop: 8 }}>
            温馨提示：{payload.recipient_tips}
          </div>
        )}
      </div>

      <div style={{ background: '#fff', borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div
          style={{ fontSize: 15, fontWeight: 600, color: '#333', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}
          onClick={() => setShowDetail(!showDetail)}
        >
          <span>订单凭证 ({receipts.length})</span>
          <span style={{ color: '#999' }}>{showDetail ? '收起' : '展开'}</span>
        </div>
        {showDetail && (
          <div style={{ marginTop: 12 }}>
            {receipts.map((r, i) => (
              <div key={i} style={{
                padding: '10px',
                background: '#f9f9f9',
                borderRadius: 8,
                marginBottom: 8,
              }}>
                <div style={{ fontSize: 14, color: '#333' }}>{r.poi_name}</div>
                <div style={{ fontSize: 12, color: '#999' }}>
                  订单号：{r.order_no} | 状态：{r.status}
                </div>
                {r.eta && <div style={{ fontSize: 12, color: '#666' }}>预计：{r.eta}</div>}
                {r.qr_code && (
                  <div style={{ fontSize: 12, color: '#ff6600', marginTop: 4 }}>
                    二维码已生成
                  </div>
                )}
              </div>
            ))}
            {failures.map((f, i) => (
              <div key={`f-${i}`} style={{
                padding: '10px',
                background: '#fff1f0',
                borderRadius: 8,
                marginBottom: 8,
              }}>
                <div style={{ fontSize: 14, color: '#ff4d4f' }}>{f.poi_name || f.action_type} - 失败</div>
                <div style={{ fontSize: 12, color: '#999' }}>{f.reason}</div>
                {f.fallback_options?.length > 0 && (
                  <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                    备选：{f.fallback_options.map(o => o.option).join(' / ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button
          onClick={onModify}
          style={{
            flex: 1,
            padding: '12px',
            borderRadius: 20,
            border: '1px solid #ff6600',
            background: '#fff',
            color: '#ff6600',
            fontSize: 15,
            cursor: 'pointer',
          }}
        >
          修改行程
        </button>
        <button
          onClick={onReset}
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
          再安排一个
        </button>
      </div>
    </div>
  )
}
