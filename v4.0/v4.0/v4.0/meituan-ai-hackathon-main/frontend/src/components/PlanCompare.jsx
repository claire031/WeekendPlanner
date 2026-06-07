import React, { useMemo, useRef, useState } from 'react'
import { Icon } from '../theme.jsx'
import {
  defaultPlans,
  formatDuration,
  formatMoney,
  getDistance,
  getDurationMinutes,
  getLiveSourceLabel,
  getPerPersonCost,
  getPeople,
  getPlanBaiduSocialSummary,
  getPlanWeather,
  getPlanTag,
  getPoiIcon,
  getPrimaryRisk,
  getScore,
  getVenueIssueSummary,
  summarizeRisk,
} from '../mobileData.js'

export default function PlanCompare({ plans, onSelectPlan, onBack, source = 'normal' }) {
  const allPlans = plans?.length ? plans : defaultPlans
  const isReplicate = source === 'replicate'
  const displayPlans = isReplicate ? allPlans.slice(0, 1) : allPlans
  const [currentIndex, setCurrentIndex] = useState(0)
  const touchStartRef = useRef(null)

  const currentPlan = displayPlans[currentIndex] || displayPlans[0] || allPlans[0]
  const metrics = useMemo(() => ({
    people: getPeople(currentPlan),
    price: getPerPersonCost(currentPlan),
    duration: formatDuration(getDurationMinutes(currentPlan)).replace('分钟', '分'),
    distance: getDistance(currentPlan),
    score: getScore(currentPlan).toFixed(1),
    liveSource: getLiveSourceLabel(currentPlan),
    weather: getPlanWeather(currentPlan),
  }), [currentPlan])

  const changeIndex = (delta) => {
    setCurrentIndex((index) => (index + delta + displayPlans.length) % displayPlans.length)
  }

  const handleTouchEnd = (event) => {
    if (touchStartRef.current == null) return
    const delta = event.changedTouches[0].clientX - touchStartRef.current
    if (Math.abs(delta) > 40) changeIndex(delta > 0 ? -1 : 1)
    touchStartRef.current = null
  }

  return (
    <div style={styles.screen}>
      {/* 顶部 */}
      <header style={styles.header}>
        <button style={styles.backBtn} onClick={onBack}>
          <Icon name="arrowLeft" size={22} color="#1a1a1a" strokeWidth={2.2} />
        </button>
      </header>

      {/* 标题 */}
      <div style={styles.titleSection}>
        <h1 style={styles.mainTitle}>
          为你准备了 <span style={styles.titleHighlight}>{displayPlans.length}</span> 套路线
        </h1>
        <p style={styles.subtitle}>✦ 已结合真实评价、热度与顺路度为你优选</p>
      </div>

      {/* 方案卡片区 */}
      <main
        style={styles.stage}
        onTouchStart={(e) => { touchStartRef.current = e.touches[0].clientX }}
        onTouchEnd={handleTouchEnd}
      >
        {/* 左右滑动提示 */}
        {!isReplicate && displayPlans.length > 1 && (
          <>
            <div style={{ ...styles.sideHint, left: 0 }} onClick={() => changeIndex(-1)}>
              <Icon name="chevronLeft" size={18} color="#ff8800" strokeWidth={2.5} />
            </div>
            <div style={{ ...styles.sideHint, right: 0 }} onClick={() => changeIndex(1)}>
              <Icon name="chevronRight" size={18} color="#ff8800" strokeWidth={2.5} />
            </div>
          </>
        )}

        <section key={currentPlan.plan_id || currentIndex} style={styles.planCard}>
          {/* 标签区 */}
          <div style={styles.tagRow}>
            <span style={styles.planTag}>
              <span style={{ marginRight: 4 }}>⭐</span>
              {isReplicate ? '笔记复刻' : getPlanTag(currentPlan, currentIndex)}
            </span>
            <div style={styles.tagRight}>
              <span style={styles.tagPill}>{metrics.liveSource}</span>
              <span style={styles.tagPill}>实时校验</span>
            </div>
          </div>

          {/* 天气行 */}
          {metrics.weather && (
            <div style={styles.weatherRow}>
              <span style={styles.weatherBadge}>高德实时</span>
              <span style={styles.weatherText}>{metrics.weather}</span>
            </div>
          )}

          {/* 方案标题 */}
          <h2 style={styles.planTitle}>
            {currentPlan.theme || '周末家庭欢乐时光'}
            <span style={{ fontSize: 16, marginLeft: 4, color: '#ffb800' }}>✦</span>
          </h2>

          {/* 指标行 */}
          <div style={styles.metricsRow}>
            <div style={styles.metricItem}>
              <span style={styles.metricIcon}>
                <Icon name="wallet" size={16} color="#ff8800" strokeWidth={2} />
              </span>
              <span><strong>¥{formatMoney(metrics.price)}</strong> /人</span>
            </div>
            <div style={styles.metricItem}>
              <span style={styles.metricIcon}>
                <Icon name="clock" size={16} color="#ff8800" strokeWidth={2} />
              </span>
              <span><strong>{metrics.duration}</strong></span>
            </div>
            <div style={styles.metricItem}>
              <span style={styles.metricIcon}>
                <Icon name="mapPin" size={16} color="#ff8800" strokeWidth={2} />
              </span>
              <span><strong>{metrics.distance}km</strong></span>
            </div>
          </div>

          {/* 时间轴 */}
          <div style={styles.timeline}>
            {(currentPlan.timeline || []).slice(0, 3).map((node, index) => (
              <div key={`${node.start_time}-${node.poi?.name}-${index}`} style={styles.timelineItem}>
                <div style={styles.railDot} />
                {index < 2 && <div style={styles.railLine} />}
                <div style={styles.timelineContent}>
                  <div style={styles.timeText}>{node.start_time || '14:00'}</div>
                  <div style={styles.poiName}>{node.poi?.name || `地点${index + 1}`}</div>
                  {index === 1 && (
                    <div style={styles.poiMeta}>
                      <span style={styles.scoreChip}>
                        <Icon name="star" size={12} color="#ffac00" fill="#ffac00" strokeWidth={1.5} />
                        {metrics.score}
                      </span>
                      {getPrimaryRisk(currentPlan) && (
                        <span style={styles.riskChip}>
                          <Icon name="warning" size={12} color="#ff8800" strokeWidth={2} />
                          {summarizeRisk(getPrimaryRisk(currentPlan))}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div style={styles.poiIcon}>
                  <Icon name={getPoiIcon(node)} size={20} color="#ffc44d" strokeWidth={1.8} />
                </div>
              </div>
            ))}
          </div>

          {/* 适合场景 */}
          <div style={styles.scenarioRow}>
            <span style={{ marginRight: 6, fontSize: 14 }}>🧡</span>
            适合周末文艺约会 / 朋友小聚 / 轻社交
          </div>

          {/* 查看详情按钮 */}
          <button style={styles.detailButton} onClick={() => onSelectPlan?.(currentPlan)}>
            查看详情
          </button>
        </section>

        {/* 底部其他方案缩略 + 分页点 */}
        {!isReplicate && displayPlans.length > 1 && (
          <>
            <div style={styles.otherPlansRow}>
              {displayPlans.map((plan, index) => {
                if (index === currentIndex) return null
                return (
                  <button
                    key={plan.plan_id || index}
                    style={styles.otherPlanCard}
                    onClick={() => setCurrentIndex(index)}
                  >
                    <span style={styles.otherPlanIndex}>{index + 1}</span>
                    <div style={styles.otherPlanText}>
                      <div style={styles.otherPlanTitle}>{plan.theme || `方案${index + 1}`}</div>
                      <div style={styles.otherPlanMeta}>
                        ¥{formatMoney(getPerPersonCost(plan))}/人 · {formatDuration(getDurationMinutes(plan)).replace('分钟', '分')} · {getDistance(plan)}km
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            <div style={styles.dots}>
              {displayPlans.map((_, index) => (
                <button
                  key={index}
                  style={{ ...styles.dot, ...(index === currentIndex ? styles.dotActive : {}) }}
                  onClick={() => setCurrentIndex(index)}
                  aria-label={`第${index + 1}套方案`}
                />
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}

const styles = {
  screen: {
    minHeight: '100vh',
    width: '100%',
    background: 'linear-gradient(180deg, #ffb800 0%, #ffc940 30%, #fff3d6 60%, #fdf8f0 100%)',
    color: '#1a1a1a',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    overflowX: 'hidden',
    paddingBottom: 40,
    boxSizing: 'border-box',
  },
  header: {
    padding: '12px 16px 0',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255,255,255,0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  titleSection: {
    textAlign: 'center',
    padding: '8px 16px 16px',
  },
  mainTitle: {
    margin: 0,
    fontSize: 24,
    fontWeight: 900,
    color: '#1a1a1a',
  },
  titleHighlight: {
    color: '#ff5500',
    fontSize: 28,
    fontWeight: 900,
  },
  subtitle: {
    margin: '6px 0 0',
    fontSize: 13,
    color: '#666',
    fontWeight: 500,
  },

  /* 卡片区 */
  stage: {
    position: 'relative',
    padding: '0 16px',
  },
  sideHint: {
    position: 'absolute',
    top: '40%',
    width: 28,
    height: 60,
    borderRadius: 14,
    background: 'rgba(255,255,255,0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    zIndex: 3,
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  },

  /* 方案卡片 */
  planCard: {
    borderRadius: 20,
    background: '#ffffff',
    padding: '16px 18px 20px',
    boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
    animation: 'fadeIn 0.2s ease',
  },
  tagRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  planTag: {
    borderRadius: 20,
    background: 'linear-gradient(135deg, #ff9500 0%, #ff6b00 100%)',
    color: '#ffffff',
    padding: '6px 14px',
    fontSize: 13,
    fontWeight: 700,
  },
  tagRight: {
    display: 'flex',
    gap: 6,
  },
  tagPill: {
    padding: '4px 10px',
    borderRadius: 6,
    border: '1px solid #e8e0d8',
    background: '#fff',
    fontSize: 11,
    color: '#666',
    fontWeight: 600,
  },
  weatherRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  weatherBadge: {
    padding: '2px 8px',
    borderRadius: 4,
    background: '#fff3e0',
    color: '#ff8800',
    fontSize: 11,
    fontWeight: 700,
  },
  weatherText: {
    fontSize: 12,
    color: '#888',
  },
  planTitle: {
    margin: '0 0 14px',
    fontSize: 22,
    fontWeight: 900,
    color: '#1a1a1a',
  },
  metricsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    paddingBottom: 14,
    borderBottom: '1px dashed #eee',
    marginBottom: 16,
  },
  metricItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 13,
    color: '#333',
  },
  metricIcon: {
    width: 28,
    height: 28,
    borderRadius: '50%',
    background: '#fff3e0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  /* 时间轴 */
  timeline: {
    position: 'relative',
    paddingLeft: 20,
  },
  timelineItem: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '1fr 30px',
    gap: 8,
    paddingBottom: 20,
    paddingLeft: 16,
  },
  railDot: {
    position: 'absolute',
    left: -6,
    top: 6,
    width: 12,
    height: 12,
    borderRadius: '50%',
    background: '#ff8800',
  },
  railLine: {
    position: 'absolute',
    left: -1,
    top: 18,
    width: 2,
    height: 'calc(100% - 12px)',
    background: '#ff8800',
  },
  timelineContent: {
    minWidth: 0,
  },
  timeText: {
    color: '#ff6b00',
    fontSize: 18,
    fontWeight: 900,
    marginBottom: 4,
  },
  poiName: {
    color: '#1a1a1a',
    fontSize: 15,
    fontWeight: 800,
    marginBottom: 6,
  },
  poiMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  scoreChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    padding: '3px 8px',
    borderRadius: 6,
    border: '1px solid #ffe0a0',
    fontSize: 12,
    fontWeight: 700,
    color: '#ff9900',
  },
  riskChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    padding: '3px 8px',
    borderRadius: 6,
    background: '#fff4e0',
    fontSize: 12,
    fontWeight: 700,
    color: '#ff8800',
  },
  poiIcon: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingTop: 4,
    opacity: 0.6,
  },

  /* 适合场景 */
  scenarioRow: {
    display: 'flex',
    alignItems: 'center',
    padding: '10px 0',
    fontSize: 12,
    color: '#888',
    borderTop: '1px dashed #eee',
    marginTop: 4,
  },

  /* 查看详情 */
  detailButton: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    border: 'none',
    background: 'linear-gradient(135deg, #ffb000 0%, #ff8800 100%)',
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 800,
    cursor: 'pointer',
    boxShadow: '0 4px 16px rgba(255,130,0,0.25)',
    marginTop: 12,
  },

  /* 底部其他方案 */
  otherPlansRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    marginTop: 14,
  },
  otherPlanCard: {
    width: '100%',
    border: 'none',
    borderRadius: 14,
    background: '#ffffff',
    padding: '14px 16px',
    boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    cursor: 'pointer',
    textAlign: 'left',
  },
  otherPlanIndex: {
    width: 28,
    height: 28,
    borderRadius: '50%',
    background: '#ff8800',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 13,
    fontWeight: 700,
    flexShrink: 0,
  },
  otherPlanText: {
    flex: 1,
    minWidth: 0,
  },
  otherPlanTitle: {
    fontSize: 13,
    fontWeight: 700,
    color: '#1a1a1a',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  otherPlanMeta: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },

  /* 分页点 */
  dots: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    border: 'none',
    background: '#ddd',
    padding: 0,
    cursor: 'pointer',
  },
  dotActive: {
    background: '#ff8800',
    width: 20,
    borderRadius: 4,
  },
}
