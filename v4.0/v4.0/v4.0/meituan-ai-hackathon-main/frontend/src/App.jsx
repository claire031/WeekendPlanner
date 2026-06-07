import React, { useState, useRef, useEffect } from 'react'
import { theme, Icon, injectGlobalStyles } from './theme.jsx'
import PlanningPage from './components/HomePage'
import NotesHome from './components/NotesHome'
import NoteDetail from './components/NoteDetail'
import VoiceInput from './components/VoiceInput'
import PlanDetail from './components/PlanDetail'
import PlanCompare from './components/PlanCompare'
import ExecutionProgress from './components/ExecutionProgress'
import UserCenter from './components/UserCenter'
import ShareCard from './components/ShareCard'
import ChatBubble from './components/ChatBubble'
import ConfirmPanel from './components/ConfirmPanel'
import ModifyPanel from './components/ModifyPanel'
import Button from './components/Button'
import Input from './components/Input'
import MyTripsPage from './components/MyTripsPage'
import NoteEditor from './components/NoteEditor'
import NotificationPage from './components/NotificationPage'
import MyNotes from './components/MyNotes'
import MessageList from './components/MessageList'
import LoginPage from './components/LoginPage'
import { generatePlanCard } from './utils/planCardCanvas.js'
import { defaultPlans, categoryPrompts, normalizeBackendPlans } from './mobileData.js'
import { getNoteById, noteFeedItems } from './noteData.js'
import { noteItems } from './noteConfig.js'

injectGlobalStyles()

const API_BASE = ''
const REQUEST_TIMEOUT_MS = 30000
const PLAN_HISTORY_STORAGE_KEY = 'meituan-agent-plan-history-v1'
const PLAN_HISTORY_CLEARED_KEY = 'meituan-agent-plan-history-cleared-v1'
const MAX_PLAN_HISTORY = 12

const PLAN_PIPELINE_STEPS = [
  { id: 'intent', title: '需求解析', subtitle: '理解你的出行偏好', states: ['parsing', 'parsed'] },
  { id: 'filter', title: '地点筛选', subtitle: '挑选高口碑景点与美食', states: ['real_data_enriching', 'real_data_ready', 'recalling', 'recalling_relaxed', 'recalled', 'ranking', 'ranked'] },
  { id: 'route', title: '路线编排', subtitle: '优化顺路路线与游玩节奏', states: ['sequencing', 'sequenced', 'diversifying', 'recommended'] },
  { id: 'verify', title: '体验校验', subtitle: '综合评价与实时热度校验', states: ['social_checking', 'social_checked', 'checking', 'venue_checking', 'venue_checked'] },
  { id: 'done', title: '生成方案', subtitle: '生成3套个性化路线方案', states: ['awaiting_confirm'] },
]

const getPipelineStepIndex = (event) => {
  if (!event?.state) return 0
  const stepIndex = PLAN_PIPELINE_STEPS.findIndex(step => step.states.includes(event.state))
  return stepIndex >= 0 ? stepIndex : 0
}

const fetchWithTimeout = async (url, options = {}) => {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    window.clearTimeout(timeout)
  }
}

const formatHistoryTime = (timestamp) => {
  if (!timestamp) return '刚刚'
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return '刚刚'
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const dayDiff = Math.round((startOfToday - startOfDate) / 86400000)
  const time = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  if (dayDiff === 0) return `今天 ${time}`
  if (dayDiff === 1) return `昨天 ${time}`
  return `${date.getMonth() + 1}月${date.getDate()}日 ${time}`
}

const normalizeHistoryRecord = (record, source = 'backend') => ({
  id: `${source}-${record.id || record.timestamp || record.user_input || record.title}`,
  icon: record.icon || 'history',
  title: record.user_input || record.title || '历史方案',
  time: record.time || formatHistoryTime(record.timestamp),
  timestamp: record.timestamp || new Date().toISOString(),
  response: record.response || null,
  source,
})

