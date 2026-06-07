import React, { useState } from 'react'
import { Icon } from '../theme.jsx'
import Button from './Button'

export default function ConfirmPanel({ plan, onBack, onConfirm }) {
  const [hoverActions, setHoverActions] = useState(false)

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <button
          style={styles.headerButton}
          onClick={onBack}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(0,0,0,0.05)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent'
          }}
        >
          <Icon name="ArrowLeft" size={22} color="#1a1918" />
        </button>
        <h1 style={styles.headerTitle}>确认执行</h1>
        <div style={styles.placeholder} />
      </div>

      <div style={styles.content}>
        <h3 style={styles.planTitle}>{plan?.theme || '方案名称'}</h3>

        <div style={styles.infoCard}>
          <div style={styles.infoHeader}>以下动作将一键完成：</div>
          {(plan?.timeline || []).map((node, i) => (
            <div key={i} style={{
              ...styles.actionRow,
              ...(i < (plan?.timeline?.length || 0) - 1 ? { borderBottom: '1px solid #f0f0f0' } : {})
            }}>
              <div style={styles.actionInfo}>
                <div style={styles.actionName}>{node.poi?.name || '地点'}</div>
                <div style={styles.actionMeta}>
                  {node.start_time}-{node.end_time} | {node.poi?.category_l2 || '其他'}
                </div>
              </div>
              <div style={styles.actionTag}>
                {node.poi?.category_l2 === '影城' || node.poi?.category_l2 === '展览'
                  ? '购票'
                  : node.poi?.function_tag === '收尾点缀'
                  ? '预订'
                  : '订位'}
              </div>
            </div>
          ))}
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>预计花费</span>
            <span style={styles.summaryValue}>¥{plan?.total_cost || 0}</span>
          </div>
          <div style={styles.summaryDivider} />
          <div style={styles.summaryItem}>
            <span style={styles.summaryLabel}>包含地点</span>
            <span style={styles.summaryValue}>{(plan?.timeline?.length || 0)}个</span>
          </div>
        </div>

        <div style={styles.actions}>
          <button
            style={styles.secondaryBtn}
            onClick={onBack}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#fb8500'
              e.currentTarget.style.color = '#fb8500'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#e0e0e0'
              e.currentTarget.style.color = '#666666'
            }}
          >
            再想想
          </button>
          <button
            style={styles.primaryBtn}
            onClick={onConfirm}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.02)'
              e.currentTarget.style.boxShadow = '0 6px 20px rgba(251,133,0,0.4)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)'
              e.currentTarget.style.boxShadow = '0 4px 12px rgba(251,133,0,0.3)'
            }}
          >
            <Icon name="CheckCircle" size={18} color="#ffffff" />
            确认，一键安排
          </button>
        </div>
      </div>
    </div>
  )
}

const styles = {
  container: {
    minHeight: '100vh',
    background: '#fefefe',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", Roboto, sans-serif',
    maxWidth: 480,
    margin: '0 auto',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '14px 16px',
    background: '#ffffff',
    borderBottom: '1px solid #f0f0f0',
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
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: '20px 20px 120px',
    boxSizing: 'border-box',
  },
  planTitle: {
    margin: '0 0 20px',
    fontSize: 17,
    fontWeight: 600,
    color: '#1a1918',
  },
  infoCard: {
    background: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  },
  infoHeader: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 16,
  },
  actionRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 0',
  },
  actionInfo: {
    flex: 1,
  },
  actionName: {
    fontSize: 14,
    color: '#1a1918',
    fontWeight: 500,
    marginBottom: 2,
  },
  actionMeta: {
    fontSize: 12,
    color: '#999999',
  },
  actionTag: {
    fontSize: 12,
    color: '#fb8500',
    background: '#fff5e6',
    padding: '4px 12px',
    borderRadius: 12,
    fontWeight: 500,
  },
  summaryCard: {
    display: 'flex',
    background: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 32,
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  },
  summaryItem: {
    flex: 1,
    textAlign: 'center',
  },
  summaryLabel: {
    display: 'block',
    fontSize: 12,
    color: '#999999',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: 600,
    color: '#fb8500',
  },
  summaryDivider: {
    width: 1,
    background: '#f0f0f0',
    margin: '4px 0',
  },
  actions: {
    display: 'flex',
    gap: 12,
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    padding: '16px',
    paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
    background: 'rgba(255,255,255,0.95)',
    backdropFilter: 'blur(10px)',
    zIndex: 100,
    maxWidth: 480,
    margin: '0 auto',
  },
  secondaryBtn: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    fontSize: 15,
    fontWeight: 600,
    color: '#666666',
    background: '#ffffff',
    border: '1px solid #e0e0e0',
    borderRadius: 24,
    cursor: 'pointer',
    transition: 'all 200ms ease',
    outline: 'none',
  },
  primaryBtn: {
    flex: 2,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    fontSize: 15,
    fontWeight: 600,
    color: '#ffffff',
    background: 'linear-gradient(135deg, #fb8500 0%, #fc8601 100%)',
    border: 'none',
    borderRadius: 24,
    cursor: 'pointer',
    transition: 'all 200ms ease',
    outline: 'none',
    boxShadow: '0 4px 12px rgba(251,133,0,0.3)',
  },
}