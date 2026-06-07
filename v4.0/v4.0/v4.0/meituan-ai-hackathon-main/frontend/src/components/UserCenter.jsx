import React, { useState, useRef, useEffect } from 'react'
import { Icon } from '../theme.jsx'

const menuItems = [
  { icon: 'briefcase', title: '我的行程', sub: '已保存 / 执行中 / 已完成', action: 'myTrips' },
  { icon: 'edit', title: '我的笔记', sub: '笔记 / 找搭子 / 路线分享', action: 'myNotes' },
  { icon: 'star', title: '收藏地点', sub: '12 个地点' },
  { icon: 'sparkles', title: '智能偏好', sub: '川菜 | 人均100-200 | 亲子', tag: 'AI' },
]

const serviceItems = [
  { icon: 'ticketPercent', title: '优惠券', extra: '3 张可用' },
  { icon: 'bell', title: '消息通知', dot: true, action: 'notifications' },
  { icon: 'helpCircle', title: '帮助与反馈' },
  { icon: 'settings', title: '设置' },
]

const LOCAL_AVATAR_KEY = 'meituan-user-avatar'
const DEFAULT_AVATAR = '👩🏻'

export default function UserCenter({ onNavigate, tripCount = 0 }) {
  const [avatar, setAvatar] = useState(DEFAULT_AVATAR)
  const fileInputRef = useRef(null)

  useEffect(() => {
    const loadAvatar = async () => {
      try {
        const res = await fetch('/api/user/profile')
        if (res.ok) {
          const data = await res.json()
          const backendAvatar = data.profile?.avatar
          if (backendAvatar) {
            setAvatar(backendAvatar)
            localStorage.setItem(LOCAL_AVATAR_KEY, backendAvatar)
            return
          }
        }
      } catch {}
      const localAvatar = localStorage.getItem(LOCAL_AVATAR_KEY)
      if (localAvatar) setAvatar(localAvatar)
    }
    loadAvatar()
  }, [])

  const handleAvatarClick = () => fileInputRef.current?.click()

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = async (event) => {
      const dataUrl = event.target.result
      setAvatar(dataUrl)
      localStorage.setItem(LOCAL_AVATAR_KEY, dataUrl)
      try {
        await fetch('/api/user/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ avatar: dataUrl }),
        })
      } catch {}
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const isEmoji = !avatar.startsWith('data:')

  return (
    <div style={styles.screen}>
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />

      {/* ===== Hero 区域 ===== */}
      <div style={styles.hero}>
        {/* 顶部右上角按钮 */}
        <div style={styles.heroTop}>
          <div />
          <div style={styles.heroActions}>
            <button style={styles.heroBtn} onClick={() => onNavigate?.('notifications')}>
              <Icon name="settings" size={18} color="#1a1a1a" strokeWidth={2} />
            </button>
            <button style={styles.heroBtn} onClick={() => onNavigate?.('notifications')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
              </svg>
              <span style={styles.heroBtnBadge}>2</span>
            </button>
          </div>
        </div>

        {/* 用户信息 */}
        <div style={styles.profileRow}>
          <div style={styles.avatar} onClick={handleAvatarClick} role="button" tabIndex={0}>
            {isEmoji ? (
              <span style={styles.avatarEmoji}>{avatar}</span>
            ) : (
              <img src={avatar} alt="头像" style={styles.avatarImg} />
            )}
            <div style={styles.editBadge}>
              <Icon name="edit" size={12} color="#ff8800" strokeWidth={2} />
            </div>
          </div>
          <div style={styles.profileInfo}>
            <div style={styles.nameRow}>
              <h1 style={styles.userName}>旅行达人小王</h1>
              <Icon name="chevronRight" size={16} color="#999" />
            </div>
            <div style={styles.levelRow}>
              <span style={styles.levelBadge}>Lv.5</span>
              <span style={styles.levelText}>资深玩家</span>
            </div>
            <div style={styles.editProfile}>编辑资料 &gt;</div>
          </div>
        </div>
      </div>

      {/* ===== 我的数据 ===== */}
      <div style={styles.dataCard}>
        <h3 style={styles.dataTitle}>我的数据</h3>
        <div style={styles.dataGrid}>
          <div style={styles.dataItem}>
            <Icon name="map" size={20} color="#ff8800" strokeWidth={2} />
            <strong style={styles.dataNumber}>12<span style={styles.dataUnit}>次</span></strong>
            <span style={styles.dataLabel}>本月出行</span>
          </div>
          <div style={styles.dataItem}>
            <Icon name="sparkles" size={20} color="#ff8800" strokeWidth={2} />
            <strong style={styles.dataNumber}>{tripCount || 30}<span style={styles.dataUnit}>条</span></strong>
            <span style={styles.dataLabel}>已生成行程</span>
          </div>
          <div style={styles.dataItem}>
            <Icon name="edit" size={20} color="#ff8800" strokeWidth={2} />
            <strong style={styles.dataNumber}>18<span style={styles.dataUnit}>篇</span></strong>
            <span style={styles.dataLabel}>发布笔记</span>
          </div>
          <div style={styles.dataItem}>
            <Icon name="heart" size={20} color="#ff8800" strokeWidth={2} />
            <strong style={styles.dataNumber}>12<span style={styles.dataUnit}>个</span></strong>
            <span style={styles.dataLabel}>收藏地点</span>
          </div>
        </div>
      </div>

      {/* ===== 我的功能 ===== */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>我的功能</h3>
        <div style={styles.funcGrid}>
          {menuItems.map((item) => (
            <button
              key={item.title}
              style={styles.funcCard}
              onClick={() => item.action && onNavigate?.(item.action)}
            >
              <div style={styles.funcTop}>
                <span style={styles.funcIcon}>
                  <Icon name={item.icon} size={20} color="#ff8800" strokeWidth={2} />
                </span>
                <span style={styles.funcTitle}>{item.title}</span>
                {item.tag && <span style={styles.funcTag}>{item.tag}</span>}
                <Icon name="chevronRight" size={14} color="#ccc" />
              </div>
              <div style={styles.funcSub}>{item.title === '我的行程' && tripCount > 0 ? `${tripCount} 条行程` : item.sub}</div>
            </button>
          ))}
        </div>

        {/* 智能偏好设置 */}
        <div style={styles.prefCard}>
          <span style={styles.prefIcon}>🤖</span>
          <div style={styles.prefText}>
            <div style={styles.prefTitle}>智能偏好设置</div>
            <div style={styles.prefSub}>让 AI 更懂你，推荐更精准的路线</div>
          </div>
          <button style={styles.prefBtn}>编辑偏好</button>
        </div>
      </div>

      {/* ===== 服务与设置 ===== */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>服务与设置</h3>
        <div style={styles.serviceCard}>
          {serviceItems.map((item, index) => (
            <button
              key={item.title}
              style={{ ...styles.serviceItem, ...(index === serviceItems.length - 1 ? { borderBottom: 'none' } : {}) }}
              onClick={() => item.action && onNavigate?.(item.action)}
            >
              <span style={styles.serviceIcon}>
                <Icon name={item.icon} size={18} color="#ff8800" strokeWidth={2} />
              </span>
              <span style={styles.serviceTitle}>{item.title}</span>
              <span style={styles.serviceRight}>
                {item.extra && <span style={styles.serviceExtra}>{item.extra}</span>}
                {item.dot && <span style={styles.redDot} />}
                <Icon name="chevronRight" size={14} color="#ccc" />
              </span>
            </button>
          ))}
        </div>
      </div>

      <div style={styles.version}>V1.2.0</div>

      {/* 底部导航 */}
      <nav style={styles.bottomNav}>
        <button style={styles.navItem} onClick={() => onNavigate?.('notes')}>
          <Icon name="home" size={22} color="#999" strokeWidth={1.8} />
          <span>首页</span>
        </button>
        <button style={styles.navCenter} onClick={() => onNavigate?.('home')}>
          <span style={styles.navCenterOrb}>
            <Icon name="sparkles" size={22} color="#ffffff" fill="#ffffff" strokeWidth={1.7} />
          </span>
        </button>
        <button style={styles.navItemActive}>
          <Icon name="user" size={22} color="#ff8800" fill="#ff8800" strokeWidth={1.8} />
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
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    paddingBottom: 20,
    boxSizing: 'border-box',
  },

  /* Hero */
  hero: {
    background: 'linear-gradient(180deg, #ffb800 0%, #ffc940 60%, #fff3d6 100%)',
    padding: '12px 16px 24px',
    position: 'relative',
    overflow: 'hidden',
  },
  heroTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, position: 'relative', zIndex: 2 },
  heroActions: { display: 'flex', gap: 8 },
  heroBtn: { width: 36, height: 36, borderRadius: '50%', border: 'none', background: 'rgba(255,255,255,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative', padding: 0 },
  heroBtnBadge: { position: 'absolute', top: -2, right: -2, minWidth: 16, height: 16, borderRadius: 8, background: '#ff2d2d', color: '#fff', fontSize: 9, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 3px' },

  profileRow: { display: 'flex', alignItems: 'center', gap: 16, position: 'relative', zIndex: 2 },
  avatar: { width: 80, height: 80, borderRadius: '50%', border: '3px solid #fff', background: 'linear-gradient(135deg, #bce6ff 0%, #fff6cc 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', overflow: 'hidden', cursor: 'pointer', position: 'relative', flexShrink: 0 },
  avatarEmoji: { fontSize: 44, lineHeight: 1 },
  avatarImg: { width: '100%', height: '100%', objectFit: 'cover' },
  editBadge: { position: 'absolute', bottom: 2, right: 2, width: 22, height: 22, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.15)' },
  profileInfo: { flex: 1 },
  nameRow: { display: 'flex', alignItems: 'center', gap: 4 },
  userName: { margin: 0, fontSize: 20, fontWeight: 900, color: '#1a1a1a' },
  levelRow: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 },
  levelBadge: { padding: '2px 8px', borderRadius: 4, background: '#ff8800', color: '#fff', fontSize: 11, fontWeight: 700 },
  levelText: { fontSize: 12, color: '#666' },
  editProfile: { marginTop: 4, fontSize: 12, color: '#999' },

  /* 数据卡片 */
  dataCard: { margin: '0 16px', marginTop: -12, background: '#fff', borderRadius: 14, padding: '14px 16px', boxShadow: '0 2px 10px rgba(0,0,0,0.04)', position: 'relative', zIndex: 3 },
  dataTitle: { margin: '0 0 12px', fontSize: 14, fontWeight: 800, color: '#1a1a1a' },
  dataGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 0 },
  dataItem: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 },
  dataNumber: { fontSize: 20, fontWeight: 900, color: '#1a1a1a' },
  dataUnit: { fontSize: 11, fontWeight: 500, color: '#999' },
  dataLabel: { fontSize: 10, color: '#999' },

  /* 分区 */
  section: { padding: '14px 16px 0' },
  sectionTitle: { margin: '0 0 10px', fontSize: 14, fontWeight: 800, color: '#1a1a1a' },

  /* 功能卡片 */
  funcGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 },
  funcCard: { border: 'none', borderRadius: 12, background: '#fff', padding: '12px 14px', textAlign: 'left', cursor: 'pointer', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' },
  funcTop: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 },
  funcIcon: { width: 28, height: 28, borderRadius: 8, background: '#fff5e6', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  funcTitle: { flex: 1, fontSize: 13, fontWeight: 700, color: '#1a1a1a' },
  funcTag: { padding: '1px 5px', borderRadius: 3, background: '#e8f5e9', color: '#4caf50', fontSize: 9, fontWeight: 700 },
  funcSub: { fontSize: 11, color: '#999', marginLeft: 34 },

  /* 偏好 */
  prefCard: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, padding: '12px 14px', borderRadius: 12, background: '#f0fdf4', border: '1px solid #dcfce7' },
  prefIcon: { fontSize: 24 },
  prefText: { flex: 1 },
  prefTitle: { fontSize: 13, fontWeight: 700, color: '#1a1a1a' },
  prefSub: { fontSize: 11, color: '#888', marginTop: 1 },
  prefBtn: { border: '1.5px solid #ff8800', borderRadius: 16, background: '#fff', color: '#ff8800', fontSize: 12, fontWeight: 700, padding: '5px 12px', cursor: 'pointer' },

  /* 服务列表 */
  serviceCard: { background: '#fff', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' },
  serviceItem: { display: 'flex', alignItems: 'center', gap: 10, padding: '13px 14px', borderBottom: '1px solid #f5f5f5', border: 'none', background: 'transparent', width: '100%', textAlign: 'left', cursor: 'pointer', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: '#f5f5f5' },
  serviceIcon: { width: 28, height: 28, borderRadius: 8, background: '#fff5e6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  serviceTitle: { flex: 1, fontSize: 14, fontWeight: 600, color: '#1a1a1a' },
  serviceRight: { display: 'flex', alignItems: 'center', gap: 4 },
  serviceExtra: { fontSize: 12, color: '#ff8800', fontWeight: 600 },
  redDot: { width: 8, height: 8, borderRadius: '50%', background: '#ff3b30' },

  version: { textAlign: 'center', color: '#ccc', fontSize: 12, marginTop: 20, marginBottom: 80 },

  /* 底部导航 */
  bottomNav: { position: 'fixed', left: '50%', bottom: 0, transform: 'translateX(-50%)', width: '100%', maxWidth: 560, height: 72, background: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'space-around', boxShadow: '0 -2px 16px rgba(0,0,0,0.06)', zIndex: 50 },
  navItem: { border: 'none', background: 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, color: '#999', fontSize: 11, fontWeight: 500, cursor: 'pointer', padding: 0 },
  navItemActive: { border: 'none', background: 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, color: '#ff8800', fontSize: 11, fontWeight: 700, cursor: 'pointer', padding: 0 },
  navCenter: { border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  navCenterOrb: { width: 48, height: 48, borderRadius: '50%', background: 'linear-gradient(135deg, #ff8800 0%, #ff5500 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 16px rgba(255,100,0,0.35)' },
}
