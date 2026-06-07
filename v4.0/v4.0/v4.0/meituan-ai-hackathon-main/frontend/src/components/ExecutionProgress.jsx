import React, { useMemo, useState } from 'react'
import { Icon } from '../theme.jsx'
import { defaultPlans, getPoiIcon, formatMoney, formatDuration, getDurationMinutes, getTotalCost, getPerPersonCost } from '../mobileData.js'
import PosterPreview from './PosterPreview'

const statusSteps = ['未开始', '执行中', '已完成', '异常']

export default function ExecutionProgress({ progress = 65, plan = defaultPlans[0], result, onComplete, onCancel, onModify, onShare, onShareToNotes, onReset }) {
  const [showReceipts, setShowReceipts] = useState(false)
  const [posterLoading, setPosterLoading] = useState(false)
  const [posterUrl, setPosterUrl] = useState(null)

  const timeline = plan?.timeline?.length ? plan.timeline : defaultPlans[0].timeline
  const receipts = result?.receipts || []
  const failures = result?.failures || []
  const hasError = failures.length > 0
  const isFinished = progress >= 100
  const totalCost = getTotalCost(plan)
  const perPersonCost = getPerPersonCost(plan)
  const duration = getDurationMinutes(plan)
  const completedCount = isFinished ? timeline.length : Math.min(Math.floor(progress / (100 / timeline.length)), timeline.length)
  const activeStep = isFinished ? 2 : progress > 18 ? 1 : 0

  const getNodeStatus = (index) => {
    if (index < completedCount) return 'done'
    if (index === completedCount && !isFinished) return 'active'
    if (isFinished) return 'done'
    return 'pending'
  }

  const handleGeneratePoster = async () => {
    if (!plan || posterLoading) return
    setPosterLoading(true)
    try {
      const res = await fetch('/api/generate-poster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      })
      const data = await res.json()
      if (data.state === 'ok' && data.image_url) setPosterUrl(data.image_url)
      else alert('海报生成失败：' + (data.message || '未知错误'))
    } catch (e) {
      alert('请求失败：' + e.message)
    } finally {
      setPosterLoading(false)
    }
  }

  return (
    <div style={styles.screen}>
      {/* Header */}
      <header style={styles.header}>
        <button style={styles.backBtn} onClick={onCancel}>
          <Icon name="arrowLeft" size={20} color="#1a1a1a" strokeWidth={2.2} />
        </button>
        <h1 style={styles.headerTitle}>行程详情</h1>
        <button style={styles.moreBtn}>
          <Icon name="more" size={20} color="#666" strokeWidth={2} />
        </button>
      </header>

      {/* 状态进度条 */}
      <div style={styles.stepperRow}>
        {statusSteps.map((label, index) => {
          const isActive = index <= activeStep
          const isError = index === 3 && hasError
          return (
            <div key={label} style={styles.stepItem}>
              <div style={{
                ...styles.stepCircle,
                ...(isActive ? styles.stepCircleActive : {}),
                ...(isError ? styles.stepCircleError : {}),
              }}>
                {index === 0 && <Icon name="clock" size={14} color={isActive ? '#fff' : '#ccc'} strokeWidth={2} />}
                {index === 1 && <span style={{ color: isActive ? '#fff' : '#ccc', fontSize: 11 }}>▶</span>}
                {index === 2 && <Icon name="check" size={14} color={isActive ? '#fff' : '#ccc'} strokeWidth={2.5} />}
                {index === 3 && <span style={{ color: isError ? '#fff' : '#ccc', fontSize: 11 }}>!</span>}
              </div>
              <span style={{ ...styles.stepLabel, ...(isActive ? styles.stepLabelActive : {}), ...(isError ? { color: '#ff4444' } : {}) }}>{label}</span>
              {index < 3 && <span style={{ ...styles.stepLine, ...(index < activeStep ? styles.stepLineActive : {}) }} />}
            </div>
          )
        })}
      </div>

      <main style={styles.content}>
        {/* 方案概要卡片 */}
        <div style={styles.summaryCard}>
          <div style={styles.summaryThumb}>
            <Icon name={getPoiIcon(timeline[0])} size={24} color="#ff8800" strokeWidth={1.8} />
          </div>
          <div style={styles.summaryInfo}>
            <h2 style={styles.summaryTitle}>{plan.theme || '火锅艺术漫游'}</h2>
            <div style={styles.summaryDate}>4月20日（周六）{timeline[0]?.start_time || '11:00'} 出发</div>
            <div style={styles.summaryMetrics}>
              <span><strong style={{ color: '#ff8800' }}>¥{formatMoney(totalCost)}</strong> 总预算</span>
              <span><strong>{formatDuration(duration)}</strong> 总时长</span>
              <span><strong>{completedCount}/{timeline.length}</strong> 已完成</span>
            </div>
          </div>
        </div>

        {/* 异常提示 */}
        {hasError && (
          <div style={styles.errorCard}>
            <span style={{ fontSize: 16 }}>⚠️</span>
            <div style={{ flex: 1 }}>
              <div style={styles.errorTitle}>部分节点遇到问题</div>
              <div style={styles.errorDesc}>{failures[0]?.reason || '部分场所临时关闭，建议调整后续路线。'}</div>
            </div>
            <Icon name="chevronRight" size={16} color="#ccc" />
          </div>
        )}

        {/* 行程节点 */}
        <div style={styles.sectionTitle}>行程节点</div>
        <div style={styles.nodeList}>
          {timeline.map((node, index) => {
            const status = getNodeStatus(index)
            return (
              <div key={`${node.poi?.name}-${index}`} style={styles.nodeItem}>
                <div style={styles.nodeStatusCol}>
                  <div style={{
                    ...styles.nodeDot,
                    ...(status === 'done' ? styles.nodeDotDone : {}),
                    ...(status === 'active' ? styles.nodeDotActive : {}),
                  }}>
                    {status === 'done' && <Icon name="check" size={10} color="#fff" strokeWidth={3} />}
                    {status === 'active' && <span style={styles.activePulse} />}
                  </div>
                  {index < timeline.length - 1 && <div style={{ ...styles.nodeConnector, ...(status === 'done' ? { background: '#4caf50' } : {}) }} />}
                </div>

                <div style={styles.nodeThumb}>
                  <Icon name={getPoiIcon(node)} size={20} color="#ff8800" strokeWidth={1.8} />
                </div>

                <div style={styles.nodeContent}>
                  <div style={styles.nodeName}>{node.poi?.name || `地点${index + 1}`}</div>
                  <div style={styles.nodeTimeCat}>{node.start_time || '14:00'}–{node.end_time || '16:00'} | {node.poi?.category_l2 || '休闲'}</div>
                  {status === 'done' && <span style={styles.statusDone}>已完成</span>}
                  {status === 'active' && (
                    <div>
                      <span style={styles.statusActive}>执行中</span>
                      {index === 1 && (
                        <div style={styles.queueInfo}>
                          <span>当前叫号<strong>A28</strong></span>
                          <span>我的号码<strong>A35</strong></span>
                          <div style={styles.queueWait}>还需等待：<b>7桌</b></div>
                        </div>
                      )}
                    </div>
                  )}
                  {status === 'pending' && <span style={styles.statusPending}>待执行</span>}
                </div>

                <Icon name="chevronRight" size={14} color="#ddd" />
              </div>
            )
          })}
        </div>

        {/* ===== 操作区（原 ResultCard 内容合并） ===== */}
        <div style={styles.actionsSection}>
          {/* 订单凭证 */}
          {receipts.length > 0 && (
            <>
              <button style={styles.receiptToggle} onClick={() => setShowReceipts(!showReceipts)}>
                <span>🎫</span>
                <span style={styles.receiptTitle}>订单凭证 ({receipts.length})</span>
                <span style={styles.receiptExpand}>{showReceipts ? '收起 ↑' : '展开 ↓'}</span>
              </button>
              {showReceipts && (
                <div style={styles.receiptList}>
                  {receipts.map((r, i) => (
                    <div key={i} style={styles.receiptItem}>
                      <Icon name="checkCircle" size={14} color="#16a34a" strokeWidth={2} />
                      <div style={{ flex: 1 }}>
                        <div style={styles.receiptName}>{r.poi_name}</div>
                        <div style={styles.receiptMeta}>订单号：{r.order_no}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* 分享/海报按钮 */}
          <div style={styles.shareGrid}>
            <button style={styles.shareBtn} onClick={onShare}>
              🔗 分享给朋友
            </button>
            <button style={styles.shareBtnPrimary} onClick={onShareToNotes}>
              🤝 找搭子
            </button>
          </div>

          <button
            style={{ ...styles.posterBtn, opacity: posterLoading ? 0.7 : 1 }}
            onClick={handleGeneratePoster}
            disabled={posterLoading}
          >
            {posterLoading ? (
              <>
                <span style={styles.posterSpinner} />
                海报生成中，预计5s...
              </>
            ) : (
              <>🖼️ 生成旅行海报</>
            )}
          </button>
        </div>
      </main>

      {/* 底部固定栏 */}
      <footer style={styles.footer}>
        {isFinished ? (
          <>
            <button style={styles.footerOutline} onClick={onModify || onCancel}>✏️ 修改后续行程</button>
            <button style={styles.footerPrimary} onClick={onReset || onComplete}>+ 再安排一个</button>
          </>
        ) : (
          <>
            <button style={styles.footerOutline} onClick={onModify || onCancel}>✏️ 修改后续行程</button>
            <button style={styles.footerPrimary} onClick={onComplete}>查看结果</button>
          </>
        )}
      </footer>

      {posterUrl && <PosterPreview imageUrl={posterUrl} onClose={() => setPosterUrl(null)} />}
    </div>
  )
}

const styles = {
  screen: { minHeight: '100vh', width: '100%', background: '#f8f6f3', fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif', paddingBottom: 90, boxSizing: 'border-box' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#fff' },
  backBtn: { width: 36, height: 36, borderRadius: '50%', border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 },
  headerTitle: { margin: 0, fontSize: 16, fontWeight: 700 },
  moreBtn: { width: 36, height: 36, border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 },

  /* 进度条 */
  stepperRow: { display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px 24px', background: '#fff', borderBottom: '1px solid #f0f0f0' },
  stepItem: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, position: 'relative', flex: 1 },
  stepCircle: { width: 30, height: 30, borderRadius: '50%', background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ccc', fontSize: 12, fontWeight: 700 },
  stepCircleActive: { background: '#ff8800', color: '#fff' },
  stepCircleError: { background: '#ff4444', color: '#fff' },
  stepLabel: { fontSize: 10, color: '#999', fontWeight: 500 },
  stepLabelActive: { color: '#ff8800', fontWeight: 700 },
  stepLine: { position: 'absolute', top: 15, left: '60%', width: '80%', height: 2, background: '#e0e0e0' },
  stepLineActive: { background: '#ff8800' },

  content: { padding: '12px 16px' },

  /* 概要卡片 */
  summaryCard: { display: 'flex', gap: 12, background: '#fff', borderRadius: 14, padding: 14, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', marginBottom: 12 },
  summaryThumb: { width: 50, height: 50, borderRadius: 10, background: '#fff5e6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  summaryInfo: { flex: 1, minWidth: 0 },
  summaryTitle: { margin: '0 0 3px', fontSize: 15, fontWeight: 800 },
  summaryDate: { fontSize: 11, color: '#888', marginBottom: 6 },
  summaryMetrics: { display: 'flex', gap: 12, fontSize: 11, color: '#666' },

  /* 异常 */
  errorCard: { display: 'flex', alignItems: 'center', gap: 8, background: '#fff5f0', border: '1px solid #ffe0d0', borderRadius: 12, padding: '10px 14px', marginBottom: 12 },
  errorTitle: { fontSize: 13, fontWeight: 700, color: '#ff5500' },
  errorDesc: { fontSize: 11, color: '#888', marginTop: 2, lineHeight: 1.4 },

  /* 节点 */
  sectionTitle: { fontSize: 13, fontWeight: 800, color: '#1a1a1a', marginBottom: 8 },
  nodeList: { display: 'flex', flexDirection: 'column' },
  nodeItem: { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 0', borderBottom: '1px solid #f5f5f5' },
  nodeStatusCol: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: 18, paddingTop: 4 },
  nodeDot: { width: 16, height: 16, borderRadius: '50%', border: '2px solid #e0e0e0', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  nodeDotDone: { border: 'none', background: '#4caf50' },
  nodeDotActive: { border: 'none', background: '#ff8800' },
  activePulse: { width: 6, height: 6, borderRadius: '50%', background: '#fff' },
  nodeConnector: { width: 2, flex: 1, background: '#e0e0e0', marginTop: 3 },
  nodeThumb: { width: 42, height: 42, borderRadius: 8, background: '#fff5e6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  nodeContent: { flex: 1, minWidth: 0 },
  nodeName: { fontSize: 13, fontWeight: 700, color: '#1a1a1a', marginBottom: 2 },
  nodeTimeCat: { fontSize: 11, color: '#999' },
  statusDone: { display: 'inline-block', marginTop: 3, fontSize: 10, fontWeight: 600, color: '#4caf50', background: '#e8f5e9', padding: '2px 6px', borderRadius: 4 },
  statusActive: { display: 'inline-block', marginTop: 3, fontSize: 10, fontWeight: 600, color: '#ff8800', background: '#fff3e0', padding: '2px 6px', borderRadius: 4 },
  statusPending: { display: 'inline-block', marginTop: 3, fontSize: 10, fontWeight: 600, color: '#999', background: '#f5f5f5', padding: '2px 6px', borderRadius: 4 },
  queueInfo: { marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 11, color: '#666' },
  queueWait: { width: '100%', fontSize: 11, color: '#ff8800', marginTop: 2 },

  /* 操作区 */
  actionsSection: { marginTop: 16, paddingTop: 14, borderTop: '1px solid #f0f0f0' },
  receiptToggle: { display: 'flex', alignItems: 'center', gap: 6, width: '100%', padding: '12px 14px', borderRadius: 10, background: '#fff', border: 'none', cursor: 'pointer', marginBottom: 10, boxShadow: '0 1px 4px rgba(0,0,0,0.03)', textAlign: 'left', fontSize: 13 },
  receiptTitle: { flex: 1, fontWeight: 700, color: '#1a1a1a' },
  receiptExpand: { fontSize: 11, color: '#999' },
  receiptList: { background: '#fff', borderRadius: 10, padding: '6px 12px', marginBottom: 10 },
  receiptItem: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid #f8f8f8' },
  receiptName: { fontSize: 12, fontWeight: 600, color: '#1a1a1a' },
  receiptMeta: { fontSize: 10, color: '#999' },

  shareGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 },
  shareBtn: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '11px 0', borderRadius: 22, border: '1.5px solid #ff8800', background: '#fff', color: '#ff8800', fontSize: 12, fontWeight: 700, cursor: 'pointer' },
  shareBtnPrimary: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '11px 0', borderRadius: 22, border: 'none', background: 'linear-gradient(135deg, #ff8800 0%, #ff6600 100%)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', boxShadow: '0 2px 8px rgba(255,80,0,0.2)' },
  posterBtn: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', padding: '11px 0', borderRadius: 22, border: '1.5px dashed #ff8800', background: '#fffaf5', color: '#ff8800', fontSize: 12, fontWeight: 700, cursor: 'pointer' },
  posterSpinner: { display: 'inline-block', width: 14, height: 14, border: '2px solid #ff8800', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' },

  /* 底部 */
  footer: { position: 'fixed', bottom: 0, left: 0, right: 0, maxWidth: 560, margin: '0 auto', display: 'flex', gap: 10, padding: '12px 16px', background: '#fff', boxShadow: '0 -2px 12px rgba(0,0,0,0.04)', zIndex: 50 },
  footerOutline: { flex: 1, border: '1.5px solid #ff8800', borderRadius: 24, background: '#fff', color: '#ff8800', fontSize: 13, fontWeight: 700, padding: '12px 0', cursor: 'pointer' },
  footerPrimary: { flex: 1, border: 'none', borderRadius: 24, background: 'linear-gradient(135deg, #ff8800 0%, #ff5500 100%)', color: '#fff', fontSize: 13, fontWeight: 700, padding: '12px 0', cursor: 'pointer', boxShadow: '0 4px 12px rgba(255,80,0,0.2)' },
}
