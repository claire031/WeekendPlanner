import React, { useState } from 'react'
import { Icon } from '../theme.jsx'

const mockCategories = [
  { id: 'trip', title: '行程动态', count: 3, color: '#ff8800', icon: '🗺️', lastMsg: 'AI已为您生成新路线' },
  { id: 'buddy', title: '找搭子', count: 2, color: '#ff4d6a', icon: '🤝', lastMsg: '有人想加入你的行程' },
]

const mockMessages = [
  {
    id: 1,
    avatar: '🤖',
    avatarBg: '#fff3e0',
    name: 'AI 规划助手',
    lastMsg: '您的「火锅艺术漫游」路线已生成，点击查看详情～',
    time: '刚刚',
    unread: 1,
  },
  {
    id: 2,
    avatar: '👫',
    avatarBg: '#fce4ec',
    name: '找搭子 · 798艺术之夜',
    lastMsg: '小王：我也想去！周六下午可以吗？',
    time: '10:32',
    unread: 3,
  },
  {
    id: 3,
    avatar: '🍜',
    avatarBg: '#e8f5e9',
    name: '海底捞(望京店)',
    lastMsg: '亲爱的顾客，您预约的4人桌已确认，周六18:00～',
    time: '09:15',
    unread: 1,
  },
  {
    id: 4,
    avatar: '👫',
    avatarBg: '#fce4ec',
    name: '找搭子 · 奥森亲子游',
    lastMsg: '小鹿妈妈：带娃一起，几点出发呀？',
    time: '昨天',
    unread: 0,
  },
  {
    id: 5,
    avatar: '🎭',
    avatarBg: '#ede7f6',
    name: '国家大剧院(戏剧场)',
    lastMsg: '您关注的演出《茶馆》明天开票，点击抢购',
    time: '昨天',
    unread: 0,
  },
  {
    id: 6,
    avatar: '🤖',
    avatarBg: '#fff3e0',
    name: 'AI 规划助手',
    lastMsg: '天气变化提醒：周日有小雨，建议调整户外行程',
    time: '前天',
    unread: 0,
  },
  {
    id: 7,
    avatar: '☕',
    avatarBg: '#fff8e1',
    name: 'M Stand(798店)',
    lastMsg: '新会员专享：消费满50减10，本周有效～',
    time: '前天',
    unread: 0,
  },
]

export default function MessageList({ onBack, onOpenChat }) {
  return (
    <div style={styles.screen}>
      {/* Header */}
      <div style={styles.header}>
        <button style={styles.backBtn} onClick={onBack}>
          <Icon name="arrowLeft" size={22} color="#1a1a1a" strokeWidth={2.2} />
        </button>
        <h1 style={styles.headerTitle}>消息</h1>
        <button style={styles.headerAction}>
          <Icon name="settings" size={18} color="#999" strokeWidth={2} />
        </button>
      </div>

      {/* 分类卡片 */}
      <div style={styles.categoryRow}>
        {mockCategories.map((cat) => (
          <div key={cat.id} style={styles.categoryCard}>
            <div style={styles.categoryTop}>
              <span style={{ ...styles.categoryTitle, color: cat.color }}>{cat.title}</span>
              {cat.count > 0 && (
                <span style={styles.categoryBadge}>{cat.count}</span>
              )}
            </div>
            <div style={styles.categoryContent}>
              <span style={styles.categoryIcon}>{cat.icon}</span>
              <span style={styles.categoryMsg}>{cat.lastMsg}</span>
            </div>
          </div>
        ))}
      </div>

      {/* 消息列表 */}
      <div style={styles.messageList}>
        {mockMessages.map((msg) => (
          <button
            key={msg.id}
            style={styles.messageItem}
            onClick={() => onOpenChat?.(msg)}
          >
            <div style={{ ...styles.msgAvatar, background: msg.avatarBg }}>
              <span style={styles.msgAvatarEmoji}>{msg.avatar}</span>
            </div>
            <div style={styles.msgBody}>
              <div style={styles.msgTop}>
                <span style={styles.msgName}>{msg.name}</span>
                <span style={styles.msgTime}>{msg.time}</span>
              </div>
              <div style={styles.msgBottom}>
                <span style={styles.msgText}>{msg.lastMsg}</span>
                {msg.unread > 0 && (
                  <span style={styles.msgUnread}>{msg.unread}</span>
                )}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

const styles = {
  screen: {
    minHeight: '100vh',
    width: '100%',
    background: '#f5f5f5',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '14px 16px',
    background: '#fff',
    borderBottom: '1px solid #f0f0f0',
  },
  backBtn: {
    width: 36,
    height: 36,
    border: 'none',
    background: 'transparent',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  headerTitle: {
    margin: 0,
    fontSize: 17,
    fontWeight: 700,
    color: '#1a1a1a',
  },
  headerAction: {
    width: 36,
    height: 36,
    border: 'none',
    background: 'transparent',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },

  /* 分类卡片 */
  categoryRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 10,
    padding: '12px 14px',
  },
  categoryCard: {
    background: '#fff',
    borderRadius: 12,
    padding: '12px 14px',
    boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
  },
  categoryTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  categoryTitle: {
    fontSize: 14,
    fontWeight: 700,
  },
  categoryBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    background: '#ff4d4f',
    color: '#fff',
    fontSize: 11,
    fontWeight: 700,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 5px',
  },
  categoryContent: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  categoryIcon: {
    fontSize: 20,
  },
  categoryMsg: {
    fontSize: 12,
    color: '#888',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },

  /* 消息列表 */
  messageList: {
    background: '#fff',
    borderRadius: 14,
    margin: '0 14px',
    overflow: 'hidden',
  },
  messageItem: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '14px 16px',
    border: 'none',
    borderBottom: '1px solid #f5f5f5',
    background: 'transparent',
    textAlign: 'left',
    cursor: 'pointer',
  },
  msgAvatar: {
    width: 48,
    height: 48,
    borderRadius: 12,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  msgAvatarEmoji: {
    fontSize: 24,
  },
  msgBody: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  msgTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  msgName: {
    fontSize: 15,
    fontWeight: 700,
    color: '#1a1a1a',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  msgTime: {
    fontSize: 12,
    color: '#bbb',
    flexShrink: 0,
    marginLeft: 8,
  },
  msgBottom: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  msgText: {
    fontSize: 13,
    color: '#888',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    flex: 1,
  },
  msgUnread: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    background: '#ff4d4f',
    color: '#fff',
    fontSize: 11,
    fontWeight: 700,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 5px',
    flexShrink: 0,
  },
}
