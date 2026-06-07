import React from 'react'
import { defaultPlans, formatDuration, formatMoney, getDurationMinutes, getPeople, getPoiEmoji, getTotalCost } from '../mobileData.js'

const scoreRows = [
  ['体验感', 5],
  ['性价比', 4],
  ['推荐度', 5],
  ['舒适度', 4],
  ['便利度', 4],
]

export default function ShareCard({ plan = defaultPlans[0], onClose }) {
  const timeline = plan?.timeline?.length ? plan.timeline : defaultPlans[0].timeline
  const people = getPeople(plan)
  const total = getTotalCost(plan)

  return (
    <div style={styles.overlay} onClick={onClose}>
      <article style={styles.card} onClick={(event) => event.stopPropagation()}>
        <header style={styles.header}>我的周末行程</header>

        <section style={styles.content}>
          <div style={styles.bigStats}>
            <span>{people}人</span>
            <b>·</b>
            <span>{formatDuration(getDurationMinutes(plan)).replace('15分钟', '')}</span>
            <b>·</b>
            <span>¥{formatMoney(total)}</span>
          </div>

          <div style={styles.routeList}>
            {timeline.slice(0, 3).map((node) => (
              <div key={`${node.start_time}-${node.poi?.name}`} style={styles.routeItem}>
                <span>{getPoiEmoji(node)}</span>
                <strong>{node.poi?.name || '目的地'}</strong>
              </div>
            ))}
          </div>

          <div style={styles.divider} />

          <div style={styles.scores}>
            {scoreRows.map(([label, value]) => (
              <div key={label} style={styles.scoreRow}>
                <span>{label}</span>
                <div style={styles.dots}>
                  {Array.from({ length: 5 }).map((_, index) => (
                    <i key={index} style={{ ...styles.scoreDot, ...(index >= value ? styles.scoreDotEmpty : {}) }} />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div style={styles.divider} />

          <footer style={styles.footer}>
            <div style={styles.brand}>生活通</div>
            <div style={styles.qr}>小程序码<br />占位区</div>
          </footer>
        </section>
      </article>
    </div>
  )
}

const styles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.48)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    zIndex: 200,
  },
  card: {
    width: 'min(100%, 816px)',
    maxWidth: 420,
    aspectRatio: '1 / 1',
    borderRadius: 18,
    border: '2px solid #f4a700',
    background: '#ffffff',
    overflow: 'hidden',
    color: '#f4aa00',
    boxShadow: '0 22px 56px rgba(0,0,0,0.22)',
    animation: 'scaleIn 0.2s ease',
  },
  header: {
    height: 52,
    background: 'linear-gradient(135deg, #ffc300 0%, #ffa400 100%)',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 26,
    fontWeight: 900,
  },
  content: {
    padding: '18px 24px 16px',
  },
  bigStats: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    fontSize: 35,
    lineHeight: 1,
    fontWeight: 900,
    marginBottom: 18,
  },
  routeList: {
    display: 'grid',
    gap: 6,
    marginLeft: 8,
    marginBottom: 12,
  },
  routeItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 19,
    fontWeight: 900,
  },
  divider: {
    height: 1,
    background: '#f4b100',
    margin: '14px 0',
  },
  scores: {
    display: 'grid',
    gap: 8,
  },
  scoreRow: {
    display: 'grid',
    gridTemplateColumns: '92px 1fr',
    alignItems: 'center',
    fontSize: 19,
    fontWeight: 900,
  },
  dots: {
    display: 'flex',
    gap: 15,
  },
  scoreDot: {
    width: 18,
    height: 18,
    borderRadius: '50%',
    background: '#f4b100',
    border: '1px solid #f4b100',
    display: 'block',
  },
  scoreDotEmpty: {
    background: '#ffffff',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    fontSize: 36,
    lineHeight: 1,
    fontWeight: 900,
  },
  qr: {
    width: 78,
    height: 78,
    border: '1px solid #f4b100',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 1.7,
    fontWeight: 800,
    background: '#fffaf0',
  },
}
