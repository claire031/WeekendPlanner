import React, { useMemo, useState, useEffect } from 'react'
import { Icon } from '../theme.jsx'
import { noteFeedItems, noteTabs } from '../noteData.js'

function normalizeBackendNote(note) {
  const excerpt = note.content
    ? note.content.slice(0, 80) + (note.content.length > 80 ? '…' : '')
    : ''
  return {
    ...note,
    excerpt,
    summary: note.content ? note.content.slice(0, 120) + (note.content.length > 120 ? '…' : '') : excerpt,
    details: note.content ? note.content.split('\n').filter(Boolean) : [],
    galleryImages: note.images || [],
    galleryLabels: (note.tags || []).slice(0, 4),
    coverGradient: note.cover_gradient || 'linear-gradient(135deg, #a8e6cf 0%, #88d8b0 100%)',
    coverTitle: note.cover_title || '我的笔记',
    readTime: '3分钟',
    distance: '',
    planningPrompt: note.title || '帮我规划一个类似的行程',
    likes: note.likes ?? 0,
    comments: note.comments ?? 0,
    collect: note.collect ?? 0,
    _source: 'dynamic',
  }
}

const quickTags = [
  { label: '找搭子', icon: '🤝' },
  { label: '周末遛遛', icon: '🌿' },
  { label: '亲子', icon: '👶' },
  { label: '约会', icon: '💛' },
  { label: 'City Walk', icon: '🚶' },
  { label: '美食探店', icon: '🍜' },
]

const contentTabs = ['推荐', '关注', '附近']

