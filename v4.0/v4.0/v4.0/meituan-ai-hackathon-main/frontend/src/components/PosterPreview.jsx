import React from 'react'
import { Icon } from '../theme.jsx'

/**
 * 海报预览弹窗
 * props:
 *   imageUrl - 生成的海报图片 URL 或 base64
 *   onClose  - 关闭回调
 */
export default function PosterPreview({ imageUrl, onClose }) {
  const handleDownload = () => {
    const link = document.createElement('a')
    link.href = imageUrl
    link.download = '旅行海报.png'
    link.click()
  }

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <button style={styles.closeBtn} onClick={onClose}>✕</button>
        <img src={imageUrl} alt="旅行海报" style={styles.image} />
        <div style={styles.actions}>
          <button style={styles.downloadBtn} onClick={handleDownload}>
            <Icon name="image" size={16} color="#ffffff" />
            保存图片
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
    background: 'rgba(0, 0, 0, 0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    zIndex: 300,
  },
  modal: {
    position: 'relative',
    maxWidth: 380,
    width: '100%',
    maxHeight: '85vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 14,
  },
  closeBtn: {
    position: 'absolute',
    top: -36,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: '50%',
    border: 'none',
    background: 'rgba(255,255,255,0.2)',
    color: '#ffffff',
    fontSize: 16,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    borderRadius: 12,
    objectFit: 'contain',
    maxHeight: 'calc(85vh - 70px)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
  },
  actions: {
    display: 'flex',
    gap: 12,
  },
  downloadBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    padding: '0 24px',
    fontSize: 15,
    fontWeight: 700,
    color: '#ffffff',
    background: 'linear-gradient(135deg, #fb8500 0%, #ffb84d 100%)',
    border: 'none',
    borderRadius: 22,
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(255,140,0,0.3)',
  },
}
