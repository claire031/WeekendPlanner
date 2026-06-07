import React, { useEffect, useState } from 'react'
import { Icon } from '../theme.jsx'
import { categoryPrompts } from '../mobileData.js'

const categories = [
  { label: '家庭出游', icon: '👨‍👩‍👧' },
  { label: '朋友聚会', icon: '👫' },
  { label: '情侣约会', icon: '💛' },
  { label: '亲子活动', icon: '🌱' },
  { label: '周末休闲', icon: '☕' },
]

const historyIcons = ['📋', '📅', '🍜', '🌳']
const statusMap = {
  done: { text: '已生成', bg: '#e8f9ef', color: '#1aad52' },
  pending: { text: '待完善', bg: '#fff4e6', color: '#f08c00' },
  running: { text: '生成中', bg: '#fff9db', color: '#e6a700' },
}

export default function HomePage({
  onVoiceStart,
  onSelectAction,
  onNavChange,
  onInputSubmit,
  prefillText = '',
  historyRecords = [],
  onSelectHistory,
  onClearHistory,
}) {
  const [inputValue, setInputValue] = useState('')

  useEffect(() => {
    if (typeof prefillText === 'string') {
      setInputValue(prefillText)
    }
  }, [prefillText])

  const selectedPrompt = inputValue.trim()

  const submitText = (text = selectedPrompt) => {
    const nextText = text.trim()
    if (!nextText) return
    onInputSubmit?.(nextText)
  }

  const handleCategory = (name) => {
    const prompt = categoryPrompts[name] || name
    setInputValue(prompt)
  }

  const visibleHistory = Array.isArray(historyRecords) ? historyRecords : []

  return (
    <div style={styles.screen}>
      {/* ===== 顶部黄橙渐变 Hero ===== */}
      <div style={styles.heroBackground}>

        {/* 顶部导航 */}
        <div style={styles.topBar}>
          <button style={styles.backBtn} onClick={() => onNavChange?.('notes')}>
            <Icon name="arrowLeft" size={20} color="#1a1a1a" strokeWidth={2.2} />
          </button>
          <span style={styles.pageTitle}></span>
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
        </div>

        {/* 大输入框 */}
        <div style={styles.inputCard}>
          <textarea
            style={styles.inputField}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={"例如：周末想找一家适合家庭聚餐的火锅店\n例如：下午想带孩子玩半天，不要太远"}
            rows={3}
          />
          <div style={styles.inputFooter}>
            <span style={styles.charCount}>{inputValue.length} / 200</span>
          </div>
          <button style={styles.generateBtn} onClick={() => submitText()}>
            <span style={{ marginRight: 6 }}>✦</span>
            智能规划
          </button>
        </div>
      </div>

      {/* ===== 快捷场景模板 ===== */}
      <div style={styles.content}>
        <div style={styles.categoryRow}>
          {categories.map((cat) => (
            <button
              key={cat.label}
              style={styles.categoryChip}
              onClick={() => handleCategory(cat.label)}
            >
              <span style={{ fontSize: 16 }}>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        {/* ===== 最近规划 ===== */}
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>最近规划</h2>
          <button style={styles.viewAllBtn} onClick={onClearHistory}>
            查看全部 <Icon name="chevronRight" size={14} color="#999" strokeWidth={2} />
          </button>
        </div>

        <div style={styles.historyCard}>
          {visibleHistory.length > 0 ? (
            visibleHistory.map((item, index) => {
              const status = statusMap[item.status] || statusMap.done
              return (
                <button
                  key={`${item.id || item.title}-${index}`}
                  style={{
                    ...styles.historyItem,
                    ...(index === visibleHistory.length - 1 ? { borderBottom: 'none' } : {}),
                  }}
                  onClick={() => onSelectHistory?.(item)}
                >
                  <div style={styles.historyIconWrap}>
                    <span style={{ fontSize: 22 }}>{historyIcons[index % historyIcons.length]}</span>
                  </div>
                  <div style={styles.historyTextWrap}>
                    <span style={styles.historyTitle}>{item.title}</span>
                    <span style={{ ...styles.historyStatus, background: status.bg, color: status.color }}>
                      {status.text}
                    </span>
                  </div>
                  <div style={styles.historyRight}>
                    <span style={styles.historyTime}>{item.time}</span>
                    <Icon name="chevronRight" size={14} color="#ccc" strokeWidth={2} />
                  </div>
                </button>
              )
            })
          ) : (
            <div style={styles.emptyHistory}>
              <Icon name="clock" size={24} color="#ddd" strokeWidth={2} />
              <span>暂无规划记录</span>
            </div>
          )}
        </div>
      </div>

      {/* ===== 底部导航 ===== */}
      <nav style={styles.bottomNav}>
        <button style={styles.navItem} onClick={() => onNavChange?.('notes')}>
          <Icon name="home" size={22} color="#999" strokeWidth={1.8} />
          <span>首页</span>
        </button>
        <button style={styles.navCenter} onClick={() => {}}>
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

const styles = {
  screen: {
    minHeight: '100vh',
    width: '100%',
    background: '#f8f6f3',
    color: '#151515',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    position: 'relative',
    overflowX: 'hidden',
    paddingBottom: 100,
    boxSizing: 'border-box',
  },

  /* Hero */
  heroBackground: {
    background: 'linear-gradient(180deg, #ffb800 0%, #ffc940 50%, #fff3d6 100%)',
    padding: '10px 16px 20px',
    position: 'relative',
    overflow: 'hidden',
    boxSizing: 'border-box',
  },
  topBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    position: 'relative',
    zIndex: 2,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255,255,255,0.85)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  },
  pageTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: '#1a1a1a',
  },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: '50%',
    border: '2px solid #fff',
    background: '#ffe5b8',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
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
    margin: '0 0 16px 0',
    fontSize: 24,
    lineHeight: 1.3,
    fontWeight: 900,
    color: '#1a1a1a',
  },
  heroHighlight: {
    color: '#ff5500',
    position: 'relative',
  },

  /* 输入框 */
  inputCard: {
    background: '#ffffff',
    borderRadius: 18,
    padding: 16,
    boxShadow: '0 8px 24px rgba(0,0,0,0.07)',
    position: 'relative',
    zIndex: 2,
  },
  inputField: {
    width: '100%',
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontSize: 15,
    color: '#333',
    resize: 'none',
    lineHeight: 1.6,
    padding: 0,
    boxSizing: 'border-box',
  },
  inputFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: 8,
    marginBottom: 12,
  },
  charCount: {
    fontSize: 12,
    color: '#ccc',
  },
  generateBtn: {
    width: '100%',
    border: 'none',
    borderRadius: 28,
    background: 'linear-gradient(135deg, #ff9500 0%, #ff6b00 100%)',
    color: '#ffffff',
    fontSize: 17,
    fontWeight: 700,
    padding: '14px 0',
    cursor: 'pointer',
    boxShadow: '0 6px 20px rgba(255,100,0,0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* 内容区 */
  content: {
    padding: '16px 16px 0',
  },
  categoryRow: {
    display: 'flex',
    gap: 8,
    overflowX: 'auto',
    paddingBottom: 16,
    scrollbarWidth: 'none',
  },
  categoryChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    border: 'none',
    borderRadius: 20,
    background: '#ffffff',
    padding: '9px 14px',
    fontSize: 13,
    fontWeight: 600,
    color: '#333',
    cursor: 'pointer',
    boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },

  /* 最近规划 */
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    margin: 0,
    fontSize: 17,
    fontWeight: 800,
    color: '#1a1a1a',
  },
  viewAllBtn: {
    border: 'none',
    background: 'transparent',
    fontSize: 13,
    color: '#999',
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    cursor: 'pointer',
    padding: 0,
  },
  historyCard: {
    background: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
  },
  historyItem: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '14px 16px',
    border: 'none',
    borderBottom: '1px solid #f5f5f5',
    background: 'transparent',
    textAlign: 'left',
    cursor: 'pointer',
  },
  historyIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    background: '#fff6e9',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  historyTextWrap: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  historyTitle: {
    fontSize: 14,
    fontWeight: 700,
    color: '#1a1a1a',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  historyStatus: {
    fontSize: 11,
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: 4,
    width: 'fit-content',
  },
  historyRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  historyTime: {
    fontSize: 12,
    color: '#bbb',
  },
  emptyHistory: {
    padding: '32px 0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    color: '#ccc',
    fontSize: 14,
  },

  /* 底部导航 */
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
