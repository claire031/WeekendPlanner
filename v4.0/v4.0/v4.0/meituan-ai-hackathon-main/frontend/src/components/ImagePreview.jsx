import React, { useEffect, useCallback } from 'react'
import { Icon } from '../theme.jsx'

export default function ImagePreview({ images, currentIndex, onClose, onChangeIndex }) {
  const total = images.length

  const handlePrev = useCallback(() => {
    if (total <= 1) return
    onChangeIndex?.((currentIndex - 1 + total) % total)
  }, [currentIndex, total, onChangeIndex])

  const handleNext = useCallback(() => {
    if (total <= 1) return
    onChangeIndex?.((currentIndex + 1) % total)
  }, [currentIndex, total, onChangeIndex])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
      if (e.key === 'ArrowLeft') handlePrev()
      if (e.key === 'ArrowRight') handleNext()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose, handlePrev, handleNext])

  if (!images || total === 0) return null

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.topBar}>
        <span style={styles.counter}>
          {currentIndex + 1} / {total}
        </span>
        <button style={styles.closeBtn} onClick={onClose} aria-label="关闭预览">
          <Icon name="x" size={24} color="#fff" strokeWidth={2.5} />
        </button>
      </div>

      <img
        src={images[currentIndex]}
        alt=""
        style={styles.image}
        onClick={(e) => e.stopPropagation()}
      />

      {total > 1 && (
        <>
          <button style={{ ...styles.navBtn, left: 12 }} onClick={(e) => { e.stopPropagation(); handlePrev() }} aria-label="上一张">
            <Icon name="chevronLeft" size={28} color="#fff" strokeWidth={2.2} />
          </button>
          <button style={{ ...styles.navBtn, right: 12 }} onClick={(e) => { e.stopPropagation(); handleNext() }} aria-label="下一张">
            <Icon name="chevronRight" size={28} color="#fff" strokeWidth={2.2} />
          </button>
        </>
      )}
    </div>
  )
}

const styles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.92)',
    zIndex: 9999,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    padding: '60px 16px',
    boxSizing: 'border-box',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 56,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 16px',
  },
  counter: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 600,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.15)',
    border: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
  image: {
    maxWidth: '100%',
    maxHeight: '100%',
    objectFit: 'contain',
    borderRadius: 8,
    userSelect: 'none',
    WebkitUserDrag: 'none',
  },
  navBtn: {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: 44,
    height: 44,
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.15)',
    border: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    padding: 0,
  },
}