export default function NotesHome({ onOpenNote, onOpenPlanning, onNavChange }) {
  const [activeTab, setActiveTab] = useState('推荐')
  const [activeQuickTag, setActiveQuickTag] = useState('')
  const [query, setQuery] = useState('')
  const [dynamicNotes, setDynamicNotes] = useState([])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch('/api/notes')
        if (!res.ok) return
        const data = await res.json()
        if (cancelled) return
        if (Array.isArray(data.notes)) {
          setDynamicNotes(data.notes.map(normalizeBackendNote))
        }
      } catch (_e) {}
    }
    load()
    return () => { cancelled = true }
  }, [])

  const allNotes = useMemo(() => {
    const seen = new Set()
    const merged = []
    for (const note of [...dynamicNotes, ...noteFeedItems]) {
      if (!seen.has(note.id)) {
        seen.add(note.id)
        merged.push(note)
      }
    }
    return merged
  }, [dynamicNotes])

  const filteredNotes = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return allNotes.filter((note) => {
      const matchesTab = activeTab === '推荐'
        ? true
        : [note.area, note.badge, ...(note.tags || [])].some((item) => String(item || '').includes(activeTab))
      const matchesQuery = !keyword
        || [note.title, note.excerpt, note.summary, note.author, note.area, ...(note.tags || [])]
          .some((item) => String(item || '').toLowerCase().includes(keyword))
      const matchesQuickTag = !activeQuickTag
        || [note.title, note.badge, ...(note.tags || [])].some((item) => String(item || '').includes(activeQuickTag))
      return matchesTab && matchesQuery && matchesQuickTag
    })
  }, [activeTab, activeQuickTag, query, allNotes])

  const featureNote = filteredNotes[0]
  const gridNotes = filteredNotes.slice(1)

  return (
    <div style={styles.screen}>
      {/* ===== 顶部黄橙渐变 Hero 区域 ===== */}
      <div style={styles.heroBackground}>
        {/* 装饰性城市剪影 */}
        {/* 顶部导航 */}
        <div style={styles.topBar}>
          <button style={styles.locationPill} onClick={() => onOpenPlanning?.()}>
            <Icon name="mapPin" size={16} color="#fff" />
            <span style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>北京</span>
            <Icon name="arrowDown" size={12} color="rgba(255,255,255,0.7)" />
          </button>
          <button style={styles.msgButton} onClick={() => onNavChange?.('chat')} aria-label="消息">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
            </svg>
            <span style={styles.msgBadge}>30</span>
          </button>
        </div>

        {/* 主标题 */}
        <div style={styles.heroContent}>
          <h1 style={styles.heroTitle}>
            告诉我你的想法
            <br />
            AI 帮你生成<span style={styles.heroHighlight}>完美路线</span>
          </h1>

          {/* 输入框 */}
          <div style={styles.inputCard}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') onOpenPlanning?.(query || '周末想去山里徒步放松') }}
              placeholder="例如：周末想去山里徒步放松"
              style={styles.inputField}
            />
            <button
              style={styles.generateBtn}
              onClick={() => onOpenPlanning?.(query || '周末想去山里徒步放松')}
            >
              <span style={{ marginRight: 4 }}>✦</span>
              智能规划
            </button>
          </div>
        </div>
      </div>

      {/* ===== 内容 Tab ===== */}
      <div style={styles.tabSection}>
        {contentTabs.map((tab) => (
          <button
            key={tab}
            style={{
              ...styles.tabItem,
              ...(activeTab === tab ? styles.tabItemActive : {}),
            }}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
            {activeTab === tab && <div style={styles.tabIndicator} />}
          </button>
        ))}
      </div>

      {/* 快捷标签 */}
      <div style={styles.quickTagRow}>
        {quickTags.map((tag) => (
          <button
            key={tag.label}
            style={{
              ...styles.quickTag,
              ...(activeQuickTag === tag.label ? styles.quickTagActive : {}),
            }}
            onClick={() => setActiveQuickTag((prev) => prev === tag.label ? '' : tag.label)}
          >
            <span style={{ fontSize: 14 }}>{tag.icon}</span>
            <span>{tag.label}</span>
          </button>
        ))}
      </div>

      {/* ===== 主内容区 ===== */}
      <main style={styles.content}>
        {/* 热门推荐大卡片 */}
        {featureNote && (
          <section style={styles.featureCard} onClick={() => onOpenNote?.(featureNote)}>
            <div style={styles.featureBadge}>
              <span style={{ marginRight: 4 }}>🔥</span>本周热门
            </div>
            <div style={styles.featureBody}>
              <div style={styles.featureTextWrap}>
                <h2 style={styles.featureTitle}>{featureNote.title}</h2>
                <div style={styles.featureMeta}>
                  <span style={styles.featureMetaItem}>🕐 14:00-15:30</span>
                  <span style={styles.featureMetaItem}>📍 798 艺术区</span>
                  <span style={styles.featureMetaItem}>免费展</span>
                </div>
                <p style={styles.featureSummary}>{featureNote.summary}</p>
              </div>
              {(() => {
                const featImg = featureNote.galleryImages?.[0]
                return (
                  <div style={{
                    ...styles.featureImage,
                    background: featImg ? undefined : featureNote.coverGradient,
                    backgroundImage: featImg ? `url(${featImg})` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}>
                    <span style={styles.featureImageBadge}>{featureNote.badge || '笔记'}</span>
                  </div>
                )
              })()}
            </div>
            {/* 轮播指示器 */}
            <div style={styles.dotsRow}>
              <span style={{ ...styles.dot, ...styles.dotActive }} />
              <span style={styles.dot} />
              <span style={styles.dot} />
            </div>
          </section>
        )}

        {/* 双列瀑布流 */}
        <div style={styles.grid}>
          {gridNotes.map((note) => (
            <button
              key={note.id}
              style={styles.noteCard}
              onClick={() => onOpenNote?.(note)}
            >
              <div style={{
                ...styles.noteCover,
                background: note.galleryImages?.[0] ? undefined : note.coverGradient,
                backgroundImage: note.galleryImages?.[0] ? `url(${note.galleryImages[0]})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                position: 'relative',
              }}>
                {note.galleryImages?.[0] && <div style={styles.noteCoverOverlay} />}
                <span style={{ ...styles.noteBadge, position: 'relative' }}>{note.badge}</span>
              </div>

              <div style={styles.noteBody}>
                <div style={styles.noteTitle}>{note.title}</div>
                <div style={styles.noteExcerpt}>{note.excerpt}</div>

                <div style={styles.tagRow}>
                  {(note.tags || []).slice(0, 3).map((tag) => (
                    <span key={tag} style={styles.tagChip}>{tag}</span>
                  ))}
                </div>

                <div style={styles.metaRow}>
                  <div style={styles.authorWrap}>
                    <span style={styles.authorAvatar}>{note.avatar}</span>
                    <span style={styles.authorName}>{note.author}</span>
                    {note.area && <>
                      <span style={styles.metaDot}>·</span>
                      <span style={styles.metaText}>{note.area}</span>
                    </>}
                  </div>
                  <div style={styles.metricRow}>
                    <span style={styles.metricItem}>
                      <Icon name="heart" size={13} color="#ff7a1a" />
                      {formatCompactNumber(note.likes)}
                    </span>
                    <span style={styles.metricItem}>
                      <Icon name="chat" size={13} color="#999" />
                      {formatCompactNumber(note.comments)}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </main>

      {/* ===== 底部导航 ===== */}
      <nav style={styles.bottomNav}>
        <button style={styles.navItemActive} onClick={() => onNavChange?.('notes')}>
          <Icon name="home" size={22} color="#ff8800" fill="#ff8800" strokeWidth={1.8} />
          <span>首页</span>
        </button>
        <button style={styles.navCenter} onClick={() => onOpenPlanning?.()}>
          <span style={styles.navCenterOrb}>
            <Icon name="sparkles" size={22} color="#ffffff" fill="#ffffff" strokeWidth={1.7} />
          </span>
        </button>
        <button style={styles.navItem} onClick={() => onNavChange?.('user')}>
          <Icon name="user" size={22} color="#999" strokeWidth={1.8} />
          <span>我的</span>
        </button>
      </nav>
    </div>
  )
}

const formatCompactNumber = (value) => {
  const number = Number(value) || 0
  if (number >= 10000) return `${(number / 10000).toFixed(1)}w`
  return `${number}`
}

const styles = {
  screen: {
    minHeight: '100vh',
    width: '100%',
    background: '#f5f5f5',
    color: '#191716',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    paddingBottom: 100,
    boxSizing: 'border-box',
    position: 'relative',
    overflowX: 'hidden',
  },

  /* ===== Hero 区域 ===== */
  heroBackground: {
    background: 'linear-gradient(180deg, #ffb800 0%, #ffc940 40%, #fff3d6 100%)',
    padding: '8px 16px 14px',
    position: 'relative',
    overflow: 'hidden',
    boxSizing: 'border-box',
  },
  topBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    position: 'relative',
    zIndex: 2,
  },
  locationPill: {
    border: 'none',
    background: 'transparent',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: 0,
    cursor: 'pointer',
  },
  msgButton: {
    width: 38,
    height: 38,
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255,255,255,0.25)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    position: 'relative',
  },
  msgBadge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    background: '#ff2d2d',
    color: '#fff',
    fontSize: 10,
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 4px',
    border: '2px solid #ffb800',
  },
  heroContent: {
    position: 'relative',
    zIndex: 2,
  },
  heroTitle: {
    margin: '0 0 14px 0',
    fontSize: 24,
    lineHeight: 1.3,
    fontWeight: 900,
    color: '#1a1a1a',
  },
  heroHighlight: {
    color: '#ff5500',
    position: 'relative',
    display: 'inline-block',
  },
  inputCard: {
    background: '#ffffff',
    borderRadius: 16,
    padding: 16,
    boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    boxSizing: 'border-box',
    width: '100%',
    overflow: 'hidden',
  },
  inputField: {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontSize: 15,
    color: '#333',
    width: '100%',
    padding: 0,
    boxSizing: 'border-box',
  },
  generateBtn: {
    alignSelf: 'flex-end',
    border: 'none',
    borderRadius: 24,
    background: 'linear-gradient(135deg, #ff8800 0%, #ff6600 100%)',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 700,
    padding: '10px 22px',
    cursor: 'pointer',
    boxShadow: '0 4px 14px rgba(255,100,0,0.3)',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  quickTagRow: {
    display: 'flex',
    gap: 8,
    padding: '10px 16px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    background: '#fff',
  },
  quickTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    border: 'none',
    borderRadius: 20,
    background: '#ffffff',
    padding: '8px 14px',
    fontSize: 13,
    fontWeight: 600,
    color: '#333',
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  quickTagActive: {
    background: '#ff8800',
    color: '#fff',
    boxShadow: '0 2px 10px rgba(255,130,0,0.25)',
  },

  /* ===== Tab 区域 ===== */
  tabSection: {
    display: 'flex',
    gap: 24,
    padding: '14px 20px 0',
    background: '#fff',
  },
  tabItem: {
    border: 'none',
    background: 'transparent',
    padding: '8px 0',
    fontSize: 16,
    fontWeight: 500,
    color: '#999',
    cursor: 'pointer',
    position: 'relative',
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

  /* ===== 主内容 ===== */
  content: {
    padding: '12px 12px 0',
  },

  /* 热门大卡片 */
  featureCard: {
    borderRadius: 16,
    background: '#ffffff',
    padding: 12,
    boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
    marginBottom: 12,
    cursor: 'pointer',
  },
  featureBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '3px 10px',
    borderRadius: 999,
    background: '#fff0e0',
    color: '#e67700',
    fontSize: 11,
    fontWeight: 700,
    marginBottom: 8,
  },
  featureBody: {
    display: 'grid',
    gridTemplateColumns: '1fr 90px',
    gap: 10,
    overflow: 'hidden',
  },
  featureTextWrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
  },
  featureTitle: {
    margin: 0,
    fontSize: 15,
    fontWeight: 800,
    color: '#1a1a1a',
    lineHeight: 1.3,
  },
  featureMeta: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
  },
  featureMetaItem: {
    fontSize: 11,
    color: '#666',
    background: '#f5f5f5',
    padding: '2px 6px',
    borderRadius: 4,
  },
  featureSummary: {
    margin: 0,
    fontSize: 12,
    lineHeight: 1.5,
    color: '#666',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  featureActions: {
    display: 'flex',
    gap: 8,
    marginTop: 2,
  },
  featureActionOutline: {
    border: '1.5px solid #ff8800',
    background: 'transparent',
    borderRadius: 16,
    padding: '5px 12px',
    fontSize: 12,
    fontWeight: 700,
    color: '#ff8800',
    cursor: 'pointer',
  },
  featureActionPrimary: {
    border: 'none',
    borderRadius: 16,
    background: 'linear-gradient(135deg, #ff8800 0%, #ff6600 100%)',
    padding: '5px 12px',
    fontSize: 12,
    fontWeight: 700,
    color: '#ffffff',
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(255,100,0,0.25)',
  },
  featureImage: {
    width: 90,
    height: 90,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    padding: 6,
  },
  featureImageBadge: {
    padding: '3px 8px',
    borderRadius: 6,
    background: 'rgba(0,0,0,0.5)',
    color: '#fff',
    fontSize: 11,
    fontWeight: 600,
  },
  dotsRow: {
    display: 'flex',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    background: '#ddd',
  },
  dotActive: {
    background: '#ff8800',
    width: 16,
    borderRadius: 3,
  },

  /* 双列瀑布流 */
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 10,
    overflow: 'hidden',
  },
  noteCard: {
    border: 'none',
    background: '#ffffff',
    borderRadius: 14,
    overflow: 'hidden',
    padding: 0,
    textAlign: 'left',
    cursor: 'pointer',
    boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  },
  noteCover: {
    width: '100%',
    aspectRatio: '4/3',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
    padding: 10,
    color: '#ffffff',
  },
  noteCoverOverlay: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(180deg, rgba(0,0,0,0.15) 0%, transparent 50%)',
    pointerEvents: 'none',
  },
  noteBadge: {
    width: 'fit-content',
    padding: '4px 10px',
    borderRadius: 6,
    background: 'rgba(0,0,0,0.45)',
    fontSize: 11,
    fontWeight: 700,
    backdropFilter: 'blur(4px)',
  },
  noteBody: {
    padding: '10px 12px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  noteTitle: {
    color: '#1a1a1a',
    fontSize: 14,
    lineHeight: 1.4,
    fontWeight: 700,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  noteExcerpt: {
    color: '#888',
    fontSize: 12,
    lineHeight: 1.5,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  tagRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4,
  },
  tagChip: {
    padding: '2px 8px',
    borderRadius: 4,
    background: 'transparent',
    color: '#ff8800',
    fontSize: 11,
    fontWeight: 600,
  },
  metaRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  authorWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    color: '#999',
    fontSize: 11,
    fontWeight: 500,
  },
  authorAvatar: {
    width: 16,
    height: 16,
    borderRadius: '50%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#ffe7c0',
    fontSize: 9,
  },
  authorName: {
    color: '#666',
  },
  metaDot: {
    color: '#ddd',
  },
  metaText: {
    color: '#999',
  },
  metricRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  metricItem: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    color: '#999',
    fontSize: 11,
    fontWeight: 500,
  },

  /* ===== 底部导航 ===== */
  bottomNav: {
    position: 'fixed',
    left: '50%',
    bottom: 0,
    transform: 'translateX(-50%)',
    width: '100%',
    maxWidth: 560,
    height: 72,
    background: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    boxShadow: '0 -2px 16px rgba(0,0,0,0.06)',
    zIndex: 50,
  },
  navItem: {
    border: 'none',
    background: 'transparent',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
    color: '#999',
    fontSize: 11,
    fontWeight: 500,
    cursor: 'pointer',
    padding: 0,
  },
  navItemActive: {
    border: 'none',
    background: 'transparent',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
    color: '#ff8800',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer',
    padding: 0,
  },
  navCenter: {
    border: 'none',
    background: 'transparent',
    padding: 0,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCenterOrb: {
    width: 48,
    height: 48,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ff8800 0%, #ff5500 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 16px rgba(255,100,0,0.35)',
  },
}
