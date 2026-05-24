import React from 'react'

export default function ChatBubble({ role, text }) {
  const isUser = role === 'user'
  return (
    <div style={{ display: 'flex', justifyContent: isUser ? 'flex-end' : 'flex-start', marginBottom: 12 }}>
      <div
        style={{
          maxWidth: '80%',
          padding: '10px 14px',
          borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
          background: isUser ? '#ff6600' : '#fff',
          color: isUser ? '#fff' : '#333',
          fontSize: 14,
          lineHeight: 1.5,
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
          wordBreak: 'break-word',
        }}
      >
        {text}
      </div>
    </div>
  )
}