const readLocalPlanHistory = () => {
  if (typeof window === 'undefined') return []
  if (window.localStorage.getItem(PLAN_HISTORY_CLEARED_KEY) === 'true') return []
  try {
    const raw = window.localStorage.getItem(PLAN_HISTORY_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.map(item => normalizeHistoryRecord(item, 'local')) : []
  } catch (_error) {
    return []
  }
}

const writeLocalPlanHistory = (records) => {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(PLAN_HISTORY_CLEARED_KEY)
  window.localStorage.setItem(PLAN_HISTORY_STORAGE_KEY, JSON.stringify(records.slice(0, MAX_PLAN_HISTORY)))
}

const markLocalPlanHistoryCleared = () => {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(PLAN_HISTORY_CLEARED_KEY, 'true')
  window.localStorage.setItem(PLAN_HISTORY_STORAGE_KEY, JSON.stringify([]))
}

const buildMockTripsFromNotes = (notes) =>
  notes.map((note, idx) => ({
    id: note.id,
    title: note.title,
    timestamp: new Date(Date.now() - idx * 86400000 * 7).toISOString(),
    plan: {
      theme: note.title,
      timeline: (note.spots || []).map((spot, i) => ({
        start_time: `${9 + i * 3}:00`,
        end_time: `${11 + i * 3}:30`,
        poi: { name: spot, category_l2: (note.tags || [])[i] || '休闲' },
      })),
    },
    receipts: [],
    isMockNote: true,
    noteData: note,
  }))

const mergeHistoryRecords = (...groups) => {
  const seen = new Set()
  const merged = []
  groups.flat().forEach(record => {
    if (!record?.title) return
    const planKey = record.response?.plans?.map(plan => plan.plan_id).join(',') || ''
    const key = `${record.title}-${planKey}`
    if (seen.has(key)) return
    seen.add(key)
    merged.push(record)
  })
  return merged
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
    .slice(0, MAX_PLAN_HISTORY)
}

export default function App() {
  const [view, setView] = useState('login')
  const [prevView, setPrevView] = useState('notes')
  const [selectedNote, setSelectedNote] = useState(noteFeedItems[0])
  const [noteDraft, setNoteDraft] = useState(null)
  const [planningPrefill, setPlanningPrefill] = useState(categoryPrompts['家庭出游'])
  const [messages, setMessages] = useState([
    { role: 'agent', text: '你好，我是你的本地生活助手。告诉我你今天想怎么安排？' }
  ])
  const [input, setInput] = useState('')
  const [plans, setPlans] = useState([])
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [execResult, setExecResult] = useState(null)
  const [imPayload, setImPayload] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingText, setLoadingText] = useState('')
  const [replicateMode, setReplicateMode] = useState(false)
  const [planSource, setPlanSource] = useState('normal')
  const [streamEvents, setStreamEvents] = useState([])
  const [progress, setProgress] = useState(0)
  const [showShare, setShowShare] = useState(false)
  const [historyRecords, setHistoryRecords] = useState([])
  const [savedTrips, setSavedTrips] = useState([])  // 我的行程存储
  const [selectedTrip, setSelectedTrip] = useState(null)
  const scrollRef = useRef(null)
  const latestStreamEvent = streamEvents[streamEvents.length - 1] || null
  const activePipelineStepIndex = getPipelineStepIndex(latestStreamEvent)
  const isPipelineFinished = latestStreamEvent?.state === 'awaiting_confirm' || latestStreamEvent?.done
  const completedPipelineCount = isPipelineFinished ? PLAN_PIPELINE_STEPS.length : activePipelineStepIndex
  const currentPipelineStepNumber = isPipelineFinished
    ? PLAN_PIPELINE_STEPS.length
    : Math.min(activePipelineStepIndex + 1, PLAN_PIPELINE_STEPS.length)
  const pipelineProgressPercent = Math.round(
    (currentPipelineStepNumber / PLAN_PIPELINE_STEPS.length) * 100
  )

  const getPipelineTaskStatus = (index) => {
    if (isPipelineFinished) return 'done'
    if (index < activePipelineStepIndex) return 'done'
    if (index === activePipelineStepIndex) return 'active'
    return 'pending'
  }

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0 })
    }
  }, [view])

  useEffect(() => {
    let cancelled = false
    const loadHistory = async () => {
      const localRecords = readLocalPlanHistory()
      const wasCleared = typeof window !== 'undefined' && window.localStorage.getItem(PLAN_HISTORY_CLEARED_KEY) === 'true'
      if (!cancelled) setHistoryRecords(localRecords)
      if (wasCleared) return
      try {
        const res = await fetchWithTimeout(`${API_BASE}/api/history?limit=${MAX_PLAN_HISTORY}`)
        const data = await res.json()
        const backendRecords = Array.isArray(data.history)
          ? data.history.map(record => normalizeHistoryRecord(record, 'backend'))
          : []
        if (!cancelled) {
          setHistoryRecords(mergeHistoryRecords(backendRecords, localRecords))
        }
      } catch (_error) {
        // 后端历史不可用时仍使用本地缓存。
      }
    }
    loadHistory()
    return () => {
      cancelled = true
    }
  }, [])

  // 加载后端行程
  useEffect(() => {
    const loadTrips = async () => {
      try {
        const res = await fetchWithTimeout(`${API_BASE}/api/trips`)
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data.trips) && data.trips.length > 0) {
            setSavedTrips(data.trips)
          }
        }
      } catch {
        // 后端不可用时忽略
      }
    }
    loadTrips()
  }, [])

  const appendStreamEvent = (event) => {
    setStreamEvents(prev => {
      const next = [...prev, event]
      return next.slice(Math.max(0, next.length - 8))
    })
  }

  const cachePlanHistory = (userText, data) => {
    if (!data?.plans?.length) return
    const record = normalizeHistoryRecord({
      id: `${Date.now()}`,
      user_input: userText,
      response: data,
      timestamp: new Date().toISOString(),
    }, 'local')
    setHistoryRecords(prev => {
      const next = mergeHistoryRecords([record], prev)
      writeLocalPlanHistory(next)
      return next
    })
  }

  const saveTripRecord = (plan, execData) => {
    const record = {
      id: `trip-${Date.now()}`,
      title: plan.theme || plan.title || '我的行程',
      timestamp: new Date().toISOString(),
      plan,
      exec_result: execData,
      im_payload: execData?.im_payload || null,
      receipts: execData?.receipts || [],
    }
    setSavedTrips(prev => {
      const next = [record, ...prev]
      // 同步到后端（不阻塞）
      fetch('/api/trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      }).catch(() => {/* 后端不可用时忽略 */})
      return next
    })
  }

  const readPlanStream = async (userText) => {
    const res = await fetch(`${API_BASE}/api/plan/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_input: userText }),
    })
    if (!res.ok || !res.body) {
      throw new Error(`stream request failed: ${res.status}`)
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''
    let finalData = null

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      const chunks = buffer.split('\n\n')
      buffer = chunks.pop() || ''

      for (const chunk of chunks) {
        const line = chunk.split('\n').find(item => item.startsWith('data: '))
        if (!line) continue
        const event = JSON.parse(line.slice(6))
        const statusText = `${event.label || event.state}：${event.message || ''}`
        setLoadingText(statusText)
        appendStreamEvent(event)
        if (event.done) {
          finalData = event.payload?.result
        }
      }
    }

    if (!finalData) {
      throw new Error('stream finished without final result')
    }
    return finalData
  }

  const requestPlan = async (userText, { returnToChatOnError = false } = {}) => {
    setLoading(true)
    setReplicateMode(false)
    setPlanSource('normal')
    setStreamEvents([])
    setLoadingText('正在连接后端流式推荐...')

    try {
      const data = await readPlanStream(userText)

      if (data.state === 'awaiting_confirm' && data.plans) {
        cachePlanHistory(userText, data)
        setPlans(normalizeBackendPlans(data.plans, userText))
        setPlanSource('normal')
        setView('compare')
        setMessages(prev => [...prev, { role: 'agent', text: data.message || '已完成 T1-T3 推荐校验，为您生成 3 套方案。' }])
      } else {
        setMessages(prev => [...prev, { role: 'agent', text: data.message || '出错了，请重试' }])
        if (returnToChatOnError) setView('chat')
      }
    } catch (e) {
      try {
        const res = await fetchWithTimeout(`${API_BASE}/api/plan`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_input: userText })
        })
        const data = await res.json()
        if (data.state === 'awaiting_confirm' && data.plans) {
          cachePlanHistory(userText, data)
          setPlans(normalizeBackendPlans(data.plans, userText))
          setPlanSource('normal')
          setView('compare')
          setMessages(prev => [...prev, { role: 'agent', text: data.message || '已完成推荐，为您生成 3 套方案。' }])
          return
        }
      } catch (_fallbackError) {
        // 使用本地示例兜底，保持演示不中断。
      }
      setPlans(defaultPlans.map(plan => ({ ...plan, source: 'fallback' })))
      setPlanSource('normal')
      setView('compare')
      setMessages(prev => [...prev, { role: 'agent', text: '后端暂不可用，先为您展示一组可交互示例方案。' }])
    } finally {
      setLoading(false)
      setLoadingText('')
    }
  }

  const sendMessage = async () => {
    if (!input.trim()) return
    const userText = input.trim()
    setMessages(prev => [...prev, { role: 'user', text: userText }])
    setInput('')
    await requestPlan(userText)
  }

  const handleSelectPlan = (plan) => {
    setSelectedPlan(plan)
    setView('detail')
  }

  const handleBook = async () => {
    if (!selectedPlan) return
    setView('progress')
    setLoading(true)
    setProgress(0)

    let currentProgress = 0
    const interval = setInterval(() => {
      currentProgress += Math.random() * 20 + 5
      setProgress(Math.min(currentProgress, 100))
      if (currentProgress >= 100) {
        clearInterval(interval)
        setLoading(false)
      }
    }, 600)

    try {
      const res = await fetchWithTimeout(`${API_BASE}/api/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_id: selectedPlan.plan_id })
      })
      const data = await res.json()
      setExecResult(data)
      setImPayload(data.im_payload)
      // 保存到我的行程
      if (data.state === 'done' && selectedPlan) {
        saveTripRecord(selectedPlan, data)
      }
    } catch (e) {
      clearInterval(interval)
      setLoading(false)
      const fallbackExec = {
        state: 'done',
        message: '行程已进入执行队列，可在进度页继续查看。',
        receipts: [
          { poi_name: selectedPlan.timeline?.[0]?.poi?.name || '朝阳公园', order_no: '20241201001', status: 'confirmed' },
          { poi_name: selectedPlan.timeline?.[1]?.poi?.name || '海底捞火锅', order_no: 'A35', status: 'queued', eta: '约20分钟' },
        ],
      }
      setExecResult(fallbackExec)
      setImPayload({ summary: '行程已按设计稿示例完成执行模拟。' })
      // 兜底时也保存
      if (selectedPlan) saveTripRecord(selectedPlan, fallbackExec)
    }
  }

  const handleModify = async (modifyReq) => {
    setLoading(true)
    setLoadingText('正在调整方案...')
    try {
      const res = await fetchWithTimeout(`${API_BASE}/api/modify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modifyReq)
      })
      const data = await res.json()
      setExecResult(data)
      setImPayload(data.im_payload)
      setView('progress')
    } catch (e) {
      alert('修改失败')
    } finally {
      setLoading(false)
      setLoadingText('')
    }
  }

  const handleOpenNote = (note) => {
    setSelectedNote(note || getNoteById())
    setView('noteDetail')
  }

  const handleOpenPlanningPage = (prefillText = '') => {
    setPlanningPrefill(prefillText || categoryPrompts['家庭出游'])
    setView('home')
  }

  const requestDirectPlan = async (userText) => {
    setLoading(true)
    setReplicateMode(true)
    setLoadingText('正在为你复刻行程...')
    try {
      const res = await fetchWithTimeout(`${API_BASE}/api/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_input: userText })
      })
      const data = await res.json()
      if (data.state === 'awaiting_confirm' && data.plans) {
        cachePlanHistory(userText, data)
        setPlans(normalizeBackendPlans(data.plans, userText))
        setPlanSource('replicate')
        setView('compare')
        return
      }
    } catch (_e) {
      // 后端不可用，走兜底
    } finally {
      setLoading(false)
      setReplicateMode(false)
      setLoadingText('')
    }
    setPlans(defaultPlans.map(plan => ({ ...plan, source: 'fallback' })))
    setPlanSource('replicate')
    setView('compare')
  }

  const buildReplicatePrompt = (note) => {
    const basePrompt = note?.planningPrompt || categoryPrompts['家庭出游']
    const spots = note?.spots?.length ? note.spots.join('、') : ''
    const details = note?.details?.length ? note.details.join('\n') : ''
    return `${basePrompt}\n\n我参考了一条已经验证过的行程，希望尽量按照这个路线和时间安排：\n${details}${spots ? '\n\n途经地点：' + spots + '。请优先安排这些地点。' : ''}`
  }

  const handleSmartPlanFromNote = async (note) => {
    const targetNote = note || getNoteById()
    setSelectedNote(targetNote)
    // 找搭子笔记：发送邀约
    if (targetNote?.tags?.includes('找搭子')) {
      try {
        const res = await fetch(`/api/notes/${targetNote.id}/invite`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from_user: '旅行达人小王',
            message: '看了你的行程，很感兴趣，想一起组队！',
          }),
        })
        const data = await res.json()
        if (data.state === 'ok') {
          alert('邀约已发送！')
        } else {
          alert(data.message || '发送失败')
        }
      } catch (_e) {
        alert('发送邀约失败，请稍后重试')
      }
      return
    }
    // 普通笔记：一键复刻
    const prompt = buildReplicatePrompt(targetNote)
    await requestDirectPlan(prompt)
  }

  const handleShareToNotes = () => {
    // 分享到笔记·找搭子：跳转到笔记编辑器
    if (!selectedPlan) return
    const draft = {
      id: `trip-${selectedPlan.plan_id}`,
      title: selectedPlan.theme || '我的行程',
      author: '旅行达人小王',
      avatar: '👩🏻',
      area: selectedPlan.timeline?.[0]?.poi?.district || '北京',
      badge: '我的行程',
      coverGradient: 'linear-gradient(135deg, #ffb000 0%, #ff8c1a 100%)',
      coverTitle: selectedPlan.theme || '行程',
      content: (selectedPlan.timeline || []).map(n => `${n.start_time}–${n.end_time} ${n.poi?.name}（${n.poi?.category_l2 || ''}）`).join('\n'),
      images: [],
      spots: (selectedPlan.timeline || []).map(n => n.poi?.name).filter(Boolean),
      tags: ['我去过', '真实行程'],
      theme: selectedPlan.theme || '',
      timeline: selectedPlan.timeline || [],
    }
    setNoteDraft(draft)
    setView('noteEditor')
  }

  const handleQuickAction = (actionName) => {
    // 首页提示词只负责填充输入框，不自动提交。
  }

  const handleHistorySelect = (item) => {
    const data = item?.response
    if (data?.state === 'awaiting_confirm' && data.plans?.length) {
      const normalized = normalizeBackendPlans(data.plans, item.title)
      setPlans(normalized)
      setSelectedPlan(normalized[0])
      setExecResult({ state: 'done', receipts: [], failures: [] })
      setProgress(100)
      setView('progress')
      return
    }

    const fallbackPlans = defaultPlans.map(plan => ({
      ...plan,
      source: 'history-demo',
    }))
    const normalized = normalizeBackendPlans(fallbackPlans, item?.title || '历史方案')
    setPlans(normalized)
    setSelectedPlan(normalized[0])
    setExecResult({ state: 'done', receipts: [], failures: [] })
    setProgress(100)
    setView('progress')
  }

  const handleClearHistory = async () => {
    setHistoryRecords([])
    markLocalPlanHistoryCleared()
    try {
      await fetchWithTimeout(`${API_BASE}/api/history`, { method: 'DELETE' })
    } catch (_error) {
      // 本地已清空，后端不可用时忽略。
    }
  }

  // 首页直接输入提交，自动调用API并跳转
  const handleHomeInputSubmit = async (userText) => {
    if (!userText.trim()) return

    setMessages(prev => [...prev, { role: 'user', text: userText }])
    setInput('')
    await requestPlan(userText, { returnToChatOnError: true })
  }

  const handleReset = () => {
    setView('notes')
    setPlans([])
    setSelectedPlan(null)
    setExecResult(null)
    setImPayload(null)
    setMessages([
      { role: 'agent', text: '你好，我是你的本地生活助手。告诉我你今天想怎么安排？' }
    ])
    setProgress(0)
  }

  return (
    <div style={styles.container}>
      {/* 登录页 */}
      {view === 'login' && (
        <LoginPage onLogin={() => setView('notes')} />
      )}

      {/* 默认首页：笔记流 */}
      {view === 'notes' && (
        <NotesHome
          onOpenNote={handleOpenNote}
          onOpenPlanning={handleOpenPlanningPage}
          onNavChange={(navId) => {
            if (navId === 'home') handleOpenPlanningPage()
            if (navId === 'user') setView('user')
            if (navId === 'chat') { setPrevView('notes'); setView('messages') }
          }}
        />
      )}

      {/* 消息列表页 */}
      {view === 'messages' && (
        <MessageList
          onBack={() => setView(prevView)}
          onOpenChat={(msg) => setView('chat')}
        />
      )}

      {/* 智能规划页（原首页） */}
      {view === 'home' && (
        <PlanningPage
          onVoiceStart={() => setView('voice')}
          onSelectAction={handleQuickAction}
          onInputSubmit={handleHomeInputSubmit}
          prefillText={planningPrefill}
          historyRecords={historyRecords}
          onSelectHistory={handleHistorySelect}
          onClearHistory={handleClearHistory}
          onNavChange={(navId) => {
            if (navId === 'notes') setView('notes')
            if (navId === 'chat') { setPrevView('home'); setView('messages') }
            if (navId === 'user') setView('user')
          }}
        />
      )}

      {/* 语音输入 */}
      {view === 'voice' && (
        <VoiceInput
          onConfirm={(text) => handleHomeInputSubmit(text || categoryPrompts['家庭出游'])}
          onCancel={() => setView('home')}
        />
      )}

      {view === 'noteDetail' && (
        <NoteDetail
          note={selectedNote}
          onBack={() => setView('notes')}
          onSmartPlan={handleSmartPlanFromNote}
          onSendInvite={() => { setPrevView('noteDetail'); setView('messages') }}
        />
      )}

      {/* 聊天页面 */}
      {view === 'chat' && (
        <div style={styles.chatContainer}>
          {/* 聊天 Header */}
          <div style={styles.chatHeader}>
            <button
              style={styles.headerButton}
              onClick={() => setView('messages')}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0,0,0,0.05)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            >
              <Icon name="ArrowLeft" size={22} color="#1a1918" />
            </button>
            <h2 style={styles.headerTitle}>智能对话</h2>
            <button
              style={styles.headerButton}
              onClick={() => setView('user')}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0,0,0,0.05)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            >
              <Icon name="User" size={22} color="#1a1918" />
            </button>
          </div>

          {/* 消息区域 */}
          <div style={styles.chatBox} ref={scrollRef}>
            {messages.map((m, i) => (
              <ChatBubble key={i} role={m.role} text={m.text} />
            ))}
            {loading && (
              <div style={styles.thinkingBubble}>
                <span style={styles.dot} />
                <span style={{ ...styles.dot, animationDelay: '0.15s' }} />
                <span style={{ ...styles.dot, animationDelay: '0.3s' }} />
                <span style={styles.thinkingText}>{loadingText}</span>
              </div>
            )}
          </div>

          {/* 输入区域 */}
          <div style={styles.inputArea}>
            <Input
              value={input}
              onChange={setInput}
              onKeyPress={e => e.key === 'Enter' && sendMessage()}
              placeholder="说点什么，比如：下午带老婆孩子出去玩"
              containerStyle={{ flex: 1 }}
            />
            <Button
              variant="primary"
              size="md"
              onClick={sendMessage}
              disabled={!input.trim()}
              icon={<Icon name="Send01" size={16} color="white" />}
              style={{ marginLeft: 8, padding: '0 16px' }}
            >
              发送
            </Button>
          </div>
        </div>
      )}

      {/* 方案对比 */}
      {view === 'compare' && plans.length > 0 && (
        <PlanCompare
          plans={plans}
          source={planSource}
          onSelectPlan={handleSelectPlan}
          onBack={() => setView('home')}
        />
      )}

      {/* 方案详情 */}
      {view === 'detail' && selectedPlan && (
        <PlanDetail
          plan={selectedPlan}
          onBack={() => setView('compare')}
          onBook={handleBook}
          onModify={() => setView('modify')}
          onShare={() => setShowShare(true)}
          onFindBuddy={() => {
            const cardImage = generatePlanCard(selectedPlan)
            const draft = {
              theme: selectedPlan?.theme || '我的行程',
              timeline: selectedPlan?.timeline || [],
              title: `找搭子：${selectedPlan?.theme || '一起去玩'}`,
              content: '',
              tags: ['找搭子'],
              spots: (selectedPlan?.timeline || []).map((n) => n.poi?.name).filter(Boolean),
              images: [cardImage],
            }
            setNoteDraft(draft)
            setView('noteEditor')
          }}
        />
      )}

      {/* 执行进度（含结果操作） */}
      {view === 'progress' && (
        <ExecutionProgress
          progress={progress}
          plan={selectedPlan}
          result={execResult}
          onComplete={() => {/* 已在页面内展示结果 */}}
          onCancel={() => setView('detail')}
          onModify={() => setView('modify')}
          onShare={() => setShowShare(true)}
          onShareToNotes={handleShareToNotes}
          onReset={handleReset}
        />
      )}

      {/* 修改行程 */}
      {view === 'modify' && selectedPlan && (
        <>
          <ModifyPanel
            plan={selectedPlan}
            receipts={execResult?.receipts || []}
            allPlans={plans}
            onBack={() => setView('progress')}
            onModify={handleModify}
          />
          {loading && (
            <div style={styles.overlay}>
              <div style={styles.overlayContent}>
                <span style={styles.spinner} />
                <p style={styles.overlayText}>{loadingText}</p>
              </div>
            </div>
          )}
        </>
      )}

      {/* 笔记编辑器 */}
      {view === 'noteEditor' && (
        <NoteEditor
          key={noteDraft?.id || 'new'}
          draft={noteDraft || {}}
          onBack={() => setView('notes')}
          onPublish={() => {
            setView('notes')
            setNoteDraft(null)
          }}
        />
      )}

      {/* 我的行程 */}
      {view === 'myTrips' && (
        <MyTripsPage
          trips={savedTrips}
          mockTrips={buildMockTripsFromNotes(noteItems)}
          onBack={() => setView('user')}
          onViewTrip={(trip) => {
            setSelectedPlan(trip.plan)
            setExecResult(trip.exec_result || trip.execResult)
            setImPayload(trip.im_payload || trip.imPayload)
            setView('progress')
          }}
          onGenAINote={(trip) => {
            const draft = {
              id: `trip-${trip.id}`,
              title: trip.title || '我的行程',
              author: '旅行达人小王',
              avatar: '👩🏻',
              area: trip.plan?.timeline?.[0]?.poi?.district || '北京',
              badge: '我的行程',
              coverGradient: 'linear-gradient(135deg, #ffb000 0%, #ff8c1a 100%)',
              coverTitle: trip.title || '行程',
              content: (trip.plan?.timeline || []).map(n => `${n.start_time}–${n.end_time} ${n.poi?.name}（${n.poi?.category_l2 || ''}）`).join('\n'),
              images: [],
              spots: (trip.plan?.timeline || []).map(n => n.poi?.name).filter(Boolean),
              tags: ['我去过', '真实行程'],
              theme: trip.plan?.theme || '',
              timeline: trip.plan?.timeline || [],
            }
            setNoteDraft(draft)
            setView('noteEditor')
          }}
          onEditNote={(trip) => {
            const note = trip.noteData
            const draft = {
              id: note.id,
              title: note.title,
              content: (note.details || []).join('\n'),
              images: (note.galleryImages || []).slice(0, 3),
              tags: note.tags || [],
              spots: note.spots || [],
              area: note.area || '北京',
              badge: note.badge || '笔记',
              coverGradient: note.coverGradient || 'linear-gradient(135deg, #a8e6cf 0%, #88d8b0 100%)',
              coverTitle: note.coverTitle || '我的笔记',
              author: note.author,
              avatar: note.avatar,
              timeline: (note.spots || []).map((spot, i) => ({
                start_time: `${9 + i * 3}:00`,
                end_time: `${11 + i * 3}:30`,
                poi: { name: spot, category_l2: (note.tags || [])[i] || '休闲' },
              })),
            }
            setNoteDraft(draft)
            setView('noteEditor')
          }}
        />
      )}

      {/* 个人中心 */}
      {view === 'user' && (
        <UserCenter onNavigate={setView} tripCount={savedTrips.length} />
      )}

      {/* 消息通知 */}
      {view === 'notifications' && (
        <NotificationPage onBack={() => setView('user')} />
      )}

      {/* 我的笔记 */}
      {view === 'myNotes' && (
        <MyNotes
          onBack={() => setView('user')}
          onEditNote={(draft) => {
            setNoteDraft(draft)
            setView('noteEditor')
          }}
        />
      )}

      {/* 分享卡片 */}
      {showShare && selectedPlan && (
        <ShareCard plan={selectedPlan} onClose={() => setShowShare(false)} />
      )}

      {loading && (view === 'home' || view === 'voice' || view === 'chat' || view === 'noteDetail') && (
        <div style={styles.pipelineOverlay}>
          {replicateMode ? (
            <div style={styles.replicateCard}>
              <span style={styles.replicateSpinner} />
              <div style={styles.replicateText}>{loadingText || '正在为你复刻行程...'}</div>
            </div>
          ) : (
            <div style={styles.pipelineCard}>
              {/* 顶部可爱图标 */}
              <div style={styles.pipelineIconRow}>
                <span style={{ fontSize: 10, color: '#ffb800' }}>✦</span>
                <span style={{ fontSize: 40 }}>🪐</span>
                <span style={{ fontSize: 10, color: '#ffb800' }}>✦</span>
              </div>

              {/* 标题 */}
              <div style={styles.pipelineTitle}>正在为你智能规划</div>

              {/* 进度条 */}
              <div style={styles.pipelineProgressRow}>
                <span style={styles.pipelineProgressLabel}>进度 {currentPipelineStepNumber}/{PLAN_PIPELINE_STEPS.length}</span>
                <div style={styles.pipelineProgressTrack}>
                  <div style={{ ...styles.pipelineProgressFill, width: `${pipelineProgressPercent}%` }} />
                </div>
              </div>

              {/* 副标题 */}
              <div style={styles.pipelineSubtitle}>
                结合真实评价、热度与路线顺路度，为你筛选更适合的方案
              </div>

              {/* 步骤列表 */}
              <div style={styles.pipelineTaskList}>
                {PLAN_PIPELINE_STEPS.map((step, index) => {
                  const status = getPipelineTaskStatus(index)
                  const isActive = status === 'active'
                  return (
                    <div
                      key={step.id}
                      style={{
                        ...styles.pipelineTaskItem,
                        ...(isActive ? styles.pipelineTaskItemActive : null),
                      }}
                    >
                      <span
                        style={{
                          ...styles.pipelineTaskDot,
                          ...(status === 'done' ? styles.pipelineTaskDotDone : null),
                          ...(isActive ? styles.pipelineTaskDotActive : null),
                        }}
                      >
                        {status === 'done' ? <Icon name="Check" size={12} color="#ffffff" strokeWidth={3} /> : null}
                      </span>
                      <span style={styles.pipelineTaskText}>
                        <span style={styles.pipelineTaskTitle}>{step.title}</span>
                        <span style={styles.pipelineTaskDetail}>{step.subtitle}</span>
                      </span>
                      {isActive && (
                        <span style={styles.pipelineTaskStatusActive}>进行中</span>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* 小贴士 */}
              <div style={styles.pipelineTip}>
                <span style={{ marginRight: 6 }}>💡</span>
                小贴士：高峰时段将为你错峰安排，玩得更舒心
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const styles = {
  container: {
    width: '100%',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", Roboto, sans-serif',
    background: '#f5f5f5',
    overflowX: 'hidden',
  },
  chatContainer: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    background: '#f5f5f5',
  },
  chatHeader: {
    padding: '14px 16px',
    background: '#ffffff',
    borderBottom: '1px solid #f0f0f0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'sticky',
    top: 0,
    zIndex: 20,
  },
  headerButton: {
    width: 40,
    height: 40,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    padding: 0,
    borderRadius: '50%',
    transition: 'background 150ms ease',
    flexShrink: 0,
  },
  headerTitle: {
    flex: 1,
    margin: 0,
    fontSize: 17,
    fontWeight: 600,
    color: '#1a1918',
    textAlign: 'center',
  },
  chatBox: {
    flex: 1,
    overflowY: 'auto',
    padding: '16px 16px 80px',
    width: '100%',
    width: '100%',
    boxSizing: 'border-box',
    scrollbarWidth: 'none',
  },
  thinkingBubble: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 16px',
    background: '#ffffff',
    borderRadius: 18,
    alignSelf: 'flex-start',
    marginBottom: 12,
    boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
    border: '1px solid #f0f0f0',
  },
  dot: {
    width: 6,
    height: 6,
    background: '#fb8500',
    borderRadius: '50%',
    animation: 'bounce 1.2s infinite ease-in-out',
    flexShrink: 0,
  },
  thinkingText: {
    fontSize: 13,
    color: '#999999',
    marginLeft: 6,
  },
  inputArea: {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    maxWidth: 560,
    margin: '0 auto',
    padding: '12px 16px 20px',
    background: '#ffffff',
    borderTop: '1px solid #f0f0f0',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    boxSizing: 'border-box',
    zIndex: 20,
    boxShadow: '0 -2px 8px rgba(0,0,0,0.04)',
  },
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0,0,0,0.25)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  overlayContent: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 12,
    background: '#ffffff',
    padding: '24px 32px',
    borderRadius: 16,
    boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
  },
  spinner: {
    display: 'inline-block',
    width: 32,
    height: 32,
    border: '3px solid rgba(251,133,0,0.2)',
    borderTopColor: '#fb8500',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  overlayText: {
    fontSize: 14,
    color: '#1a1918',
    margin: 0,
  },
  pipelineOverlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 180,
    background: 'rgba(0, 0, 0, 0.4)',
    backdropFilter: 'blur(6px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  pipelineCard: {
    width: '100%',
    maxWidth: 360,
    maxHeight: 'calc(100vh - 48px)',
    overflowY: 'auto',
    borderRadius: 24,
    background: '#ffffff',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.2)',
    padding: '24px 20px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
  },
  pipelineIconRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  pipelineHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  pipelineHeaderText: {
    minWidth: 0,
    flex: 1,
  },
  pipelineTitle: {
    fontSize: 20,
    fontWeight: 900,
    color: '#1a1a1a',
    marginBottom: 12,
  },
  pipelineProgressRow: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  pipelineProgressLabel: {
    fontSize: 13,
    fontWeight: 700,
    color: '#666',
    whiteSpace: 'nowrap',
  },
  pipelineMeta: {
    marginTop: 4,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    color: '#8a6d31',
    fontSize: 12,
    fontWeight: 800,
  },
  pipelineMetaDivider: {
    color: '#d0a04a',
  },
  pipelineProgressTrack: {
    flex: 1,
    height: 8,
    borderRadius: 999,
    background: '#fff0cf',
    overflow: 'hidden',
  },
  pipelineProgressFill: {
    height: '100%',
    minWidth: 8,
    borderRadius: 999,
    background: 'linear-gradient(90deg, #fb8500 0%, #ffbe0b 100%)',
    transition: 'width 300ms ease',
  },
  pipelineSubtitle: {
    width: '100%',
    fontSize: 12,
    color: '#999',
    lineHeight: 1.5,
    marginBottom: 16,
    textAlign: 'center',
  },
  pipelineText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6b5b45',
    lineHeight: 1.5,
  },
  pipelineSteps: {
    marginTop: 14,
    padding: '8px 12px',
    borderRadius: 10,
    background: '#fff5df',
    color: '#d97700',
    fontSize: 12,
    fontWeight: 700,
    lineHeight: 1.5,
  },
  pipelineTaskList: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    textAlign: 'left',
  },
  pipelineTaskItem: {
    display: 'grid',
    gridTemplateColumns: '22px minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    padding: '10px 12px',
    borderRadius: 12,
    background: '#fafafa',
    color: '#6f5a32',
    fontSize: 12,
    lineHeight: 1.35,
  },
  pipelineTaskItemActive: {
    background: '#fff7e3',
    boxShadow: 'inset 0 0 0 1.5px rgba(251,133,0,0.2)',
  },
  pipelineTaskDot: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    border: '2px solid #e0e0e0',
    background: '#ffffff',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pipelineTaskDotActive: {
    borderColor: '#fb8500',
    background: '#fb8500',
    boxShadow: '0 0 0 4px rgba(251,133,0,0.12)',
    animation: 'pulse 1.2s ease-in-out infinite',
  },
  pipelineTaskDotDone: {
    borderColor: '#27ae60',
    background: '#27ae60',
  },
  pipelineTaskText: {
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
  },
  pipelineTaskTitle: {
    color: '#1a1a1a',
    fontSize: 14,
    fontWeight: 800,
  },
  pipelineTaskDetail: {
    color: '#aaa',
    fontSize: 11,
    fontWeight: 500,
  },
  pipelineTaskStatus: {
    justifySelf: 'end',
    padding: '3px 8px',
    borderRadius: 999,
    background: '#f0f0f0',
    color: '#999',
    fontSize: 11,
    fontWeight: 700,
    whiteSpace: 'nowrap',
  },
  pipelineTaskStatusActive: {
    background: '#fff0e0',
    color: '#fb8500',
    padding: '3px 8px',
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 700,
  },
  pipelineTaskStatusDone: {
    background: '#eaf8ef',
    color: '#229954',
  },
  pipelineTip: {
    width: '100%',
    marginTop: 14,
    padding: '10px 12px',
    borderRadius: 10,
    background: '#fafafa',
    color: '#999',
    fontSize: 12,
    fontWeight: 500,
    lineHeight: 1.5,
    display: 'flex',
    alignItems: 'center',
    textAlign: 'left',
  },
  pipelineHint: {
    marginTop: 12,
    padding: '9px 10px',
    borderRadius: 10,
    background: '#fffaf0',
    color: '#7d6539',
    fontSize: 12,
    fontWeight: 650,
    lineHeight: 1.45,
    overflowWrap: 'anywhere',
  },
  replicateCard: {
    background: '#ffffff',
    borderRadius: 24,
    padding: '36px 40px',
    boxShadow: '0 20px 50px rgba(0,0,0,0.12)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
    minWidth: 220,
  },
  replicateSpinner: {
    display: 'inline-block',
    width: 36,
    height: 36,
    border: '3px solid rgba(251,133,0,0.15)',
    borderTopColor: '#fb8500',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  replicateText: {
    fontSize: 15,
    fontWeight: 700,
    color: '#4a3f35',
    whiteSpace: 'nowrap',
  },
}
