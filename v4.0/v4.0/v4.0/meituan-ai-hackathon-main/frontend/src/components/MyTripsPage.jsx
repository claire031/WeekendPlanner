import React, { useState, useEffect } from 'react'
import { Icon } from '../theme.jsx'

/**
 * 我的行程页
 * props:
 *   trips       - Array<{ id, title, timestamp, plan, receipts, payload }>
 *   mockTrips   - Array<{ id, title, timestamp, plan, isMockNote, noteData }>
 *   onBack      - () => void
 *   onGenAINote - (trip) => void   // AI图文分享入口
 *   onEditNote  - (trip) => void   // 编辑笔记入口（mock trips 用）
 *   onTripCountChange - (count) => void
 */
export default function MyTripsPage({ trips = [], mockTrips = [], onBack, onGenAINote, onEditNote, onTripCountChange }) {
  const [selectedTrip, setSelectedTrip] = useState(null)
  const [localTrips, setLocalTrips] = useState(trips)
  const [localMockTrips, setLocalMockTrips] = useState(mockTrips)

  // 同步 trips prop 到 local state
  useEffect(() => {
    setLocalTrips(trips)
  }, [trips])

  useEffect(() => {
    setLocalMockTrips(mockTrips)
  }, [mockTrips])

  // 通知父组件行程数量变化（仅真实行程计入数量，mock notes 额外展示）
  useEffect(() => {
    onTripCountChange?.(localTrips.length)
  }, [localTrips.length, onTripCountChange])

  const handleDeleteTrip = async (tripId, e, isMock = false) => {
    e?.stopPropagation()
    if (isMock) {
      setLocalMockTrips(prev => prev.filter(t => t.id !== tripId))
      return
    }
    try {
      await fetch(`/api/trips/${tripId}`, { method: 'DELETE' })
    } catch {
      // 后端不可用时只用本地删除
    }
    setLocalTrips(prev => prev.filter(t => t.id !== tripId))
  }

  const allItems = [...localTrips, ...localMockTrips]

  if (selectedTrip) {
    return (
      <TripDetail
        trip={selectedTrip}
        onBack={() => setSelectedTrip(null)}
        onGenAINote={onGenAINote}
        onEditNote={onEditNote}
      />
    )
  }

  return (
    <div style={styles.screen}>
      <header style={styles.header}>
        <button style={styles.headerBtn} onClick={onBack} aria-label="返回">
          <Icon name="arrowLeft" size={24} color="#1a1918" strokeWidth={2.2} />
        </button>
        <div style={styles.headerTitle}>我的行程</div>
        <div style={{ width: 40 }} />
      </header>

      <main style={styles.content}>
        {allItems.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>🗺️</div>
            <div style={styles.emptyText}>还没有预定行程</div>
            <div style={styles.emptyHint}>完成一次智能规划并确认预定后，行程会自动保存到这里</div>
          </div>
        ) : (
          <>
            {localTrips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                onClick={() => setSelectedTrip(trip)}
                onDelete={(e) => handleDeleteTrip(trip.id, e)}
              />
            ))}
            {localMockTrips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                isMock
                onClick={() => setSelectedTrip({ ...trip, isMockNote: true })}
                onDelete={(e) => handleDeleteTrip(trip.id, e, true)}
              />
            ))}
          </>
        )}
      </main>
    </div>
  )
}

function TripCard({ trip, isMock, onClick, onDelete }) {
  const timeline = trip.plan?.timeline || []
  const dateStr = trip.timestamp
    ? new Date(trip.timestamp).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })
    : '未知日期'

  return (
    <button style={styles.tripCard} onClick={onClick}>
      <div style={styles.tripHeader}>
        <div style={styles.tripTheme}>{trip.plan?.theme || trip.title || '行程'}</div>
        <div style={styles.tripDateRow}>
          <div style={styles.tripDate}>{dateStr}</div>
          <button
            style={styles.deleteBtn}
            onClick={onDelete}
            title="删除"
          >
            <Icon name="trash" size={14} color="#c0b8b0" strokeWidth={2} />
          </button>
        </div>
      </div>

      <div style={styles.tripTimeline}>
        {timeline.slice(0, 3).map((node, i) => (
          <div key={i} style={styles.tripStep}>
            <div style={styles.tripDot} />
            <div style={styles.tripStepText}>
              <span style={styles.tripTime}>{node.start_time}</span>
              <span style={styles.tripPoi}>{node.poi?.name}</span>
            </div>
          </div>
        ))}
      </div>

      <div style={styles.tripFooter}>
        {isMock ? (
          <span style={styles.tripMockTag}>📝 可编辑笔记</span>
        ) : (
          <>
            <span style={styles.tripCost}>¥{Math.round(trip.plan?.total_cost || 0)}</span>
            <span style={styles.tripReceipts}>{(trip.receipts || []).length} 个订单</span>
          </>
        )}
        <Icon name="arrowRight" size={16} color="#c0b8b0" strokeWidth={2} />
      </div>
    </button>
  )
}

