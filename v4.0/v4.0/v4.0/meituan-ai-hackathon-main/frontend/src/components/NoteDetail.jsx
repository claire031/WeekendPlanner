import React, { useState } from 'react'
import { Icon } from '../theme.jsx'
import ImagePreview from './ImagePreview'

export default function NoteDetail({ note, onBack, onSmartPlan, onSendInvite }) {
  if (!note) return null

  const [previewIndex, setPreviewIndex] = useState(null)
  const galleryImages = (note.galleryImages || []).filter(Boolean)
  const timeline = note.timeline || []
  const isBuddy = note.tags?.includes('找搭子') || note.badge === '找搭子'
  const isTrip = !isBuddy // 行程笔记 = 可复刻

  return (
    <div style={styles.screen}>
      {/* Header */}
      <header style={styles.header}>
        <button style={styles.headerBtn} onClick={onBack}>
          <Icon name="arrowLeft" size={20} color="#1a1a1a" strokeWidth={2.2} />
        </button>
        <span style={styles.headerTitle}>笔记详情</span>
        <button style={styles.headerBtn}>
          <Icon name="share" size={18} color="#ff8800" strokeWidth={2} />
        </button>
      </header>

      <main style={styles.content}>
        {/* Hero 卡片 */}
        <section style={styles.heroCard}>
          <div style={styles.heroDecor}>✦</div>
          {/* 右上角区域信息（复刻模式） */}
          {isTrip && <span style={styles.heroArea}>{note.area || '朝阳区'} · 3分钟前</span>}

          <span style={styles.heroBadge}>{isBuddy ? '找搭子' : '可复刻'}</span>
          <h1 style={styles.heroTitle}>{note.title}</h1>

          {/* 信息标签 */}
          <div style={styles.infoRow}>
            <span style={styles.infoChip}>🕐 {timeline[0]?.start_time || '09:00'}–{timeline[timeline.length - 1]?.end_time || '17:00'}</span>
            <span style={styles.infoChip}>📍 {timeline.length || 3} 个地点</span>
            <span style={styles.infoChip}>{isBuddy ? '🤝 找搭子' : '👨‍👩‍👧 亲子路线'}</span>
          </div>

          {/* 作者行 */}
          <div style={styles.authorRow}>
            <div style={styles.authorLeft}>
              <span style={styles.authorAvatar}>{note.avatar || '👩🏻'}</span>
              <div>
                <div style={styles.authorName}>{note.author || '旅行达人小王'}</div>
                <div style={styles.authorMeta}>{isTrip ? '分享美好行程，带娃去探索世界～' : `${note.area || '北京'} · 3分钟前发布`}</div>
              </div>
            </div>
            <div style={styles.statsRow}>
              <div style={styles.statBlock}>
                <span style={styles.statNum}>☆ {note.collect || 128}</span>
                <span style={styles.statLabel}>收藏</span>
              </div>
              <div style={styles.statBlock}>
                <span style={styles.statNum}>♡ {note.likes || 86}</span>
                <span style={styles.statLabel}>点赞</span>
              </div>
              <div style={styles.statBlock}>
                <span style={styles.statNum}>💬 {note.comments || 23}</span>
                <span style={styles.statLabel}>评论</span>
              </div>
            </div>
          </div>
        </section>

        {/* 图片画廊 */}
        {galleryImages.length > 0 && (
          <div style={styles.galleryScroll}>
            {galleryImages.map((img, index) => (
              <button key={index} style={styles.galleryItem} onClick={() => setPreviewIndex(index)}>
                <img src={img} alt="" style={styles.galleryImg} />
                <span style={styles.galleryLabel}>{(note.galleryLabels || note.spots || [])[index] || `地点${index + 1}`}</span>
              </button>
            ))}
          </div>
        )}

        {previewIndex !== null && galleryImages.length > 0 && (
          <ImagePreview images={galleryImages} currentIndex={previewIndex} onClose={() => setPreviewIndex(null)} onChangeIndex={setPreviewIndex} />
        )}

        {/* AI 识别卡片 */}
        <div style={styles.aiCard}>
          <div style={styles.aiTop}>
            <div style={styles.aiLeft}>
              <span style={styles.aiIcon}>✦</span>
              <div>
                <div style={styles.aiTitle}>{isTrip ? 'AI 已识别复刻路线' : 'AI 已识别路线信息'}</div>
                <div style={styles.aiSub}>{timeline.length || 3} 个地点 · 1 条路线 · {isTrip ? '适合亲子' : '适合找搭子'}</div>
              </div>
            </div>
            <button style={styles.aiBtn} onClick={() => onSmartPlan?.(note)}>
              {isTrip ? '按我的需求调整 ✦' : '按这篇生成路线 ✦'}
            </button>
          </div>
          {isTrip && (
            <div style={styles.aiHint}>可保留部分地点，再替换其中1个地点</div>
          )}
          <div style={styles.aiTags}>
            {(note.tags || (isTrip ? ['亲子出行', '轻松一日', '公园', '室内游乐'] : ['周末出行', '文艺打卡', '美食火锅', '轻松社交'])).slice(0, 4).map((tag) => (
              <span key={tag} style={styles.aiTag}>{tag}</span>
            ))}
          </div>
        </div>

        {/* 路线安排 */}
        <div style={styles.routeSection}>
          <h3 style={styles.sectionTitle}>{isTrip ? '路线时间轴' : '路线安排'}</h3>
          <div style={styles.routeList}>
            {(timeline.length > 0 ? timeline : [
              { start_time: '09:00', end_time: '11:30', poi: { name: '奥林匹克森林公园' }, desc: '秋天树叶金黄，空气清新，慢走拍照超治愈，带娃在大自然里放电。' },
              { start_time: '12:00', end_time: '14:00', poi: { name: '西贝（西单店）' }, desc: '主打孩子爱吃的菜单，环境舒适，一家人聚餐轻松又美味。' },
              { start_time: '14:30', end_time: '17:00', poi: { name: '欢乐星球室内游乐园' }, desc: '室内玩乐不受天气影响，项目多又安全，孩子玩得尽兴，大人也省心。' },
            ]).map((node, index) => (
              <div key={index} style={styles.routeItem}>
                <div style={styles.routeDot} />
                {index < (timeline.length || 3) - 1 && <div style={styles.routeConnector} />}
                <div style={styles.routeTime}>{node.start_time}–{node.end_time || ''}</div>
                <div style={styles.routeContent}>
                  <div style={styles.routeName}>{node.poi?.name || `地点${index + 1}`}</div>
                  <div style={styles.routeDesc}>{node.desc || node.poi?.features?.[0] || '环境优美，值得一去'}</div>
                </div>
                {/* 复刻模式：保留/换个xx 按钮 */}
                {isTrip && (
                  <button style={index === 0 ? styles.keepBtn : styles.swapBtn}>
                    {index === 0 ? '保留' : index === 1 ? '换个餐厅' : '换个活动'}
                  </button>
                )}
                {!isTrip && <Icon name="chevronRight" size={14} color="#ddd" />}
              </div>
            ))}
          </div>
        </div>

        {/* 搭子要求（仅找搭子） */}
        {isBuddy && (
          <div style={styles.tagSection}>
            <h3 style={styles.sectionTitle}>搭子要求</h3>
            <div style={styles.tagGrid}>
              {['📅 周六/周日都可', '🌶️ 爱吃辣/能吃辣', '📷 喜欢拍照', '😊 话多一点更好', '🐦 不鸽人！'].map((req) => (
                <span key={req} style={styles.reqChip}>{req}</span>
              ))}
            </div>
          </div>
        )}

        {/* 适合人群（仅复刻） */}
        {isTrip && (
          <div style={styles.tagSection}>
            <h3 style={styles.sectionTitle}>适合人群</h3>
            <div style={styles.tagGrid}>
              {['👨‍👩‍👧 亲子家庭', '📅 周末半天到一天', '😊 轻松省心', '👶 适合带娃'].map((tag) => (
                <span key={tag} style={styles.reqChip}>{tag}</span>
              ))}
            </div>
          </div>
        )}

        {/* 完整笔记（节选） */}
        <div style={styles.excerptCard}>
          <h3 style={styles.sectionTitle}>完整笔记（节选）</h3>
          <div style={styles.excerptContent}>
            {(note.details || []).slice(0, 3).map((p, i) => (
              <p key={i} style={styles.excerptPara}>• {p}</p>
            ))}
            {!note.details?.length && (
              <>
                <p style={styles.excerptPara}>• 奥森散步看秋景，随手一拍都是大片～</p>
                <p style={styles.excerptPara}>• 西贝有适合孩子的餐食，服务贴心，吃得舒心！</p>
                <p style={styles.excerptPara}>• 下午去欢乐星球，室内游乐超方便，娃玩得不想走😂</p>
              </>
            )}
          </div>
          <button style={styles.readMore}>查看全文 &gt;</button>
        </div>
      </main>

      {/* 底部固定栏 */}
      <footer style={styles.footer}>
        <button style={styles.footerIcon}>
          <Icon name="star" size={18} color="#999" strokeWidth={2} />
          <span>收藏</span>
        </button>
        <button style={styles.footerIcon}>
          <Icon name="chat" size={18} color="#999" strokeWidth={2} />
          <span>评论</span>
        </button>
        <button style={styles.footerIcon}>
          <Icon name="share" size={18} color="#999" strokeWidth={2} />
          <span>分享</span>
        </button>

        {isBuddy ? (
          <>
            <button style={styles.footerBtn} onClick={() => onSmartPlan?.(note)}>
              ✦ 按这篇生成路线
            </button>
            <button style={styles.footerBtnPrimary} onClick={() => onSendInvite?.(note)}>
              📨 发送邀约
            </button>
          </>
        ) : (
          <>
            <button style={styles.footerBtn} onClick={() => onSmartPlan?.(note)}>
              按我的需求调整
            </button>
            <button style={styles.footerBtnPrimary} onClick={() => onSmartPlan?.(note)}>
              ✦ 一键复刻
            </button>
          </>
        )}
      </footer>
    </div>
  )
}

