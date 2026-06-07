import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../theme.jsx'
import { formatMoney, getPoiIcon } from '../mobileData.js'

const getPoiSignature = (poi = {}) => `${poi.name || ''}-${poi.address || ''}-${poi.category_l2 || ''}`

const getCandidateScore = (poi = {}, original = {}, usedIds = new Set()) => {
  if (!poi?.poi_id || usedIds.has(poi.poi_id) || poi.poi_id === original.poi_id) return -999
  let score = 0
  if (poi.category_l2 && poi.category_l2 === original.category_l2) score += 60
  else if (poi.category_l1 && poi.category_l1 === original.category_l1) score += 32
  if (poi.function_tag && poi.function_tag === original.function_tag) score += 24
  if (poi.district && poi.district === original.district) score += 14
  if (poi.vibe_tag && poi.vibe_tag === original.vibe_tag) score += 8
  score += (Number(poi.rating) || 0) * 4
  score += (Number(poi.decision_weight) || 0) * 10
  return score
}

const buildFallbackCandidates = (selectedNode, plan, allPlans) => {
  if (!selectedNode?.poi) return []
  const usedIds = new Set((plan?.timeline || []).map(n => n.poi?.poi_id).filter(Boolean))
  const allPois = (allPlans || []).flatMap(p => (p.timeline || []).map(n => n.poi)).filter(Boolean)
  return allPois
    .map(poi => ({ poi, score: getCandidateScore(poi, selectedNode.poi, usedIds) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(item => ({ poi: item.poi, reason: `同类推荐 · ${item.poi.category_l2 || '休闲'}` }))
}

export default function ModifyPanel({ plan, allPlans, receipts, onModify, onBack }) {
  const [selectedNode, setSelectedNode] = useState(null)
  const [candidates, setCandidates] = useState([])
  const [selectedCandidate, setSelectedCandidate] = useState(null)
  const [loadingCandidates, setLoadingCandidates] = useState(false)
  const [candidateError, setCandidateError] = useState('')

  const timeline = plan?.timeline || []

  const confirmedNames = useMemo(
    () => new Set((receipts || []).filter(r => r.status !== 'cancelled').map(r => r.poi_name)),
    [receipts],
  )

  useEffect(() => {
    if (!selectedNode) {
      setCandidates([])
      setSelectedCandidate(null)
      setCandidateError('')
      return
    }
    let cancelled = false
    const fallback = buildFallbackCandidates(selectedNode, plan, allPlans)
    const loadCandidates = async () => {
      setLoadingCandidates(true)
      setCandidateError('')
      setSelectedCandidate(null)
      try {
        const res = await fetch('/api/modify/candidates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan_id: plan.plan_id, replace_poi_id: selectedNode.poi.poi_id, limit: 5 }),
        })
        const data = await res.json()
        const remoteCandidates = Array.isArray(data.candidates) ? data.candidates : []
        if (!cancelled) {
          setCandidates(remoteCandidates.length ? remoteCandidates : fallback)
          setCandidateError(!remoteCandidates.length && !fallback.length ? '暂未找到合适替换项。' : '')
        }
      } catch (_error) {
        if (!cancelled) {
          setCandidates(fallback)
          setCandidateError(fallback.length ? '' : '暂未找到合适替换项。')
        }
      } finally {
        if (!cancelled) setLoadingCandidates(false)
      }
    }
    loadCandidates()
    return () => { cancelled = true }
  }, [selectedNode, plan, allPlans])

  const handleReplace = () => {
    if (!selectedNode || !selectedCandidate?.poi?.poi_id) return
    onModify({
      plan_id: plan.plan_id,
      replace_poi_id: selectedNode.poi.poi_id,
      new_poi_id: selectedCandidate.poi.poi_id,
      new_start_time: selectedNode.start_time,
      new_end_time: selectedNode.end_time,
      reason: `用户选择推荐替换：${selectedCandidate.reason || selectedCandidate.poi.name}`,
    })
  }

  return (
    <div style={styles.overlay}>
      <div style={styles.sheet}>
        {/* Header */}
        <div style={styles.header}>
          <h2 style={styles.headerTitle}>修改后续行程</h2>
          <button style={styles.closeBtn} onClick={onBack}>✕</button>
        </div>

        {/* 提示 */}
        <div style={styles.notice}>
          <Icon name="info" size={14} color="#ff8800" strokeWidth={2} />
          <span>已完成节点不可修改</span>
        </div>

        {!selectedNode && (
          <p style={styles.hint}>请选择需要替换的后续节点</p>
        )}

        {/* 节点列表 */}
        <div style={styles.nodeList}>
          {timeline.map((node, index) => {
            const isConfirmed = confirmedNames.has(node.poi?.name)
            const isSelected = selectedNode?.poi?.poi_id === node.poi?.poi_id
            return (
              <button
                key={`${node.poi?.name}-${index}`}
                style={{
                  ...styles.nodeItem,
                  ...(isConfirmed ? styles.nodeItemDisabled : {}),
                  ...(isSelected ? styles.nodeItemSelected : {}),
                }}
                onClick={() => !isConfirmed && setSelectedNode(node)}
                disabled={isConfirmed}
              >
                <div style={{
                  ...styles.nodeRadio,
                  ...(isConfirmed ? styles.nodeRadioDisabled : {}),
                  ...(isSelected ? styles.nodeRadioSelected : {}),
                }}>
                  {isConfirmed && <Icon name="lock" size={10} color="#ccc" strokeWidth={2} />}
                </div>
                <div style={styles.nodeThumb}>
                  <Icon name={getPoiIcon(node)} size={18} color={isConfirmed ? '#ccc' : '#ff8800'} strokeWidth={1.8} />
                </div>
                <div style={styles.nodeInfo}>
                  <div style={{ ...styles.nodeName, ...(isConfirmed ? { color: '#ccc' } : {}) }}>{node.poi?.name || `地点${index + 1}`}</div>
                  <div style={styles.nodeTimeCat}>{node.start_time || '14:00'}–{node.end_time || '16:00'} | {node.poi?.category_l2 || '休闲'}</div>
                  {isConfirmed && <span style={styles.confirmedTag}>已完成（不可修改）</span>}
                </div>
                <Icon name="chevronRight" size={14} color="#ddd" />
              </button>
            )
          })}
        </div>

        {/* 候选列表 */}
        {selectedNode && candidates.length > 0 && (
          <div style={styles.candidateSection}>
            <div style={styles.candidateTitle}>推荐替换</div>
            {candidates.map((c, idx) => (
              <button
                key={c.poi?.poi_id || idx}
                style={{ ...styles.candidateItem, ...(selectedCandidate?.poi?.poi_id === c.poi?.poi_id ? styles.candidateItemActive : {}) }}
                onClick={() => setSelectedCandidate(c)}
              >
                <div style={styles.candidateThumb}>
                  <Icon name={getPoiIcon({ poi: c.poi })} size={18} color="#ff8800" strokeWidth={1.8} />
                </div>
                <div style={styles.candidateInfo}>
                  <div style={styles.candidateName}>{c.poi?.name}</div>
                  <div style={styles.candidateMeta}>{c.reason || c.poi?.category_l2}</div>
                </div>
                {c.poi?.rating && <span style={styles.candidateRating}>⭐ {Number(c.poi.rating).toFixed(1)}</span>}
              </button>
            ))}
          </div>
        )}

        {loadingCandidates && <div style={styles.loading}>加载推荐中...</div>}
        {candidateError && <div style={styles.errorText}>{candidateError}</div>}

        {/* 底部按钮 */}
        <div style={styles.footer}>
          <button style={styles.cancelBtn} onClick={onBack}>取消</button>
          <button
            style={{ ...styles.confirmBtn, opacity: selectedCandidate ? 1 : 0.5 }}
            onClick={handleReplace}
            disabled={!selectedCandidate}
          >
            确认替换
          </button>
        </div>
      </div>
    </div>
  )
}

const styles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 200,
    background: 'rgba(0,0,0,0.4)',
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '80vh',
    background: '#fff',
    borderRadius: '20px 20px 0 0',
    padding: '16px 16px 0',
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerTitle: { margin: 0, fontSize: 17, fontWeight: 800, color: '#1a1a1a' },
  closeBtn: { width: 32, height: 32, borderRadius: '50%', border: 'none', background: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: '#999', cursor: 'pointer' },

  notice: { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 8, background: '#fff8f0', border: '1px solid #ffe5c0', fontSize: 12, color: '#ff8800', fontWeight: 600, marginBottom: 8 },
  hint: { fontSize: 13, color: '#888', margin: '0 0 10px' },

  /* 节点列表 */
  nodeList: { display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 },
  nodeItem: { display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 12, border: '1px solid #f0f0f0', background: '#fff', cursor: 'pointer', textAlign: 'left', width: '100%' },
  nodeItemDisabled: { opacity: 0.5, cursor: 'default', background: '#fafafa' },
  nodeItemSelected: { border: '1.5px solid #ff8800', background: '#fffaf5' },
  nodeRadio: { width: 18, height: 18, borderRadius: '50%', border: '2px solid #ddd', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  nodeRadioDisabled: { borderColor: '#eee', background: '#f5f5f5' },
  nodeRadioSelected: { borderColor: '#ff8800', background: '#ff8800' },
  nodeThumb: { width: 40, height: 40, borderRadius: 8, background: '#fff5e6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  nodeInfo: { flex: 1, minWidth: 0 },
  nodeName: { fontSize: 14, fontWeight: 700, color: '#1a1a1a' },
  nodeTimeCat: { fontSize: 11, color: '#999', marginTop: 2 },
  confirmedTag: { fontSize: 10, color: '#ccc', marginTop: 2 },

  /* 候选 */
  candidateSection: { marginBottom: 12 },
  candidateTitle: { fontSize: 13, fontWeight: 700, color: '#1a1a1a', marginBottom: 8 },
  candidateItem: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, border: '1px solid #f0f0f0', background: '#fff', cursor: 'pointer', marginBottom: 6, width: '100%', textAlign: 'left' },
  candidateItemActive: { border: '1.5px solid #ff8800', background: '#fffaf5' },
  candidateThumb: { width: 36, height: 36, borderRadius: 8, background: '#fff5e6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  candidateInfo: { flex: 1, minWidth: 0 },
  candidateName: { fontSize: 13, fontWeight: 700, color: '#1a1a1a' },
  candidateMeta: { fontSize: 11, color: '#999', marginTop: 1 },
  candidateRating: { fontSize: 12, color: '#ff8800', fontWeight: 700 },

  loading: { fontSize: 12, color: '#999', textAlign: 'center', padding: 12 },
  errorText: { fontSize: 12, color: '#ff5500', textAlign: 'center', padding: 12 },

  /* 底部 */
  footer: { display: 'flex', gap: 10, padding: '12px 0 20px', borderTop: '1px solid #f0f0f0', marginTop: 'auto' },
  cancelBtn: { flex: 1, border: '1.5px solid #e0e0e0', borderRadius: 24, background: '#fff', color: '#666', fontSize: 14, fontWeight: 700, padding: '12px 0', cursor: 'pointer' },
  confirmBtn: { flex: 1, border: 'none', borderRadius: 24, background: 'linear-gradient(135deg, #ff8800 0%, #ff5500 100%)', color: '#fff', fontSize: 14, fontWeight: 700, padding: '12px 0', cursor: 'pointer', boxShadow: '0 4px 12px rgba(255,80,0,0.2)' },
}
