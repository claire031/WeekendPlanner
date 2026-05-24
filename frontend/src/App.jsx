import React, { useState, useRef, useEffect } from 'react'
import ChatBubble from './components/ChatBubble'
import PlanCard from './components/PlanCard'
import ConfirmPanel from './components/ConfirmPanel'
import ResultCard from './components/ResultCard'
import ModifyPanel from './components/ModifyPanel'

const API_BASE = ''

export default function App() {
  const [view, setView] = useState('chat') // chat | plans | confirm | result | modify
  const [messages, setMessages] = useState([
    { role: 'agent', text: '你好，我是你的本地出行助手。告诉我今天下午想怎么安排？' }
  ])
  const [input, setInput] = useState('')
  const [plans, setPlans] = useState([])
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [execResult, setExecResult] = useState(null)
  const [imPayload, setImPayload] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingText, setLoadingText] = useState('')
  const scrollRef = useRef(null)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  const sendMessage = async () => {
    if (!input.trim()) return
    const userText = input.trim()
    setMessages(prev => [...prev, { role: 'user', text: userText }])
    setInput('')
    setLoading(true)
    setLoadingText('AI 正在思考方案...')

    try {
      const res = await fetch(`${API_BASE}/api/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_input: userText })
      })
      const data = await res.json()
      setLoading(false)
      setLoadingText('')

      if (data.state === 'awaiting_confirm' && data.plans) {
        setPlans(data.plans)
        setMessages(prev => [...prev, {
          role: 'agent',
          text: `已为您生成 ${data.plans.length} 套方案，请点击卡片查看详情。`,
          type: 'plan_intro'
        }])
        setView('plans')
      } else {
        setMessages(prev => [...prev, { role: 'agent', text: data.message || '出错了，请重试' }])
      }
    } catch (e) {
      setLoading(false)
      setLoadingText('')
      setMessages(prev => [...prev, { role: 'agent', text: '网络错误，请稍后重试' }])
    }
  }

  const handleSelectPlan = (plan) => {
    setSelectedPlan(plan)
    setView('confirm')
  }

  const handleExecute = async () => {
    if (!selectedPlan) return
    setLoading(true)
    setLoadingText('正在为您预订...')
    try {
      const res = await fetch(`${API_BASE}/api/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_id: selectedPlan.plan_id })
      })
      const data = await res.json()
      setExecResult(data)
      setImPayload(data.im_payload)
      setLoading(false)
      setLoadingText('')

      if (data.state === 'done') {
        setView('result')
      } else if (data.state === 'fallback') {
        setMessages(prev => [...prev, {
          role: 'agent',
          text: `部分订单失败：${data.failures.map(f => f.reason).join('；')}`
        }])
        setView('result')
      } else {
        setMessages(prev => [...prev, { role: 'agent', text: data.message || '执行异常' }])
      }
    } catch (e) {
      setLoading(false)
      setLoadingText('')
      setMessages(prev => [...prev, { role: 'agent', text: '执行失败，请重试' }])
    }
  }

  const handleModify = async (modifyReq) => {
    setLoading(true)
    setLoadingText('正在调整方案...')
    try {
      const res = await fetch(`${API_BASE}/api/modify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modifyReq)
      })
      const data = await res.json()
      setExecResult(data)
      setImPayload(data.im_payload)
      setLoading(false)
      setLoadingText('')
      setView('result')
    } catch (e) {
      setLoading(false)
      setLoadingText('')
      alert('修改失败')
    }
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h2 style={styles.title}>本地出行助手</h2>
        {loading && (
          <div style={styles.loadingWrap}>
            <span style={styles.spinner} />
            <span style={styles.loadingText}>{loadingText}</span>
          </div>
        )}
      </header>

      {view === 'chat' && (
        <div style={styles.chatBox} ref={scrollRef}>
          {messages.map((m, i) => (
            <ChatBubble key={i} role={m.role} text={m.text} />
          ))}
          {loading && view === 'chat' && (
            <div style={styles.thinkingBubble}>
              <span style={styles.dot} />
              <span style={styles.dot} />
              <span style={styles.dot} />
              <span style={styles.thinkingText}>{loadingText}</span>
            </div>
          )}
          <div style={styles.inputArea}>
            <input
              style={styles.input}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendMessage()}
              placeholder="说点什么，比如：下午带老婆孩子出去玩"
            />
            <button style={styles.btn} onClick={sendMessage}>发送</button>
          </div>
        </div>
      )}

      {view === 'plans' && (
        <div style={styles.planBox}>
          <div style={styles.backRow}>
            <button style={styles.linkBtn} onClick={() => setView('chat')}>返回聊天</button>
          </div>
          <h3 style={styles.sectionTitle}>为您推荐以下方案</h3>
          <div style={styles.planGrid}>
            {plans.map((plan, idx) => (
              <PlanCard
                key={plan.plan_id}
                plan={plan}
                index={idx + 1}
                onSelect={() => handleSelectPlan(plan)}
              />
            ))}
          </div>
        </div>
      )}

      {view === 'confirm' && selectedPlan && (
        <>
          <ConfirmPanel
            plan={selectedPlan}
            onBack={() => setView('plans')}
            onConfirm={handleExecute}
          />
          {loading && <div style={styles.overlay}><div style={styles.overlayContent}><span style={styles.spinnerLarge} /><p style={styles.overlayText}>{loadingText}</p></div></div>}
        </>
      )}

      {view === 'result' && execResult && (
        <ResultCard
          result={execResult}
          payload={imPayload}
          onModify={() => setView('modify')}
          onReset={() => {
            setView('chat')
            setPlans([])
            setSelectedPlan(null)
            setExecResult(null)
            setImPayload(null)
            setMessages([
              { role: 'agent', text: '你好，我是你的本地出行助手。告诉我今天下午想怎么安排？' }
            ])
          }}
        />
      )}

      {view === 'modify' && selectedPlan && (
        <>
          <ModifyPanel
            plan={selectedPlan}
            receipts={execResult?.receipts || []}
            onBack={() => setView('result')}
            onModify={handleModify}
          />
          {loading && <div style={styles.overlay}><div style={styles.overlayContent}><span style={styles.spinnerLarge} /><p style={styles.overlayText}>{loadingText}</p></div></div>}
        </>
      )}
    </div>
  )
}

const styles = {
  container: {
    maxWidth: 720,
    margin: '0 auto',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    background: '#f5f5f5',
  },
  header: {
    padding: '12px 16px',
    background: '#fff',
    borderBottom: '1px solid #e5e5e5',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { margin: 0, fontSize: 18, color: '#333' },
  loadingWrap: { display: 'flex', alignItems: 'center', gap: 8 },
  loadingText: { fontSize: 13, color: '#ff6600' },
  spinner: {
    display: 'inline-block',
    width: 14,
    height: 14,
    border: '2px solid #ff6600',
    borderTopColor: 'transparent',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  thinkingBubble: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 14px',
    background: '#fff',
    borderRadius: 16,
    alignSelf: 'flex-start',
    marginBottom: 12,
    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
  },
  dot: {
    width: 6,
    height: 6,
    background: '#ff6600',
    borderRadius: '50%',
    animation: 'bounce 1.2s infinite ease-in-out',
  },
  thinkingText: { fontSize: 13, color: '#666', marginLeft: 4 },
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(255,255,255,0.85)',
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
  },
  spinnerLarge: {
    display: 'inline-block',
    width: 36,
    height: 36,
    border: '3px solid #ff6600',
    borderTopColor: 'transparent',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  overlayText: { fontSize: 15, color: '#333', margin: 0 },
  chatBox: {
    flex: 1,
    overflowY: 'auto',
    padding: 16,
    paddingBottom: 80,
  },
  inputArea: {
    position: 'fixed',
    bottom: 0,
    left: '50%',
    transform: 'translateX(-50%)',
    width: '100%',
    maxWidth: 720,
    padding: '10px 16px',
    background: '#fff',
    borderTop: '1px solid #e5e5e5',
    display: 'flex',
    gap: 8,
    boxSizing: 'border-box',
  },
  input: {
    flex: 1,
    padding: '10px 12px',
    borderRadius: 20,
    border: '1px solid #ddd',
    fontSize: 14,
    outline: 'none',
  },
  btn: {
    padding: '10px 18px',
    borderRadius: 20,
    border: 'none',
    background: '#ff6600',
    color: '#fff',
    fontSize: 14,
    cursor: 'pointer',
  },
  planBox: {
    flex: 1,
    overflowY: 'auto',
    padding: 16,
  },
  backRow: { marginBottom: 12 },
  linkBtn: {
    background: 'none',
    border: 'none',
    color: '#ff6600',
    cursor: 'pointer',
    fontSize: 14,
    padding: 0,
  },
  sectionTitle: { margin: '0 0 12px', fontSize: 16, color: '#333' },
  planGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
}
