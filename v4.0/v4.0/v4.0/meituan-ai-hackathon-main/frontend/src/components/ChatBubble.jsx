import React, { useState } from 'react'
import { theme, Icon } from '../theme.jsx'

export default function ChatBubble({ role, text, onClick }) {
  const isUser = role === 'user'
  const [pressed, setPressed] = useState(false)

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        marginBottom: 12,
        animation: 'fadeIn 0.2s ease',
      }}
    >
      {/* Agent 头像 */}
      {!isUser && (
        <div style={styles.avatarWrap}>
          <div style={styles.avatar}>
            <Icon name="Compass" size={16} color="#fb8500" />
          </div>
        </div>
      )}

      {/* 气泡 */}
      <div
        onClick={onClick}
        style={{
          ...styles.bubble,
          ...(isUser ? styles.bubbleUser : styles.bubbleAgent),
          ...(pressed ? (isUser ? styles.bubbleUserPressed : styles.bubbleAgentPressed) : {}),
        }}
        onMouseDown={() => setPressed(true)}
        onMouseUp={() => setPressed(false)}
        onMouseLeave={() => setPressed(false)}
      >
        {text}
      </div>

      {/* 用户头像 */}
      {isUser && (
        <div style={styles.avatarWrap}>
          <div style={styles.avatarUser}>
            <Icon name="User" size={16} color="#ffffff" />
          </div>
        </div>
      )}
    </div>
  )
}

const styles = {
  avatarWrap: {
    marginRight: 8,
    marginLeft: 8,
    display: 'flex',
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: '#fff5e6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarUser: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #fb8500 0%, #fc8601 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    maxWidth: '75%',
    padding: '10px 14px',
    fontSize: 14,
    lineHeight: 1.6,
    wordBreak: 'break-word',
    transition: 'all 150ms ease',
    cursor: 'pointer',
    userSelect: 'none',
  },
  bubbleUser: {
    background: 'linear-gradient(135deg, #fb8500 0%, #fc8601 100%)',
    color: '#ffffff',
    borderRadius: '18px 18px 4px 18px',
    boxShadow: '0 2px 8px rgba(251,133,0,0.2)',
  },
  bubbleAgent: {
    background: '#ffffff',
    color: '#1a1918',
    borderRadius: '18px 18px 18px 4px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
    border: '1px solid #f0f0f0',
  },
  bubbleUserPressed: {
    transform: 'scale(0.98)',
    boxShadow: '0 1px 4px rgba(251,133,0,0.15)',
  },
  bubbleAgentPressed: {
    transform: 'scale(0.98)',
    background: '#fafafa',
  },
}