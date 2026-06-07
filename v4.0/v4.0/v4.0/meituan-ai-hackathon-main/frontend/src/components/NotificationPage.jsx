import React, { useState, useEffect } from 'react'
import { Icon } from '../theme.jsx'

export default function NotificationPage({ onBack }) {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/notifications')
        const data = await res.json()
        if (data.state === 'ok') {
          setNotifications(data.notifications || [])
        }
      } catch (_e) {
        // ignore
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleMarkRead = async (id) => {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: 'POST' })
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      )
    } catch (_e) {}
  }

  return (
    <div style={styles.screen}>
      <header style={styles.header}>
        <button style={styles.headerBtn} onClick={onBack}>
          <Icon name="arrowLeft" size={24} color="#1a1918" strokeWidth={2.2} />
        </button>
        <div style={styles.headerTitle}>消息通知</div>
        <div style={{ width: 40 }} />
      </header>

      <main style={styles.content}>
        {loading ? (
          <div style={styles.empty}>加载中…</div>
        ) : notifications.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>📭</div>
            <div style={styles.emptyText}>暂无消息</div>
          </div>
        ) : (
          notifications.map((inv) => (
            <div
              key={inv.id}
              style={{
                ...styles.card,
                ...(inv.read ? styles.cardRead : {}),
              }}
            >
              <div style={styles.cardTop}>
                <span style={styles.cardBadge}>搭子邀约</span>
                {!inv.read && <span style={styles.unreadDot} />}
              </div>
              <div style={styles.cardText}>
                <strong>{inv.from_user}</strong> 对你的笔记《
                {inv.note_title}》发送了搭子邀约
              </div>
              {inv.message && (
                <div style={styles.cardMessage}>“{inv.message}”</div>
              )}
              <div style={styles.cardTime}>{inv.created_at?.slice(0, 10) || ''}</div>
              {!inv.read && (
                <button
                  style={styles.readBtn}
                  onClick={() => handleMarkRead(inv.id)}
                >
                  标记已读
                </button>
              )}
            </div>
          ))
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
    color: '#9a8a78',
  },
  emptyIcon: { fontSize: 48 },
  emptyText: { fontSize: 18, fontWeight: 800, color: '#1a1918' },
  card: {
    background: '#ffffff',
    borderRadius: 20,
    padding: '14px 16px',
    boxShadow: '0 6px 18px rgba(0,0,0,0.06)',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    borderLeft: '4px solid #fb8500',
  },
  cardRead: {
    borderLeft: '4px solid #e0e0e0',
    opacity: 0.85,
  },
  cardTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  cardBadge: {
    fontSize: 12,
    fontWeight: 800,
    color: '#fb8500',
    background: '#fff5e6',
    padding: '3px 10px',
    borderRadius: 999,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: '#ff4d4f',
  },
  cardText: {
    fontSize: 14,
    lineHeight: 1.6,
    color: '#1a1918',
  },
  cardMessage: {
    fontSize: 13,
    color: '#666',
    background: '#f5f5f5',
    padding: '8px 12px',
    borderRadius: 10,
  },
  cardTime: {
    fontSize: 12,
    color: '#9a8a78',
    fontWeight: 600,
  },
  readBtn: {
    alignSelf: 'flex-start',
    border: 'none',
    background: '#fb8500',
    color: '#fff',
    borderRadius: 10,
    padding: '6px 14px',
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
  },
}
