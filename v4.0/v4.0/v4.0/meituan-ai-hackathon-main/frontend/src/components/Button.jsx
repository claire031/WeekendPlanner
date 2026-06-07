import React, { useState } from 'react'
import { theme, Icon } from '../theme.jsx'

const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  block = false,
  icon,
  iconPosition = 'left',
  onClick,
  className = '',
  style = {},
  ...props
}) => {
  const [isPressed, setIsPressed] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  const handleClick = (e) => {
    if (!disabled && !loading && onClick) {
      onClick(e)
    }
  }

  const sizeStyles = {
    sm: {
      height: 32,
      padding: '0 12px',
      fontSize: 12,
      fontWeight: 500,
      borderRadius: 16,
      iconGap: 4,
    },
    md: {
      height: 40,
      padding: '0 16px',
      fontSize: 14,
      fontWeight: 500,
      borderRadius: 20,
      iconGap: 6,
    },
    lg: {
      height: 48,
      padding: '0 24px',
      fontSize: 15,
      fontWeight: 600,
      borderRadius: 24,
      iconGap: 8,
    },
  }

  const getVariantStyles = () => {
    const s = sizeStyles[size]

    const base = {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: s.iconGap,
      border: 'none',
      cursor: disabled || loading ? 'not-allowed' : 'pointer',
      transition: 'all 200ms ease',
      outline: 'none',
      fontFamily: 'inherit',
      position: 'relative',
      overflow: 'hidden',
      userSelect: 'none',
    }

    if (disabled || loading) {
      return {
        ...base,
        background: '#e0e0e0',
        color: '#999999',
        cursor: 'not-allowed',
        boxShadow: 'none',
      }
    }

    const hover = isHovered && !isPressed
    const pressed = isPressed

    const variants = {
      primary: {
        background: pressed
          ? '#f98401'
          : hover
          ? '#fc8601'
          : 'linear-gradient(135deg, #fb8500 0%, #fc8601 100%)',
        color: '#ffffff',
        boxShadow: pressed ? 'none' : '0 4px 12px rgba(251,133,0,0.3)',
        transform: pressed ? 'scale(0.98)' : 'scale(1)',
      },
      secondary: {
        background: hover ? '#fff5e6' : '#ffffff',
        color: '#fb8500',
        border: '1px solid #ffd8a8',
        boxShadow: 'none',
        transform: pressed ? 'scale(0.98)' : 'scale(1)',
      },
      tertiary: {
        background: hover ? '#fff5e6' : '#fffaf0',
        color: '#fb8500',
        border: 'none',
        boxShadow: 'none',
        transform: pressed ? 'scale(0.98)' : 'scale(1)',
      },
      ghost: {
        background: hover ? 'rgba(0,0,0,0.06)' : 'transparent',
        color: '#1a1918',
        border: 'none',
        boxShadow: 'none',
        transform: pressed ? 'scale(0.98)' : 'scale(1)',
      },
    }

    return { ...base, ...variants[variant] }
  }

  const buttonStyle = {
    ...getVariantStyles(),
    ...sizeStyles[size],
    width: block ? '100%' : 'auto',
    ...style,
  }

  return (
    <button
      className={className}
      style={buttonStyle}
      disabled={disabled || loading}
      onClick={handleClick}
      onMouseDown={() => !disabled && !loading && setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onMouseLeave={() => {
        setIsPressed(false)
        setIsHovered(false)
      }}
      onMouseEnter={() => !disabled && !loading && setIsHovered(true)}
      {...props}
    >
      {loading && (
        <span style={{
          display: 'inline-block',
          width: size === 'sm' ? 12 : size === 'lg' ? 18 : 14,
          height: size === 'sm' ? 12 : size === 'lg' ? 18 : 14,
          border: '2px solid rgba(255,255,255,0.4)',
          borderTopColor: 'currentColor',
          borderRadius: '50%',
          animation: 'spin 0.7s linear infinite',
          flexShrink: 0,
        }} />
      )}
      {!loading && icon && iconPosition === 'left' && (
        <span style={{ display: 'inline-flex', flexShrink: 0 }}>{icon}</span>
      )}
      <span>{children}</span>
      {!loading && icon && iconPosition === 'right' && (
        <span style={{ display: 'inline-flex', flexShrink: 0 }}>{icon}</span>
      )}
    </button>
  )
}

export default Button