const styles = {
  screen: { minHeight: '100vh', width: '100%', background: '#fdf9f3', fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif', paddingBottom: 80, boxSizing: 'border-box' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', background: '#fff', borderBottom: '1px solid #f0f0f0', position: 'sticky', top: 0, zIndex: 10 },
  headerBtn: { width: 36, height: 36, border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 },
  headerTitle: { fontSize: 16, fontWeight: 700, color: '#1a1a1a' },

  content: { padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 },

  /* Hero */
  heroCard: { borderRadius: 18, padding: '16px 18px', background: 'linear-gradient(135deg, #ffb800 0%, #ff9500 100%)', color: '#fff', position: 'relative', overflow: 'hidden' },
  heroDecor: { position: 'absolute', top: 12, right: 16, fontSize: 24, opacity: 0.3 },
  heroArea: { position: 'absolute', top: 14, right: 16, fontSize: 11, opacity: 0.85, fontWeight: 500 },
  heroBadge: { display: 'inline-block', padding: '4px 10px', borderRadius: 6, background: '#ff5500', color: '#fff', fontSize: 11, fontWeight: 700, marginBottom: 8 },
  heroTitle: { margin: '0 0 10px', fontSize: 20, fontWeight: 900, lineHeight: 1.3 },
  infoRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  infoChip: { padding: '4px 10px', borderRadius: 16, background: 'rgba(255,255,255,0.2)', fontSize: 11, fontWeight: 600 },
  heroDesc: { margin: '0 0 14px', fontSize: 13, lineHeight: 1.5, opacity: 0.95 },
  authorRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  authorLeft: { display: 'flex', alignItems: 'center', gap: 8 },
  authorAvatar: { width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 },
  authorName: { fontSize: 13, fontWeight: 700 },
  authorMeta: { fontSize: 11, opacity: 0.8 },
  statsRow: { display: 'flex', gap: 12 },
  statBlock: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 },
  statNum: { fontSize: 12, fontWeight: 700 },
  statLabel: { fontSize: 9, opacity: 0.7 },

  /* 图片画廊 */
  galleryScroll: { display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none' },
  galleryItem: { position: 'relative', flexShrink: 0, width: 160, height: 120, borderRadius: 12, overflow: 'hidden', border: 'none', padding: 0, cursor: 'pointer' },
  galleryImg: { width: '100%', height: '100%', objectFit: 'cover' },
  galleryLabel: { position: 'absolute', bottom: 8, left: 10, color: '#fff', fontSize: 13, fontWeight: 700, textShadow: '0 1px 4px rgba(0,0,0,0.5)' },

  /* AI 卡片 */
  aiCard: { background: '#fff', borderRadius: 14, padding: '14px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  aiTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  aiLeft: { display: 'flex', alignItems: 'center', gap: 8 },
  aiIcon: { width: 32, height: 32, borderRadius: '50%', background: '#fff5e6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: '#ff8800' },
  aiTitle: { fontSize: 13, fontWeight: 800, color: '#1a1a1a' },
  aiSub: { fontSize: 11, color: '#999' },
  aiBtn: { border: 'none', borderRadius: 20, background: 'linear-gradient(135deg, #ff8800 0%, #ff6600 100%)', color: '#fff', fontSize: 11, fontWeight: 700, padding: '7px 12px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 },
  aiHint: { fontSize: 11, color: '#888', marginBottom: 8, paddingLeft: 40 },
  aiTags: { display: 'flex', gap: 6, flexWrap: 'wrap' },
  aiTag: { padding: '3px 10px', borderRadius: 4, border: '1px solid #ffe0a0', background: '#fff', color: '#ff8800', fontSize: 11, fontWeight: 600 },

  /* 路线 */
  routeSection: { background: '#fff', borderRadius: 14, padding: '14px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  sectionTitle: { margin: '0 0 10px', fontSize: 14, fontWeight: 800, color: '#1a1a1a' },
  routeList: { display: 'flex', flexDirection: 'column' },
  routeItem: { display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 0', borderBottom: '1px solid #f5f5f5', position: 'relative', paddingLeft: 14 },
  routeDot: { position: 'absolute', left: 0, top: 14, width: 8, height: 8, borderRadius: '50%', background: '#ff8800' },
  routeConnector: { position: 'absolute', left: 3, top: 22, width: 2, height: 'calc(100% - 14px)', background: '#ff8800' },
  routeTime: { fontSize: 12, fontWeight: 700, color: '#ff6b00', minWidth: 75 },
  routeContent: { flex: 1, minWidth: 0 },
  routeName: { fontSize: 14, fontWeight: 700, color: '#1a1a1a', marginBottom: 3 },
  routeDesc: { fontSize: 12, color: '#888', lineHeight: 1.5 },
  keepBtn: { border: '1.5px solid #4caf50', borderRadius: 14, background: '#f0fdf4', color: '#4caf50', fontSize: 11, fontWeight: 700, padding: '5px 10px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, alignSelf: 'center' },
  swapBtn: { border: '1.5px solid #ff8800', borderRadius: 14, background: '#fff8f0', color: '#ff8800', fontSize: 11, fontWeight: 700, padding: '5px 10px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, alignSelf: 'center' },

  /* 标签区（搭子要求 / 适合人群） */
  tagSection: { background: '#fff', borderRadius: 14, padding: '14px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  tagGrid: { display: 'flex', flexWrap: 'wrap', gap: 6 },
  reqChip: { padding: '6px 12px', borderRadius: 18, border: '1px solid #f0e8dc', background: '#fffaf5', fontSize: 12, fontWeight: 600, color: '#555' },

  /* 笔记节选 */
  excerptCard: { background: '#fff', borderRadius: 14, padding: '14px 16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  excerptContent: {},
  excerptPara: { margin: '0 0 6px', fontSize: 13, lineHeight: 1.6, color: '#555' },
  readMore: { border: 'none', background: 'transparent', color: '#ff8800', fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: '8px 0 0', float: 'right' },

  /* 底部 */
  footer: { position: 'fixed', bottom: 0, left: 0, right: 0, maxWidth: 560, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 6, padding: '10px 12px', background: '#fff', boxShadow: '0 -2px 12px rgba(0,0,0,0.04)', zIndex: 50 },
  footerIcon: { border: 'none', background: 'transparent', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, color: '#999', fontSize: 10, cursor: 'pointer', padding: '0 6px' },
  footerBtn: { flex: 1, border: '1.5px solid #ff8800', borderRadius: 22, background: '#fff', color: '#ff8800', fontSize: 12, fontWeight: 700, padding: '10px 0', cursor: 'pointer', textAlign: 'center' },
  footerBtnPrimary: { flex: 1, border: 'none', borderRadius: 22, background: 'linear-gradient(135deg, #ff8800 0%, #ff5500 100%)', color: '#fff', fontSize: 12, fontWeight: 700, padding: '10px 0', cursor: 'pointer', textAlign: 'center', boxShadow: '0 2px 8px rgba(255,80,0,0.2)' },
}
