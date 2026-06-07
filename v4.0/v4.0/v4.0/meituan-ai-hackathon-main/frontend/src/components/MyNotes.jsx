import React, { useEffect, useState } from 'react'
import { Icon } from '../theme.jsx'

const API_BASE = ''
const CURRENT_USER = '旅行达人小王'

export default function MyNotes({ onBack, onEditNote }) {
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState(null)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/notes`)
        if (res.ok) {
          const data = await res.json()
          const all = Array.isArray(data.notes) ? data.notes : []
          // 筛选当前用户的笔记
          const mine = all.filter((n) => n.author === CURRENT_USER || n.author === '我')
          setNotes(mine)
        }
      } catch (_e) {
        // ignore
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleDelete = async (noteId) => {
    if (!window.confirm('确定删除这条笔记吗？')) return
    setDeletingId(noteId)
    try {
      const res = await fetch(`${API_BASE}/api/notes/${noteId}`, { method: 'DELETE' })
      if (res.ok) {
        setNotes((prev) => prev.filter((n) => n.id !== noteId))
      } else {
        alert('删除失败')
      }
    } catch (_e) {
      alert('删除失败')
    } finally {
      setDeletingId(null)
    }
  }

  const handleEdit = (note) => {
    const draft = {
      id: note.id,
      title: note.title || '',
      content: note.content || '',
      images: note.images || [],
      tags: note.tags || [],
      spots: note.spots || [],
      area: note.area || '北京',
      badge: note.badge || '笔记',
      coverGradient: note.cover_gradient || 'linear-gradient(135deg, #a8e6cf 0%, #88d8b0 100%)',
      coverTitle: note.cover_title || '我的笔记',
      author: note.author || CURRENT_USER,
      avatar: note.avatar || '👩🏻',
    }
    onEditNote?.(draft)
  }

  const formatTime = (iso) => {
    if (!iso) return ''
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  return (
    <div style={styles.screen}>
      <header style={styles.header}>
        <button style={styles.backBtn} onClick={onBack} aria-label="返回">
          <Icon name="arrowLeft" size={24} color="#1a1918" strokeWidth={2.2} />
        </button>
        <div style={styles.headerTitle}>我的笔记</div>
        <div style={{ width: 40 }} />
      </header>

      <main style={styles.content}>
        {loading ? (
          <div style={styles.empty}>加载中...</div>
        ) : notes.length === 0 ? (
          <div style={styles.empty}>
            <Icon name="image" size={48} color="#d0d0d0" />
            <p style={styles.emptyText}>还没有发布笔记</p>
            <p style={styles.emptySub}>去社区分享你的第一篇笔记吧</p>
          </div>
        ) : (
          <div style={styles.list}>
            {notes.map((note) => {
              const coverImg = note.images?.[0]
              const excerpt = note.content
                ? note.content.slice(0, 60) + (note.content.length > 60 ? '…' : '')
                : ''
              return (
                <div key={note.id} style={styles.card}>
                  <div
                    style={{
                      ...styles.cover,
                      background: coverImg
                        ? `url(${coverImg}) center/cover no-repeat`
                        : note.cover_gradient || 'linear-gradient(135deg, #a8e6cf 0%, #88d8b0 100%)',
                    }}
                  />
                  <div style={styles.info}>
                    <div style={styles.cardTitle}>{note.title}</div>
                    <div style={styles.cardExcerpt}>{excerpt}</div>
                    <div style={styles.cardMeta}>
                      <span style={styles.cardDate}>{formatTime(note.created_at)}</span>
                      <div style={styles.cardTags}>
                        {(note.tags || []).slice(0, 2).map((t) => (
                          <span key={t} style={styles.miniTag}>{t}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div style={styles.actions}>
                    <button style={styles.actionBtn} onClick={() => handleEdit(note)}>
                      <Icon name="edit" size={16} color="#666" />
                      <span style={styles.actionLabel}>编辑</span>
                    </button>
                    <button
                      style={{ ...styles.actionBtn, opacity: deletingId === note.id ? 0.5 : 1 }}
                      onClick={() => handleDelete(note.id)}
                      disabled={deletingId === note.id}
                    >
                      <Icon name="trash" size={16} color="#ef4444" />
                      <span style={{ ...styles.actionLabel, color: '#ef4444' }}>删除</span>
                    </button>
                  </div>
                </div>
              )
            })}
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
    
    background: '#f7f7f7',
    color: '#1a1918',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    height: 56,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 16px',
    background: '#ffffff',
    borderBottom: '1px solid #f0f0f0',
    position: 'sticky',
    top: 0,
    zIndex: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    border: 'none',
    background: 'transparent',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: 600,
    color: '#1a1918',
  },
  content: {
    flex: 1,
    padding: '12px 16px 24px',
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 120,
    gap: 12,
    color: '#999',
  },
  emptyText: {
    margin: 0,
    fontSize: 15,
    fontWeight: 600,
    color: '#666',
  },
  emptySub: {
    margin: 0,
    fontSize: 13,
    color: '#999',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  card: {
    display: 'grid',
    gridTemplateColumns: '88px 1fr auto',
    gap: 12,
    alignItems: 'center',
    background: '#ffffff',
    borderRadius: 16,
    padding: 12,
    boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
  },
  cover: {
    width: 88,
    height: 88,
    borderRadius: 12,
    flexShrink: 0,
    background: '#f0f0f0',
  },
  info: {
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: 700,
    color: '#1a1918',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  cardExcerpt: {
    fontSize: 12,
    color: '#666',
    lineHeight: 1.5,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  cardMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  cardDate: {
    fontSize: 11,
    color: '#999',
  },
  cardTags: {
    display: 'flex',
    gap: 6,
  },
  miniTag: {
    padding: '2px 8px',
    borderRadius: 999,
    background: '#fff5e6',
    color: '#d87800',
    fontSize: 10,
    fontWeight: 700,
  },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    alignItems: 'center',
  },
  actionBtn: {
    border: 'none',
    background: 'transparent',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    cursor: 'pointer',
    padding: 4,
  },
  actionLabel: {
    fontSize: 11,
    color: '#666',
    fontWeight: 600,
  },
}
