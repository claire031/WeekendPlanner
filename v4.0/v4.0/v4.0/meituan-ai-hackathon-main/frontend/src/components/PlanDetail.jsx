import React, { useState } from 'react'
import { Icon } from '../theme.jsx'
import {
  defaultPlans,
  formatPoiDistance,
  formatPoiTravelTime,
  formatDuration,
  formatMoney,
  getBaiduSocialMetrics,
  getDurationMinutes,
  getPerPersonCost,
  getPeople,
  getPoiIcon,
  getPrimaryRisk,
  getScore,
  getStartTime,
  getTotalCost,
  getVenueIssues,
  hasBaiduSocialSignal,
  summarizeRisk,
} from '../mobileData.js'

const poiCategories = ['自然风光', '室内乐园', '美食推荐', '休闲娱乐', '文化艺术', '购物体验']
const poiColors = ['#2e7d32', '#e65100', '#d84315', '#5c6bc0', '#6a1b9a', '#00838f']

export default function PlanDetail({ plan = defaultPlans[0], onBook, onBack, onShare, onModify, onFindBuddy }) {
  const [activeTab, setActiveTab] = useState('行程安排')
  const [actionFeedback, setActionFeedback] = useState('')
  const people = getPeople(plan)
  const totalCost = getTotalCost(plan)
  const perPersonCost = getPerPersonCost(plan)
  const duration = getDurationMinutes(plan)
  const timeline = plan?.timeline?.length ? plan.timeline : defaultPlans[0].timeline
  const score = getScore(plan)

  const tabs = ['行程安排', '路线地图', '费用明细', `用户评价(${Math.floor(score * 10 + 20)})`]

  return (
    <div style={styles.screen}>
      {/* ===== Hero 区域 ===== */}
      <div style={styles.heroSection}>
        {/* 顶部导航 */}
        <header style={styles.header}>
          <button style={styles.backBtn} onClick={onBack}>
            <Icon name="arrowLeft" size={20} color="#1a1a1a" strokeWidth={2.2} />
          </button>
          <div style={styles.headerRight}>
            <button style={styles.headerAction} onClick={() => {}}>
              <Icon name="star" size={16} color="#666" strokeWidth={2} />
              <span>收藏</span>
            </button>
            <button style={styles.headerAction} onClick={onShare}>
              <Icon name="share" size={16} color="#666" strokeWidth={2} />
              <span>分享</span>
            </button>
            <button style={styles.headerMore}>
              <Icon name="more" size={18} color="#666" strokeWidth={2} />
            </button>
          </div>
        </header>

        {/* 标题区 */}
        <div style={styles.heroContent}>
          <span style={styles.aiBadge}>✦ AI 生成路线 &gt;</span>
          <h1 style={styles.heroTitle}>{plan.theme || '周末北京亲子半日游'}</h1>
          <p style={styles.heroDesc}>
            {plan.red_flags?.[0] ? summarizeRisk(plan.red_flags[0]) : '遛娃放电好去处，亲近自然 + 室内游乐 + 美食轻松玩'}
          </p>
          <div style={styles.tagRow}>
            {(plan.tags || ['亲子出行', '半日游', '自然公园', '室内乐园']).slice(0, 4).map((tag) => (
              <span key={tag} style={styles.heroTag}>{tag}</span>
            ))}
          </div>
        </div>
      </div>

      {/* ===== 四格指标 ===== */}
      <div style={styles.metricsCard}>
        <div style={styles.metricBlock}>
          <span style={styles.metricIconWrap}>
            <Icon name="clock" size={18} color="#ff8800" strokeWidth={2} />
          </span>
          <strong style={styles.metricValue}>{formatDuration(duration)}</strong>
          <span style={styles.metricLabel}>推荐时长</span>
        </div>
        <div style={styles.metricBlock}>
          <span style={{ ...styles.metricIconWrap, background: '#e8f5e9' }}>
            <Icon name="wallet" size={18} color="#4caf50" strokeWidth={2} />
          </span>
          <strong style={styles.metricValue}>¥{formatMoney(perPersonCost)}/人</strong>
          <span style={styles.metricLabel}>预算参考</span>
        </div>
        <div style={styles.metricBlock}>
          <span style={{ ...styles.metricIconWrap, background: '#e3f2fd' }}>
            <Icon name="mapPin" size={18} color="#1e88e5" strokeWidth={2} />
          </span>
          <strong style={styles.metricValue}>{formatPoiDistance(timeline[0]?.poi) || '约5km'}</strong>
          <span style={styles.metricLabel}>步行总距离</span>
        </div>
        <div style={styles.metricBlock}>
          <span style={{ ...styles.metricIconWrap, background: '#fff3e0' }}>
            <Icon name="heart" size={18} color="#ff8800" strokeWidth={2} />
          </span>
          <strong style={styles.metricValue}>{Math.floor(score * 10 + 52)}%</strong>
          <span style={styles.metricLabel}>用户满意度</span>
        </div>
      </div>

      {/* 热门标签 */}
      <div style={styles.hotRow}>
        <span style={styles.hotBadge}>🔥 本周热门路线 TOP 3</span>
        <span style={styles.hotRight}>已被 {Math.floor(score * 20 + 60)} 人复刻 &gt;</span>
      </div>

      {/* ===== Tab 切换 ===== */}
      <div style={styles.tabRow}>
        {tabs.map((tab) => (
          <button
            key={tab}
            style={{ ...styles.tabItem, ...(activeTab === tab ? styles.tabItemActive : {}) }}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
            {activeTab === tab && <div style={styles.tabIndicator} />}
          </button>
        ))}
      </div>

      {/* ===== 行程时间轴 ===== */}
      <main style={styles.content}>
        <div style={styles.timelineWrap}>
          {timeline.map((node, index) => (
            <div key={`${node.start_time}-${node.poi?.name}-${index}`} style={styles.timelineItem}>
              {/* 左侧时间 + 圆点 */}
              <div style={styles.timeCol}>
                <div style={styles.timeText}>{node.start_time || `${9 + index * 2}:00`}</div>
                <div style={styles.timeSub}>建议时长<br/>{node.duration_min || 90}min</div>
                <div style={styles.timeDot} />
                {index < timeline.length - 1 && <div style={styles.timeLine} />}
              </div>

              {/* 右侧卡片 */}
              <div style={styles.poiCard}>
                {/* 图片占位 */}
                <div style={styles.poiImagePlaceholder}>
                  <Icon name={getPoiIcon(node)} size={28} color="#ff8800" strokeWidth={1.8} />
                </div>

                {/* 信息 */}
                <div style={styles.poiInfo}>
                  <div style={styles.poiHeader}>
                    <h3 style={styles.poiName}>{node.poi?.name || `地点${index + 1}`}</h3>
                    <button style={styles.bookmarkBtn}>
                      <Icon name="bookmark" size={16} color="#ccc" strokeWidth={2} />
                    </button>
                  </div>
                  <span style={{ ...styles.poiCategory, color: poiColors[index % poiColors.length] }}>
                    {node.poi?.category_l2 || poiCategories[index % poiCategories.length]}
                  </span>
                  <p style={styles.poiDesc}>
                    {node.poi?.features?.[0] || '环境优美，适合休闲放松，值得一去'}
                  </p>
                  <div style={styles.poiAddress}>
                    <Icon name="mapPin" size={12} color="#bbb" strokeWidth={2} />
                    <span>{node.poi?.address || '北京市朝阳区'}</span>
                    <Icon name="chevronRight" size={12} color="#ccc" strokeWidth={2} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={styles.disclaimer}>
          <Icon name="info" size={14} color="#bbb" strokeWidth={2} />
          <span>行程可根据实际情况调整</span>
        </div>
      </main>

      {/* ===== 底部固定栏 ===== */}
      <footer style={styles.footer}>
        <div style={styles.footerLeft}>
          <span style={styles.footerPrice}>¥{formatMoney(perPersonCost)}</span>
          <span style={styles.footerUnit}>/人</span>
          <div style={styles.footerSub}>费用参考 | {formatDuration(duration)}</div>
        </div>
        <div style={styles.footerButtons}>
          <button style={styles.findBuddyButton} onClick={onFindBuddy}>找搭子</button>
          <button style={styles.executeButton} onClick={onBook}>
            <span style={{ marginRight: 4 }}>✦</span>一键执行
          </button>
        </div>
      </footer>
    </div>
  )
}

const styles = {
  screen: {
    minHeight: '100vh',
    width: '100%',
    background: '#f8f6f3',
    color: '#1a1a1a',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    paddingBottom: 90,
    boxSizing: 'border-box',
  },

  /* Hero */
  heroSection: {
    background: 'linear-gradient(180deg, #ffb800 0%, #ffc940 60%, #fff3d6 100%)',
    padding: '10px 16px 20px',
    position: 'relative',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    position: 'relative',
    zIndex: 2,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255,255,255,0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  headerAction: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    border: '1px solid #e0e0e0',
    borderRadius: 16,
    background: '#fff',
    padding: '5px 10px',
    fontSize: 12,
    color: '#666',
    cursor: 'pointer',
  },
  headerMore: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    border: '1px solid #e0e0e0',
    background: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  heroContent: {
    position: 'relative',
    zIndex: 2,
  },
  aiBadge: {
    display: 'inline-block',
    fontSize: 12,
    fontWeight: 600,
    color: '#ff6b00',
    marginBottom: 6,
  },
  heroTitle: {
    margin: '0 0 6px',
    fontSize: 24,
    fontWeight: 900,
    color: '#1a1a1a',
    lineHeight: 1.3,
  },
  heroDesc: {
    margin: '0 0 10px',
    fontSize: 13,
    color: '#555',
    lineHeight: 1.5,
  },
  tagRow: {
    display: 'flex',
    gap: 6,
    flexWrap: 'wrap',
  },
  heroTag: {
    padding: '4px 10px',
    borderRadius: 4,
    border: '1px solid rgba(255,100,0,0.2)',
    background: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    fontWeight: 600,
    color: '#e65100',
  },

  /* 四格指标 */
  metricsCard: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr 1fr',
    gap: 0,
    margin: '0 16px',
    marginTop: -8,
    background: '#fff',
    borderRadius: 14,
    padding: '16px 8px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
    position: 'relative',
    zIndex: 3,
  },
  metricBlock: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
  },
  metricIconWrap: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: '#fff3e0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: 800,
    color: '#1a1a1a',
  },
  metricLabel: {
    fontSize: 10,
    color: '#999',
  },

  /* 热门 */
  hotRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 20px',
  },
  hotBadge: {
    fontSize: 13,
    fontWeight: 700,
    color: '#e65100',
  },
  hotRight: {
    fontSize: 12,
    color: '#999',
  },

  /* Tab */
  tabRow: {
    display: 'flex',
    gap: 0,
    padding: '0 16px',
    borderBottom: '1px solid #f0f0f0',
    background: '#fff',
  },
  tabItem: {
    flex: 1,
    border: 'none',
    background: 'transparent',
    padding: '12px 0',
    fontSize: 13,
    fontWeight: 500,
    color: '#999',
    cursor: 'pointer',
    position: 'relative',
    textAlign: 'center',
  },
  tabItemActive: {
    fontWeight: 800,
    color: '#1a1a1a',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 20,
    height: 3,
    borderRadius: 2,
    background: '#ff8800',
  },

  /* 内容 */
  content: {
    padding: '16px 16px 0',
    background: '#fff',
  },

  /* 时间轴 */
  timelineWrap: {
    display: 'flex',
    flexDirection: 'column',
  },
  timelineItem: {
    display: 'grid',
    gridTemplateColumns: '70px 1fr',
    gap: 12,
    minHeight: 120,
  },
  timeCol: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    position: 'relative',
  },
  timeText: {
    fontSize: 14,
    fontWeight: 800,
    color: '#1a1a1a',
  },
  timeSub: {
    fontSize: 10,
    color: '#bbb',
    textAlign: 'center',
    marginTop: 2,
    lineHeight: 1.3,
  },
  timeDot: {
    width: 10,
    height: 10,
    borderRadius: '50%',
    background: '#ff8800',
    marginTop: 6,
    flexShrink: 0,
  },
  timeLine: {
    width: 2,
    flex: 1,
    background: '#ff8800',
    marginTop: 4,
  },

  /* POI 卡片 */
  poiCard: {
    display: 'flex',
    gap: 10,
    padding: '12px 0',
    borderBottom: '1px solid #f5f5f5',
  },
  poiImagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 10,
    background: '#fff5e6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  poiInfo: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
  },
  poiHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  poiName: {
    margin: 0,
    fontSize: 15,
    fontWeight: 800,
    color: '#1a1a1a',
  },
  bookmarkBtn: {
    border: 'none',
    background: 'transparent',
    padding: 0,
    cursor: 'pointer',
  },
  poiCategory: {
    fontSize: 11,
    fontWeight: 700,
  },
  poiDesc: {
    margin: 0,
    fontSize: 12,
    color: '#888',
    lineHeight: 1.4,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  poiAddress: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 11,
    color: '#bbb',
    marginTop: 2,
  },

  disclaimer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '16px 0',
    fontSize: 12,
    color: '#ccc',
  },

  /* 底部 */
  footer: {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    maxWidth: 560,
    margin: '0 auto',
    height: 72,
    background: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 16px',
    boxShadow: '0 -2px 16px rgba(0,0,0,0.06)',
    zIndex: 50,
  },
  footerLeft: {
    display: 'flex',
    flexDirection: 'column',
  },
  footerPrice: {
    fontSize: 22,
    fontWeight: 900,
    color: '#ff5500',
    display: 'inline',
  },
  footerUnit: {
    fontSize: 13,
    color: '#ff5500',
    fontWeight: 600,
  },
  footerSub: {
    fontSize: 11,
    color: '#999',
    marginTop: 1,
  },
  footerButtons: {
    display: 'flex',
    gap: 8,
  },
  findBuddyButton: {
    border: '1.5px solid #ff8800',
    background: 'transparent',
    borderRadius: 22,
    padding: '10px 18px',
    fontSize: 14,
    fontWeight: 700,
    color: '#ff8800',
    cursor: 'pointer',
  },
  executeButton: {
    border: 'none',
    borderRadius: 22,
    background: 'linear-gradient(135deg, #ff8800 0%, #ff5500 100%)',
    padding: '10px 20px',
    fontSize: 14,
    fontWeight: 700,
    color: '#ffffff',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(255,80,0,0.25)',
  },
}
