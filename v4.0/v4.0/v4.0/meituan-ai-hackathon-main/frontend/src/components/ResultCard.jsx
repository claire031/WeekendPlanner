import React, { useState } from 'react'
import { theme, Icon } from '../theme.jsx'
import PosterPreview from './PosterPreview'

export default function ResultCard({ result, payload, plan, onModify, onReset, onShare, onShareToNotes }) {
  const [showDetail, setShowDetail] = useState(false)
  const [posterLoading, setPosterLoading] = useState(false)
  const [posterUrl, setPosterUrl] = useState(null)

  const isSuccess = result?.state === 'done'
  const receipts = result?.receipts || []
  const failures = result?.failures || []

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={{ width: 36 }} />
        <h1 style={styles.headerTitle}>执行结果</h1>
        <button style={styles.shareHeaderBtn} onClick={onShare}>
          <Icon name="share" size={18} color="#666" strokeWidth={2} />
        </button>
      </div>

      <div style={styles.content}>
        {/* 状态卡片 */}
        <div style={{
          ...styles.statusCard,
          background: isSuccess ? '#f0fdf4' : '#fff5f0',
          border: `1px solid ${isSuccess ? '#bbf7d0' : '#fed7c7'}`,
        }}>
          <div style={{ ...styles.statusTitle, color: isSuccess ? '#16a34a' : '#ff5500' }}>
            {isSuccess ? '🎉 行程完成！' : '⚠️ 部分订单遇到问题'}
          </div>
          <div style={styles.statusText}>
            {isSuccess
              ? '您的行程已安排妥当，祝您玩得开心！'
              : (payload?.summary || '当前状态不可执行，请先规划方案')}
          </div>
        </div>

        {/* 订单凭证 */}
        <button style={styles.receiptToggle} onClick={() => setShowDetail(!showDetail)}>
          <span style={styles.receiptIcon}>🎫</span>
          <span style={styles.receiptTitle}>订单凭证 ({receipts.length})</span>
          <span style={styles.receiptExpand}>{showDetail ? '收起' : '展开'} {showDetail ? '↑' : '↓'}</span>
        </button>

        {showDetail && receipts.length > 0 && (
          <div style={styles.receiptList}>
            {receipts.map((r, i) => (
              <div key={i} style={styles.receiptItem}>
                <Icon name="checkCircle" size={16} color="#16a34a" strokeWidth={2} />
                <div style={styles.receiptInfo}>
                  <div style={styles.receiptName}>{r.poi_name}</div>
                  <div style={styles.receiptMeta}>订单号：{r.order_no} | {r.status === 'confirmed' ? '已确认' : r.status}</div>
                </div>
              </div>
            ))}
            {failures.map((f, i) => (
              <div key={`f-${i}`} style={styles.receiptItem}>
                <Icon name="warning" size={16} color="#ff5500" strokeWidth={2} />
                <div style={styles.receiptInfo}>
                  <div style={{ ...styles.receiptName, color: '#ff5500' }}>{f.poi_name || f.action_type} — 失败</div>
                  <div style={styles.receiptMeta}>{f.reason}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 操作按钮 */}
        <div style={styles.actionGrid}>
          <button style={styles.actionBtn} onClick={onShare}>
            <span style={styles.actionIcon}>🔗</span>
            分享给朋友
          </button>
          <button style={styles.actionBtnPrimary} onClick={onShareToNotes}>
            <span style={styles.actionIcon}>✏️</span>
            分享笔记
          </button>
        </div>

        <button
          style={{ ...styles.posterBtn, opacity: posterLoading ? 0.6 : 1 }}
          onClick={async () => {
            if (!plan) return
            setPosterLoading(true)
            try {
              const res = await fetch('/api/generate-poster', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ plan }),
              })
              const data = await res.json()
              if (data.state === 'ok' && data.image_url) {
                setPosterUrl(data.image_url)
              } else {
                alert('海报生成失败：' + (data.message || '未知错误'))
              }
            } catch (e) {
              alert('请求失败：' + e.message)
            } finally {
              setPosterLoading(false)
            }
          }}
          disabled={posterLoading}
        >
          <span style={styles.actionIcon}>🖼️</span>
          {posterLoading ? '海报生成中...' : '生成旅行海报'}
        </button>

        <div style={styles.bottomActions}>
          <button style={styles.modifyBtn} onClick={onModify}>
            ✏️ 修改后续行程
          </button>
          <button style={styles.resetBtn} onClick={onReset}>
            + 再安排一个
          </button>
        </div>
      </div>

      {posterUrl && (
        <PosterPreview imageUrl={posterUrl} onClose={() => setPosterUrl(null)} />
      )}
    </div>
  )
}

const styles = {
  container: {
    minHeight: '100vh',
    width: '100%',
    background: '#f8f6f3',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    boxSizing: 'border-box',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    background: '#fff',
    borderBottom: '1px solid #f0f0f0',
  },
  headerTitle: { margin: 0, fontSize: 16, fontWeight: 700, color: '#1a1a1a' },
  shareHeaderBtn: { width: 36, height: 36, border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 },

  content: { padding: '16px', flex: 1 },

  /* 状态卡片 */
  statusCard: { borderRadius: 14, padding: '16px 18px', marginBottom: 14 },
  statusTitle: { fontSize: 16, fontWeight: 800, marginBottom: 4 },
  statusText: { fontSize: 13, color: '#666', lineHeight: 1.5 },

  /* 订单凭证 */
  receiptToggle: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '14px 16px', borderRadius: 12, background: '#fff', border: 'none', cursor: 'pointer', marginBottom: 10, boxShadow: '0 1px 4px rgba(0,0,0,0.03)', textAlign: 'left' },
  receiptIcon: { fontSize: 16 },
  receiptTitle: { flex: 1, fontSize: 14, fontWeight: 700, color: '#1a1a1a' },
  receiptExpand: { fontSize: 12, color: '#999' },
  receiptList: { background: '#fff', borderRadius: 12, padding: '8px 14px', marginBottom: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.03)' },
  receiptItem: { display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 0', borderBottom: '1px solid #f5f5f5' },
  receiptInfo: { flex: 1, minWidth: 0 },
  receiptName: { fontSize: 13, fontWeight: 700, color: '#1a1a1a' },
  receiptMeta: { fontSize: 11, color: '#999', marginTop: 2 },

  /* 操作按钮 */
  actionGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 },
  actionBtn: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '12px 0', borderRadius: 22, border: '1.5px solid #ff8800', background: '#fff', color: '#ff8800', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  actionBtnPrimary: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '12px 0', borderRadius: 22, border: 'none', background: 'linear-gradient(135deg, #ff8800 0%, #ff6600 100%)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', boxShadow: '0 2px 8px rgba(255,80,0,0.2)' },
  actionIcon: { fontSize: 14 },

  posterBtn: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', padding: '12px 0', borderRadius: 22, border: '1.5px dashed #ff8800', background: '#fffaf5', color: '#ff8800', fontSize: 13, fontWeight: 700, cursor: 'pointer', marginBottom: 14 },

  bottomActions: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 },
  modifyBtn: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '12px 0', borderRadius: 22, border: '1.5px solid #e0e0e0', background: '#fff', color: '#666', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  resetBtn: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '12px 0', borderRadius: 22, border: 'none', background: 'linear-gradient(135deg, #ff8800 0%, #ff5500 100%)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', boxShadow: '0 2px 8px rgba(255,80,0,0.2)' },
}