function TripDetail({ trip, onBack, onGenAINote, onEditNote }) {
  const timeline = trip.plan?.timeline || []
  const receipts = trip.receipts || []
  const payload = trip.im_payload || trip.imPayload || {}
  const isMock = trip.isMockNote

  const handleGenAINote = () => {
    onGenAINote?.(trip)
  }

  const handleEditNote = () => {
    onEditNote?.(trip)
  }

  return (
    <div style={styles.screen}>
      <header style={styles.header}>
        <button style={styles.headerBtn} onClick={onBack} aria-label="返回">
          <Icon name="arrowLeft" size={24} color="#1a1918" strokeWidth={2.2} />
        </button>
        <div style={styles.headerTitle}>{trip.plan?.theme || '行程详情'}</div>
        <div style={{ width: 40 }} />
      </header>

      <main style={styles.content}>
        {/* 行程摘要 */}
        <div style={styles.summaryCard}>
          <div style={styles.summaryTitle}>{payload?.title || trip.plan?.theme}</div>
          <div style={styles.summaryText}>{payload?.summary || ''}</div>
          {payload?.recipient_tips && (
            <div style={styles.summaryTip}>
              <Icon name="sparkles" size={14} color="#ff8c00" />
              {payload.recipient_tips}
            </div>
          )}
        </div>

        {/* 时间线 */}
        <div style={styles.sectionCard}>
          <div style={styles.sectionTitle}>行程时间线</div>
          {timeline.map((node, i) => (
            <div key={i} style={styles.timelineRow}>
              <div style={styles.timelineLeft}>
                <div style={styles.timelineTime}>{node.start_time}</div>
                {i < timeline.length - 1 && <div style={styles.timelineLine} />}
              </div>
              <div style={styles.timelineRight}>
                <div style={styles.timelineName}>{node.poi?.name}</div>
                <div style={styles.timelineMeta}>{node.poi?.category_l2} · {node.start_time}–{node.end_time}</div>
              </div>
            </div>
          ))}
        </div>

        {/* 订单凭证 */}
        {!isMock && receipts.length > 0 && (
          <div style={styles.sectionCard}>
            <div style={styles.sectionTitle}>订单凭证</div>
            {receipts.map((r, i) => (
              <div key={i} style={styles.receiptRow}>
                <Icon name="checkCircle" size={16} color="#52c41a" />
                <div style={styles.receiptInfo}>
                  <div style={styles.receiptName}>{r.poi_name}</div>
                  <div style={styles.receiptMeta}>订单号 {r.order_no} · {r.status === 'confirmed' ? '已确认' : r.status}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 操作区：mock 笔记显示编辑，真实行程显示分享 */}
        {isMock ? (
          <div style={styles.aiShareCard}>
            <div style={styles.aiShareTitle}>
              <Icon name="edit" size={18} color="#ff8c00" />
              编辑笔记
            </div>
            <div style={styles.aiShareDesc}>
              修改这条笔记的内容、图片和标签，编辑后将以原作者身份发布
            </div>
            <button
              style={styles.genBtn}
              onClick={handleEditNote}
            >
              <Icon name="edit" size={16} color="#ffffff" />
              编辑笔记
            </button>
          </div>
        ) : (
          <div style={styles.aiShareCard}>
            <div style={styles.aiShareTitle}>
              <Icon name="sparkles" size={18} color="#ff8c00" />
              分享到社区
            </div>
            <div style={styles.aiShareDesc}>
              把这条行程分享到笔记社区，和更多人交流真实体验
            </div>
            <button
              style={styles.genBtn}
              onClick={handleGenAINote}
            >
              <Icon name="share02" size={16} color="#ffffff" />
              分享到社区
            </button>
          </div>
        )}
      </main>
    </div>
  )
}

const styles = {
  screen: {
    minHeight: '100vh',
    width: "100%",
    background: 'linear-gradient(180deg, #fff9f0 0%, #f7f4f0 100%)',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  header: {
    height: 56,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 12px',
    background: 'rgba(255,255,255,0.95)',
    borderBottom: '1px solid rgba(0,0,0,0.04)',
    position: 'sticky',
    top: 0,
    zIndex: 10,
    backdropFilter: 'blur(10px)',
  },
  headerBtn: {
    width: 40,
    height: 40,
    border: 'none',
    background: 'transparent',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: 800,
    color: '#1a1918',
  },
  content: {
    flex: 1,
    padding: '14px 14px 40px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  empty: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '60px 24px',
    gap: 12,
    textAlign: 'center',
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 800,
    color: '#1a1918',
  },
  emptyHint: {
    fontSize: 13,
    color: '#9a8a78',
    lineHeight: 1.6,
  },
  tripCard: {
    border: 'none',
    background: '#ffffff',
    borderRadius: 20,
    padding: '14px 16px',
    textAlign: 'left',
    cursor: 'pointer',
    boxShadow: '0 6px 18px rgba(0,0,0,0.06)',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  tripHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tripTheme: {
    fontSize: 16,
    fontWeight: 900,
    color: '#1a1918',
  },
  tripDateRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  tripTimeline: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  tripStep: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  tripDot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    background: '#fb8500',
    flexShrink: 0,
  },
  tripStepText: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
  },
  tripTime: {
    fontSize: 12,
    color: '#9a8878',
    fontWeight: 600,
    minWidth: 36,
  },
  tripPoi: {
    fontSize: 13,
    color: '#3a3330',
    fontWeight: 700,
  },
  tripFooter: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingTop: 6,
    borderTop: '1px solid #f4ede4',
  },
  tripCost: {
    fontSize: 15,
    fontWeight: 900,
    color: '#fb8500',
    flex: 1,
  },
  tripReceipts: {
    fontSize: 12,
    color: '#9a8878',
    fontWeight: 600,
  },
  tripMockTag: {
    fontSize: 12,
    color: '#ff8800',
    fontWeight: 700,
    flex: 1,
  },
  // --- 详情页 ---
  summaryCard: {
    background: 'linear-gradient(135deg, #ffb300 0%, #ff8c00 100%)',
    borderRadius: 20,
    padding: 16,
    color: '#ffffff',
    boxShadow: '0 10px 24px rgba(255,140,0,0.22)',
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 900,
    marginBottom: 8,
  },
  summaryText: {
    fontSize: 13,
    lineHeight: 1.65,
    opacity: 0.95,
  },
  summaryTip: {
    marginTop: 10,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    fontWeight: 700,
    background: 'rgba(255,255,255,0.18)',
    borderRadius: 10,
    padding: '6px 10px',
  },
  sectionCard: {
    background: '#ffffff',
    borderRadius: 20,
    padding: '14px 16px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 900,
    color: '#1a1918',
    marginBottom: 12,
  },
  timelineRow: {
    display: 'flex',
    gap: 12,
    paddingBottom: 4,
  },
  timelineLeft: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    width: 44,
    flexShrink: 0,
  },
  timelineTime: {
    fontSize: 12,
    fontWeight: 800,
    color: '#fb8500',
  },
  timelineLine: {
    width: 1,
    flex: 1,
    minHeight: 20,
    background: '#f0e8df',
    margin: '4px 0',
  },
  timelineRight: {
    paddingBottom: 12,
    flex: 1,
  },
  timelineName: {
    fontSize: 14,
    fontWeight: 800,
    color: '#1a1918',
  },
  timelineMeta: {
    fontSize: 12,
    color: '#9a8878',
    marginTop: 2,
  },
  receiptRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: '8px 0',
    borderBottom: '1px solid #f4ede4',
  },
  receiptInfo: {
    flex: 1,
  },
  receiptName: {
    fontSize: 13,
    fontWeight: 700,
    color: '#1a1918',
  },
  receiptMeta: {
    fontSize: 11,
    color: '#9a8878',
    marginTop: 2,
  },
  aiShareCard: {
    background: '#ffffff',
    borderRadius: 20,
    padding: '16px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
  },
  aiShareTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 15,
    fontWeight: 900,
    color: '#1a1918',
    marginBottom: 6,
  },
  aiShareDesc: {
    fontSize: 12,
    color: '#9a8878',
    lineHeight: 1.6,
    marginBottom: 14,
  },
  genBtn: {
    width: '100%',
    height: 48,
    border: 'none',
    borderRadius: 16,
    background: 'linear-gradient(135deg, #fb8500 0%, #ffb84d 100%)',
    color: '#ffffff',
    fontSize: 15,
    fontWeight: 900,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: '0 4px 14px rgba(251,133,0,0.3)',
  },
}
