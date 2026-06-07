import React, { useEffect, useMemo, useState } from 'react'
import { Icon } from '../theme.jsx'

const sampleText = '我想找一家适合家庭聚餐的火锅店，4个人，今晚6点左右去。'
const chips = [
  { icon: 'users', text: '家庭聚餐' },
  { icon: 'user', text: '4人' },
  { icon: 'clock', text: '今晚6点' },
  { icon: 'soup', text: '火锅' },
]
const examples = ['找个人均150的日料', '适合约会的西餐厅']

export default function VoiceInput({ onConfirm, onCancel }) {
  const [isRecording, setIsRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [recognizedText, setRecognizedText] = useState(sampleText)

  useEffect(() => {
    if (!isRecording) return undefined
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [isRecording])

  const title = isRecording ? '正在聆听...' : '点击开始说话'
  const bars = useMemo(() => [22, 39, 26], [])

  const handlePrimary = () => {
    onConfirm?.((recognizedText || sampleText).trim())
  }

  const handleRecordToggle = () => {
    setIsRecording((value) => !value)
    if (!isRecording) setSeconds(0)
  }

  return (
    <div style={styles.screen}>
      <header style={styles.header}>
        <button style={styles.iconButton} onClick={onCancel} aria-label="返回">
          <Icon name="arrowLeft" size={34} color="#111111" strokeWidth={2.1} />
        </button>
        <h1 style={styles.headerTitle}>语音输入</h1>
        <button style={styles.iconButton} onClick={onCancel} aria-label="关闭">
          <Icon name="x" size={34} color="#111111" strokeWidth={2.1} />
        </button>
      </header>

      <main style={styles.content}>
        <button
          style={{ ...styles.micStage, ...(isRecording ? styles.micStageActive : {}) }}
          onClick={handleRecordToggle}
          aria-label={isRecording ? '停止录音' : '开始录音'}
        >
          <span style={styles.outerWave} />
          <span style={styles.midWave} />
          <span style={styles.micCircle}>
            <Icon name="microphone" size={92} color="#ffffff" strokeWidth={2.2} />
          </span>
        </button>

        <div style={styles.voiceTitle}>{title}</div>
        <div style={styles.waveBars}>
          {bars.map((height, index) => (
            <span
              key={height}
              style={{
                ...styles.waveBar,
                height,
                animationDelay: `${index * 0.12}s`,
                ...(isRecording ? styles.waveBarActive : {}),
              }}
            />
          ))}
        </div>
        {isRecording && <div style={styles.timer}>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</div>}

        <section style={styles.resultPanel}>
          <h2 style={styles.panelTitle}>语音识别结果</h2>
          <textarea
            style={styles.textBox}
            value={recognizedText}
            onChange={(event) => setRecognizedText(event.target.value)}
          />
          <h3 style={styles.subTitle}>关键信息提取</h3>
          <div style={styles.chipGrid}>
            {chips.map((chip) => (
              <span key={chip.text} style={styles.infoChip}>
                <Icon name={chip.icon} size={19} color="#ef8f00" />
                {chip.text}
              </span>
            ))}
          </div>
        </section>

        <section style={styles.examplePanel}>
          <h2 style={styles.panelTitle}>您可以这样说：</h2>
          <div style={styles.exampleGrid}>
            {examples.map((item) => (
              <button
                key={item}
                style={styles.exampleChip}
                onClick={() => setRecognizedText(item)}
              >
                <Icon name="microphone" size={17} color="#ef8f00" />
                {item}
              </button>
            ))}
          </div>
        </section>
      </main>

      <footer style={styles.footer}>
        <button
          style={styles.secondaryButton}
          onClick={() => {
            setRecognizedText('')
            setSeconds(0)
            setIsRecording(true)
          }}
        >
          <Icon name="rotateCcw" size={28} color="#e98400" />
          重新输入
        </button>
        <button style={styles.primaryButton} onClick={handlePrimary}>
          <Icon name="search" size={31} color="#ffffff" />
          确认搜索
        </button>
      </footer>
    </div>
  )
}

const styles = {
  screen: {
    minHeight: '100vh',
    width: "100%",
    
    background: 'linear-gradient(180deg, #ffc107 0%, #fff1c4 44%, #fff7db 100%)',
    color: '#21160b',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    overflow: 'hidden',
  },
  header: {
    height: 86,
    padding: '23px 27px 0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0,
  },
  iconButton: {
    width: 44,
    height: 44,
    border: 'none',
    background: 'transparent',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    cursor: 'pointer',
  },
  headerTitle: {
    margin: 0,
    fontSize: 27,
    fontWeight: 900,
    letterSpacing: 0,
  },
  content: {
    flex: 1,
    padding: '38px 29px 164px',
    overflowY: 'auto',
  },
  micStage: {
    width: 284,
    height: 284,
    borderRadius: '50%',
    margin: '0 auto 24px',
    border: 'none',
    background: 'rgba(255, 186, 28, 0.15)',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  micStageActive: {
    animation: 'pulse 1.5s ease-in-out infinite',
  },
  outerWave: {
    position: 'absolute',
    inset: 0,
    borderRadius: '50%',
    border: '18px solid rgba(255, 181, 0, 0.15)',
  },
  midWave: {
    position: 'absolute',
    inset: 55,
    borderRadius: '50%',
    background: 'rgba(255, 177, 0, 0.22)',
  },
  micCircle: {
    position: 'relative',
    width: 194,
    height: 194,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ffb400 0%, #ff9c00 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 28px 60px rgba(230, 143, 0, 0.28)',
  },
  voiceTitle: {
    textAlign: 'center',
    fontSize: 29,
    fontWeight: 900,
    marginBottom: 20,
  },
  waveBars: {
    height: 38,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 20,
  },
  waveBar: {
    display: 'block',
    width: 8,
    borderRadius: 8,
    background: '#f6a100',
  },
  waveBarActive: {
    animation: 'pulse 0.8s ease-in-out infinite',
  },
  timer: {
    textAlign: 'center',
    color: '#a96b00',
    fontSize: 17,
    fontWeight: 700,
    marginTop: -6,
    marginBottom: 14,
  },
  resultPanel: {
    border: '1.5px solid #f5a000',
    borderRadius: 16,
    padding: '22px 22px 23px',
    marginBottom: 20,
    background: 'rgba(255, 252, 240, 0.48)',
  },
  panelTitle: {
    margin: 0,
    color: '#e98400',
    fontSize: 18,
    fontWeight: 900,
  },
  textBox: {
    display: 'block',
    width: '100%',
    height: 116,
    margin: '18px 0',
    border: 'none',
    outline: 'none',
    resize: 'none',
    borderRadius: 14,
    background: 'rgba(255,255,255,0.78)',
    color: '#231815',
    fontSize: 17,
    lineHeight: 1.75,
    padding: '17px 18px',
  },
  subTitle: {
    margin: '0 0 12px',
    color: '#e98400',
    fontSize: 17,
    fontWeight: 900,
  },
  chipGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 12,
  },
  infoChip: {
    minHeight: 53,
    border: '1.5px solid #f5a000',
    borderRadius: 13,
    color: '#e98400',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '0 14px',
    fontSize: 16,
    fontWeight: 800,
    background: 'rgba(255, 246, 219, 0.7)',
  },
  examplePanel: {
    border: '1.5px solid #f5a000',
    borderRadius: 16,
    padding: '22px',
    background: 'rgba(255, 252, 240, 0.42)',
  },
  exampleGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 22,
    marginTop: 18,
  },
  exampleChip: {
    height: 48,
    borderRadius: 13,
    border: '1.5px solid #f5a000',
    background: 'rgba(255, 250, 236, 0.48)',
    color: '#e98400',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    fontSize: 16,
    fontWeight: 800,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  footer: {
    position: 'fixed',
    left: '50%',
    bottom: 26,
    transform: 'translateX(-50%)',
    width: 'calc(100% - 60px)',
    maxWidth: 500,
    display: 'grid',
    gridTemplateColumns: '1fr 1.28fr',
    gap: 10,
    zIndex: 20,
  },
  secondaryButton: {
    height: 76,
    borderRadius: 18,
    border: '1.5px solid #ef9c00',
    background: 'rgba(255,255,255,0.46)',
    color: '#e98400',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    fontSize: 21,
    fontWeight: 800,
    cursor: 'pointer',
  },
  primaryButton: {
    height: 76,
    borderRadius: 18,
    border: 'none',
    background: 'linear-gradient(135deg, #ffb000 0%, #ff9700 100%)',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    fontSize: 21,
    fontWeight: 900,
    cursor: 'pointer',
    boxShadow: '0 12px 24px rgba(245, 151, 0, 0.24)',
  },
}
