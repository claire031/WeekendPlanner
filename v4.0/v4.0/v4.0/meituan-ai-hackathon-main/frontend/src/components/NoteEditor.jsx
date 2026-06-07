import React, { useState, useRef, useCallback } from 'react'
import { Icon, theme } from '../theme.jsx'
import ImagePreview from './ImagePreview'

const API_BASE = ''

const buddyRequirements = ['爱拍照', '能吃辣', '话多一点', '不鸽人', 'AA制', '女生优先', '随性不赶时间', '喜欢艺术', '有趣好玩']

export default function NoteEditor({
  draft = {},
  onBack,
  onPublish,
}) {
  const [title, setTitle] = useState(draft.title || '')
  const [content, setContent] = useState(draft.content || '')
  const [images, setImages] = useState(draft.images || [])
  const [tags, setTags] = useState(draft.tags || [])
  const [spots, setSpots] = useState(draft.spots || [])
  const [area, setArea] = useState(draft.area || '北京')
  const [badge, setBadge] = useState(draft.badge || '笔记')
  const [coverGradient, setCoverGradient] = useState(
    draft.coverGradient || 'linear-gradient(135deg, #a8e6cf 0%, #88d8b0 100%)'
  )
  const [coverTitle, setCoverTitle] = useState(draft.coverTitle || '我的笔记')
  const [generatingText, setGeneratingText] = useState(false)
  const [generatingImage, setGeneratingImage] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [previewIndex, setPreviewIndex] = useState(null)
  const [selectedReqs, setSelectedReqs] = useState(['不鸽人', 'AA制'])
  const [buddyCount, setBuddyCount] = useState('2 - 4 人')
  const [feeType, setFeeType] = useState('AA 制')
  const fileInputRef = useRef(null)

  const timeline = draft.timeline || []
  const theme_name = draft.theme || title || '我的行程'
  const isBuddyMode = draft.tags?.includes('找搭子') || tags.includes('找搭子')

  // AI 生成文案
  const handleGenerateText = async () => {
    if (generatingText) return
    setGeneratingText(true)
    try {
      const tl = timeline.map((n) => ({
        start_time: n.start_time || '',
        end_time: n.end_time || '',
        poi: { name: n.poi?.name || '', category_l2: n.poi?.category_l2 || '' },
      }))
      const res = await fetch(`${API_BASE}/api/notes/generate-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme: theme_name,
          timeline: tl,
          style: '找搭子邀约风格',
          user_hint: content.slice(0, 200),
        }),
      })
      const data = await res.json()
      if (data.text) setContent(data.text)
    } catch (e) {
      console.error('生成文案失败', e)
    } finally {
      setGeneratingText(false)
    }
  }

  // AI 生图
  const handleAiGenerateImage = async () => {
    if (generatingImage) return
    setGeneratingImage(true)
    try {
      const prompt = spots.length
        ? `一张关于${spots.join('、')}的旅行照片，阳光明媚，氛围感强，适合社交媒体分享`
        : `一张${theme_name}主题的旅行照片，阳光明媚，氛围感强`
      const res = await fetch(`${API_BASE}/api/notes/generate-image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, style: '写实摄影风格' }),
      })
      const data = await res.json()
      if (data.state === 'ok' && data.image_url) {
        setImages((prev) => [...prev, data.image_url])
      } else {
        alert('生图失败：' + (data.message || '未知错误'))
      }
    } catch (e) {
      alert('请求失败：' + e.message)
    } finally {
      setGeneratingImage(false)
    }
  }

  // 上传图片
  const handleFileChange = useCallback((e) => {
    const files = Array.from(e.target.files || [])
    files.forEach((file) => {
      const reader = new FileReader()
      reader.onload = (ev) => setImages((prev) => [...prev, ev.target.result])
      reader.readAsDataURL(file)
    })
    e.target.value = ''
  }, [])

  const handleRemoveImage = (idx) => setImages((prev) => prev.filter((_, i) => i !== idx))

  const toggleReq = (req) => {
    setSelectedReqs((prev) => prev.includes(req) ? prev.filter((r) => r !== req) : [...prev, req])
  }

  // 发布
  const handlePublish = async () => {
    if (!title.trim()) return
    setPublishing(true)
    try {
      const note = {
        id: draft.id || undefined,
        title: title.trim(),
        content: content.trim(),
        images,
        author: draft.author || '我',
        avatar: draft.avatar || '🧑🏻',
        area,
        badge,
        tags: isBuddyMode ? [...tags.filter(t => t !== '找搭子'), '找搭子'] : tags,
        spots,
        cover_gradient: coverGradient,
        cover_title: coverTitle,
      }
      const res = await fetch(`${API_BASE}/api/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(note),
      })
      const data = await res.json()
      if (data.state === 'ok' && data.note) onPublish?.(data.note)
    } catch (e) {
      console.error('发布失败', e)
    } finally {
      setPublishing(false)
    }
  }

  const startTime = timeline[0]?.start_time || '14:00'
  const endTime = timeline[timeline.length - 1]?.end_time || '20:45'

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <button style={styles.backBtn} onClick={onBack}>
          <Icon name="arrowLeft" size={20} color="#1a1a1a" strokeWidth={2.2} />
        </button>
        <div style={styles.headerCenter}>
          <div style={styles.headerTitle}>{isBuddyMode ? '发布找搭子' : '发布笔记'}</div>
          <div style={styles.headerSub}>{isBuddyMode ? '发布一个可加入的局' : '分享你的真实体验'}</div>
        </div>
        <button
          style={{ ...styles.publishBtn, opacity: title.trim() && !publishing ? 1 : 0.5 }}
          onClick={handlePublish}
          disabled={!title.trim() || publishing}
        >
          {publishing ? '发布中' : '发布'}
        </button>
      </div>

      {/* Body */}
      <div style={styles.body}>
        {/* 邀约标题 */}
        <div style={styles.section}>
          <div style={styles.sectionCard}>
            <div style={styles.titleRow}>
              <span style={styles.fieldLabel}>邀约标题 <span style={{ color: '#ff5500' }}>*</span></span>
              <span style={styles.charCount}>{title.length}/30</span>
            </div>
            <input
              style={styles.titleInput}
              placeholder="找搭子｜艺境·火锅·戏韵"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 30))}
              maxLength={30}
            />
            <div style={styles.titleMeta}>
              <span>📍 {timeline.length || 3} 个地点</span>
              <span>🕐 {startTime}–{endTime}</span>
              <span>👥 适合朋友小聚</span>
            </div>
          </div>
        </div>

        {/* 已选择路线 */}
        <div style={styles.section}>
          <div style={styles.sectionHeader}>
            <span style={styles.sectionTitle}>已选择路线</span>
            <span style={styles.smartBadge}>智能规划生成</span>
            <button style={styles.modifyBtn}>✏️ 修改路线</button>
          </div>
          <div style={styles.routeCard}>
            {timeline.slice(0, 3).map((node, idx) => (
              <div key={idx} style={styles.routeItem}>
                <div style={styles.routeDot} />
                {idx < Math.min(timeline.length, 3) - 1 && <div style={styles.routeLine} />}
                <span style={styles.routeTime}>{node.start_time || `${14 + idx}:00`}</span>
                <span style={styles.routeName}>{node.poi?.name || `地点${idx + 1}`}</span>
                <span style={styles.routeTag}>{node.poi?.category_l2 || '休闲'}</span>
              </div>
            ))}
            <div style={styles.routeSummary}>
              <span>📍 {timeline.length || 3} 个地点</span>
              <span>🕐 约{Math.round((timeline.length || 3) * 2)}小时</span>
              <span>💰 人均 ¥{draft.perPersonCost || 420}</span>
            </div>
          </div>
        </div>

        {/* 搭子信息（仅找搭子模式） */}
        {isBuddyMode && <div style={styles.section}>
          <div style={styles.sectionHeader}>
            <span style={styles.sectionTitle}>🧑‍🤝‍🧑 搭子信息 <span style={{ color: '#ff5500' }}>*</span></span>
            <button style={styles.autoFillBtn}>⚡ 一键填写</button>
          </div>
          <div style={styles.formGrid}>
            <div style={styles.formItem}>
              <span style={styles.formIcon}>📅</span>
              <span style={styles.formLabel}>活动时间 <span style={{ color: '#ff5500' }}>*</span></span>
              <span style={styles.formValue}>今天 {startTime}</span>
              <Icon name="chevronRight" size={14} color="#ccc" />
            </div>
            <div style={styles.formItem}>
              <span style={styles.formIcon}>📍</span>
              <span style={styles.formLabel}>集合地点 <span style={{ color: '#ff5500' }}>*</span></span>
              <span style={styles.formValue}>{timeline[0]?.poi?.name || '798艺术区'}</span>
              <Icon name="chevronRight" size={14} color="#ccc" />
            </div>
            <div style={styles.formItem}>
              <span style={styles.formIcon}>👥</span>
              <span style={styles.formLabel}>期望人数 <span style={{ color: '#ff5500' }}>*</span></span>
              <span style={styles.formValue}>{buddyCount}</span>
              <Icon name="chevronRight" size={14} color="#ccc" />
            </div>
            <div style={styles.formItem}>
              <span style={styles.formIcon}>💰</span>
              <span style={styles.formLabel}>费用方式 <span style={{ color: '#ff5500' }}>*</span></span>
              <span style={styles.formValue}>{feeType}</span>
              <Icon name="chevronRight" size={14} color="#ccc" />
            </div>
            <div style={styles.formItem}>
              <span style={styles.formIcon}>🧾</span>
              <span style={styles.formLabel}>预算参考</span>
              <span style={styles.formValue}>人均 ¥{draft.perPersonCost || 420}</span>
              <Icon name="chevronRight" size={14} color="#ccc" />
            </div>
            <div style={styles.formItem}>
              <span style={styles.formIcon}>🙂</span>
              <span style={styles.formLabel}>是否接受陌生人</span>
              <span style={styles.formValue}>接受</span>
              <Icon name="chevronRight" size={14} color="#ccc" />
            </div>
          </div>
        </div>}

        {/* 搭子要求（仅找搭子模式） */}
        {isBuddyMode && <div style={styles.section}>
          <span style={styles.sectionTitle}>🌐 搭子要求 <span style={{ color: '#999', fontWeight: 400 }}>（可多选）</span></span>
          <div style={styles.reqGrid}>
            {buddyRequirements.map((req) => (
              <button
                key={req}
                style={{ ...styles.reqChip, ...(selectedReqs.includes(req) ? styles.reqChipActive : {}) }}
                onClick={() => toggleReq(req)}
              >
                {req} {selectedReqs.includes(req) && '✓'}
              </button>
            ))}
          </div>
          <div style={styles.reqCount}>已选 {selectedReqs.length} 项</div>
        </div>}

        {/* 邀约说明 / 笔记内容 */}
        <div style={styles.section}>
          <div style={styles.sectionHeader}>
            <span style={styles.sectionTitle}>{isBuddyMode ? '✍️ 邀约说明' : '✍️ 笔记内容'} <span style={{ color: '#ff5500' }}>*</span></span>
            <button style={styles.aiInviteBtn} onClick={handleGenerateText} disabled={generatingText}>
              <Icon name="sparkles" size={13} color="#fff" />
              {generatingText ? '生成中...' : isBuddyMode ? 'AI 帮我写邀约' : 'AI 生成文案'}
            </button>
          </div>
          <div style={styles.textareaWrap}>
            <textarea
              style={styles.textarea}
              placeholder={"例如：周末想约 1-2 个朋友一起看展、吃火锅、看剧场。\n希望不鸽人，喜欢拍照，能吃辣更好～"}
              value={content}
              onChange={(e) => setContent(e.target.value.slice(0, 300))}
              rows={4}
            />
            <span style={styles.textareaCount}>{content.length}/300</span>
          </div>
        </div>

        {/* 添加照片 */}
        <div style={styles.section}>
          <span style={styles.sectionTitle}>🖼️ 添加照片 <span style={{ color: '#999', fontWeight: 400 }}>（选填）最多3张</span></span>
          <div style={styles.photoRow}>
            {images.map((img, idx) => (
              <div key={idx} style={styles.photoCard}>
                <img src={img} alt="" style={styles.photoImg} onClick={() => setPreviewIndex(idx)} />
                <button style={styles.photoDelete} onClick={() => handleRemoveImage(idx)}>✕</button>
              </div>
            ))}
            {images.length < 3 && (
              <button style={styles.photoUpload} onClick={() => fileInputRef.current?.click()}>
                <span style={{ fontSize: 24, color: '#ccc' }}>+</span>
                <span style={{ fontSize: 10, color: '#999' }}>{images.length === 0 ? '上传封面' : '上传照片'}</span>
              </button>
            )}
            {images.length < 3 && (
              <button style={styles.aiPhotoBtn} onClick={handleAiGenerateImage} disabled={generatingImage}>
                {generatingImage ? (
                  <span style={styles.aiPhotoSpinner} />
                ) : (
                  <span style={{ fontSize: 20 }}>✦</span>
                )}
                <span style={{ fontSize: 10, color: '#ff8800' }}>{generatingImage ? '生成中...' : 'AI生图'}</span>
              </button>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handleFileChange} />
        </div>

        {/* 内容标签 */}
        <div style={styles.section}>
          <span style={styles.sectionTitle}>🏷️ 内容标签 <span style={{ color: '#999', fontWeight: 400 }}>（可多选）</span></span>
          <div style={styles.tagRow}>
            {['火锅', '展览', '剧场', '798', '美食', '艺术', '找搭子'].map((t) => (
              <button
                key={t}
                style={{ ...styles.contentTag, ...(tags.includes(t) ? styles.contentTagActive : {}) }}
                onClick={() => setTags((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t])}
              >
                {t} {tags.includes(t) && '✓'}
              </button>
            ))}
          </div>
        </div>

        {/* 发布范围 */}
        <div style={styles.section}>
          <div style={styles.scopeRow}>
            <span style={styles.sectionTitle}>🌐 发布范围</span>
            <span style={styles.scopeRight}>
              公开可见
              <span style={styles.scopeCity}>{area}</span>
              <Icon name="chevronRight" size={14} color="#ccc" />
            </span>
          </div>
        </div>
      </div>

      {/* 底部按钮 */}
      <div style={styles.footer}>
        <button style={styles.draftBtn} onClick={onBack}>保存草稿</button>
        <button
          style={{ ...styles.publishFooterBtn, opacity: title.trim() ? 1 : 0.5 }}
          onClick={handlePublish}
          disabled={!title.trim() || publishing}
        >
          {publishing ? '发布中...' : isBuddyMode ? '发布找搭子' : '发布笔记'}
        </button>
      </div>

      {previewIndex !== null && images.length > 0 && (
        <ImagePreview
          images={images}
          currentIndex={previewIndex}
          onClose={() => setPreviewIndex(null)}
          onChangeIndex={setPreviewIndex}
        />
      )}
    </div>
  )
}

const styles = {
  container: {
    width: '100%',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background: '#fdf9f3',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 16px',
    background: '#fff',
    borderBottom: '1px solid #f0f0f0',
    position: 'sticky',
    top: 0,
    zIndex: 10,
  },
  backBtn: { background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center' },
  headerCenter: { textAlign: 'center' },
  headerTitle: { fontSize: 15, fontWeight: 700, color: '#1a1a1a' },
  headerSub: { fontSize: 11, color: '#999', marginTop: 1 },
  publishBtn: { background: '#ff8800', color: '#fff', border: 'none', borderRadius: 16, padding: '6px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },

  body: { flex: 1, overflowY: 'auto', padding: '0 0 90px' },

  section: { padding: '12px 16px', borderBottom: '6px solid #f5f2ed' },
  sectionHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 },
  sectionTitle: { fontSize: 14, fontWeight: 800, color: '#1a1a1a' },
  smartBadge: { fontSize: 11, fontWeight: 600, color: '#ff8800', background: '#fff3e0', padding: '2px 8px', borderRadius: 4 },
  modifyBtn: { fontSize: 12, color: '#666', border: '1px solid #e0e0e0', borderRadius: 14, padding: '4px 10px', background: '#fff', cursor: 'pointer' },
  autoFillBtn: { fontSize: 12, color: '#ff8800', fontWeight: 700, border: 'none', background: 'transparent', cursor: 'pointer' },

  /* 邀约标题 */
  sectionCard: { background: '#fff', borderRadius: 12, padding: '12px 14px', border: '1px solid #f0e8dc' },
  titleRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  fieldLabel: { fontSize: 13, fontWeight: 700, color: '#333' },
  charCount: { fontSize: 11, color: '#ccc' },
  titleInput: { width: '100%', fontSize: 16, fontWeight: 700, color: '#1a1a1a', border: 'none', borderBottom: '1px solid #f0f0f0', padding: '6px 0', outline: 'none', background: 'transparent', boxSizing: 'border-box' },
  titleMeta: { display: 'flex', gap: 12, marginTop: 8, fontSize: 11, color: '#999' },

  /* 路线卡片 */
  routeCard: { background: '#fffbf5', borderRadius: 12, padding: '12px 14px', border: '1px solid #f5e8d4' },
  routeItem: { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', position: 'relative', paddingLeft: 16 },
  routeDot: { position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', width: 8, height: 8, borderRadius: '50%', background: '#ff8800' },
  routeLine: { position: 'absolute', left: 3, top: '60%', width: 2, height: '100%', background: '#ff8800' },
  routeTime: { fontSize: 13, fontWeight: 700, color: '#1a1a1a', minWidth: 42 },
  routeName: { fontSize: 13, fontWeight: 600, color: '#333', flex: 1 },
  routeTag: { fontSize: 10, fontWeight: 600, color: '#ff8800', background: '#fff3e0', padding: '2px 6px', borderRadius: 4 },
  routeSummary: { display: 'flex', gap: 12, marginTop: 8, paddingTop: 8, borderTop: '1px dashed #eee', fontSize: 11, color: '#999' },

  /* 搭子信息表单 */
  formGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 },
  formItem: { display: 'flex', alignItems: 'center', gap: 6, padding: '10px 12px', borderRadius: 10, border: '1px solid #f0e8dc', background: '#fff', fontSize: 12 },
  formIcon: { fontSize: 14 },
  formLabel: { fontSize: 11, color: '#888', minWidth: 0 },
  formValue: { fontSize: 12, fontWeight: 600, color: '#1a1a1a', marginLeft: 'auto' },

  /* 搭子要求 */
  reqGrid: { display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  reqChip: { padding: '6px 12px', borderRadius: 18, border: '1.5px solid #e8e8e8', background: '#fff', fontSize: 12, fontWeight: 600, color: '#555', cursor: 'pointer' },
  reqChipActive: { borderColor: '#ff8800', background: '#fff5e6', color: '#ff8800' },
  reqCount: { marginTop: 6, fontSize: 11, color: '#bbb' },

  /* 邀约说明 */
  aiInviteBtn: { display: 'flex', alignItems: 'center', gap: 4, background: '#ff8800', color: '#fff', border: 'none', borderRadius: 14, padding: '5px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer' },
  textareaWrap: { position: 'relative', marginTop: 8 },
  textarea: { width: '100%', fontSize: 13, lineHeight: 1.6, color: '#333', border: '1px solid #eee', borderRadius: 10, padding: '10px 12px', outline: 'none', resize: 'none', background: '#fafafa', fontFamily: 'inherit', boxSizing: 'border-box' },
  textareaCount: { position: 'absolute', bottom: 8, right: 12, fontSize: 11, color: '#ccc' },

  /* 照片 */
  photoRow: { display: 'flex', gap: 8, marginTop: 8 },
  photoCard: { position: 'relative', width: 72, height: 72, borderRadius: 8, overflow: 'hidden', background: '#f5f5f5' },
  photoImg: { width: '100%', height: '100%', objectFit: 'cover' },
  photoDelete: { position: 'absolute', top: 2, right: 2, width: 18, height: 18, borderRadius: '50%', background: 'rgba(0,0,0,0.5)', color: '#fff', fontSize: 10, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  photoUpload: { width: 72, height: 72, borderRadius: 8, border: '1.5px dashed #ddd', background: '#fafafa', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: 'pointer' },
  aiPhotoBtn: { width: 72, height: 72, borderRadius: 8, border: '1.5px dashed #ff8800', background: '#fffaf5', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: 'pointer' },
  aiPhotoSpinner: { display: 'inline-block', width: 16, height: 16, border: '2px solid #ff8800', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' },

  /* 标签 */
  tagRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  contentTag: { padding: '5px 12px', borderRadius: 16, border: '1.5px solid #e8e8e8', background: '#fff', fontSize: 12, fontWeight: 600, color: '#555', cursor: 'pointer' },
  contentTagActive: { borderColor: '#ff8800', background: '#fff5e6', color: '#ff8800' },

  /* 发布范围 */
  scopeRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  scopeRight: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#666' },
  scopeCity: { padding: '3px 8px', borderRadius: 6, border: '1px solid #e0e0e0', background: '#fff', fontSize: 12, fontWeight: 600 },

  /* 底部 */
  footer: { position: 'fixed', bottom: 0, left: 0, right: 0, maxWidth: 560, margin: '0 auto', display: 'flex', gap: 10, padding: '12px 16px', background: '#fff', boxShadow: '0 -2px 12px rgba(0,0,0,0.04)', zIndex: 50 },
  draftBtn: { flex: 1, border: '1.5px solid #ff8800', borderRadius: 24, background: '#fff', color: '#ff8800', fontSize: 14, fontWeight: 700, padding: '12px 0', cursor: 'pointer' },
  publishFooterBtn: { flex: 1.5, border: 'none', borderRadius: 24, background: 'linear-gradient(135deg, #ff8800 0%, #ff5500 100%)', color: '#fff', fontSize: 14, fontWeight: 700, padding: '12px 0', cursor: 'pointer', boxShadow: '0 4px 12px rgba(255,80,0,0.2)' },
}
