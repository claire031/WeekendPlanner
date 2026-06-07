import React, { useState } from 'react'
import { Icon } from '../theme.jsx'

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    setError('')

    if (!username.trim() || !password.trim()) {
      setError('请输入用户名和密码')
      return
    }

    setLoading(true)

    // 模拟登录校验（写死账号）
    setTimeout(() => {
      if (username.trim() === 'admin' && password.trim() === '123456') {
        onLogin?.()
      } else {
        setError('用户名或密码错误')
        setLoading(false)
      }
    }, 600)
  }

  return (
    <div style={styles.screen}>
      {/* 顶部装饰背景 */}
      <div style={styles.heroBackground}>
        <div style={styles.heroContent}>
          <div style={styles.logoOrb}>🪐</div>
          <h1 style={styles.heroTitle}>AI 本地生活助手</h1>
          <p style={styles.heroSubtitle}>智能规划 · 笔记分享 · 找搭子</p>
        </div>
      </div>

      {/* 登录表单卡片 */}
      <div style={styles.card}>
        <h2 style={styles.cardTitle}>欢迎登录</h2>
        <p style={styles.cardHint}>演示账号：admin / 123456</p>

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.inputLabel}>
              <Icon name="user" size={14} color="#999" />
              用户名
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="请输入用户名"
              style={styles.input}
              autoFocus
            />
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.inputLabel}>
              <Icon name="lock" size={14} color="#999" />
              密码
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入密码"
              style={styles.input}
            />
          </div>

          {error && (
            <div style={styles.errorMsg}>{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              ...styles.submitBtn,
              ...(loading ? styles.submitBtnDisabled : {}),
            }}
          >
            {loading ? (
              <span style={styles.spinner} />
            ) : (
              <>
                <Icon name="arrowRight" size={16} color="#fff" />
                立即登录
              </>
            )}
          </button>
        </form>

        <div style={styles.footer}>
          <span style={styles.footerText}>美团 AI Hackathon 演示项目</span>
        </div>
      </div>
    </div>
  )
}

const styles = {
  screen: {
    minHeight: '100vh',
    width: '100%',
    background: '#f5f5f5',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  heroBackground: {
    background: 'linear-gradient(180deg, #ffb800 0%, #ffc940 60%, #fff3d6 100%)',
    padding: '48px 24px 64px',
    position: 'relative',
    overflow: 'hidden',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 10,
    textAlign: 'center',
  },
  logoOrb: {
    width: 72,
    height: 72,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ffffff 0%, #fff5d6 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 36,
    boxShadow: '0 8px 24px rgba(255,140,0,0.25)',
    marginBottom: 4,
  },
  heroTitle: {
    margin: 0,
    fontSize: 22,
    fontWeight: 900,
    color: '#1a1a1a',
    letterSpacing: 1,
  },
  heroSubtitle: {
    margin: 0,
    fontSize: 13,
    color: '#8a6d31',
    fontWeight: 600,
  },
  card: {
    marginTop: -32,
    marginLeft: 16,
    marginRight: 16,
    marginBottom: 32,
    background: '#ffffff',
    borderRadius: 24,
    padding: '28px 22px',
    boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
    display: 'flex',
    flexDirection: 'column',
    gap: 18,
    zIndex: 2,
  },
  cardTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 900,
    color: '#1a1918',
    textAlign: 'center',
  },
  cardHint: {
    margin: 0,
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    background: '#fafafa',
    padding: '6px 10px',
    borderRadius: 10,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: 700,
    color: '#666',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  input: {
    height: 46,
    borderRadius: 12,
    border: '1.5px solid #e8e8e8',
    padding: '0 14px',
    fontSize: 15,
    color: '#1a1918',
    background: '#fafafa',
    outline: 'none',
    transition: 'border-color 200ms ease',
    boxSizing: 'border-box',
    width: '100%',
  },
  errorMsg: {
    fontSize: 12,
    color: '#ff4d4f',
    fontWeight: 600,
    textAlign: 'center',
    padding: '6px 0',
  },
  submitBtn: {
    height: 48,
    borderRadius: 16,
    border: 'none',
    background: 'linear-gradient(135deg, #ff8800 0%, #ff6600 100%)',
    color: '#ffffff',
    fontSize: 15,
    fontWeight: 900,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: '0 4px 14px rgba(255,100,0,0.3)',
    marginTop: 4,
  },
  submitBtnDisabled: {
    opacity: 0.7,
    cursor: 'not-allowed',
  },
  spinner: {
    display: 'inline-block',
    width: 18,
    height: 18,
    border: '2px solid rgba(255,255,255,0.4)',
    borderTopColor: '#ffffff',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  footer: {
    marginTop: 8,
    textAlign: 'center',
  },
  footerText: {
    fontSize: 11,
    color: '#bbb',
    fontWeight: 500,
  },
}
