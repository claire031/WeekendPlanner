import React, { useState } from 'react'
import { theme } from '../theme.jsx'

const Card = ({
  children,
  variant = 'elevated',
  padding = 'lg',
  hoverable = false,
  disabled = false,
  onClick,
  className = '',
  style = {},
  ...props
}) => {
  const [isHovered, setIsHovered] = useState(false)
  const [isPressed, setIsPressed] = useState(false)

  const paddingMap = { none: 0, sm: 12, md: 16, lg: 20, xl: 24 }

  const getVariantStyles = () => {
    const base = {
      background: '#ffffff',
      borderRadius: 16,
      transition: 'all 200ms ease',
      overflow: 'hidden',
      opacity: disabled ? 0.6 : 1,
      cursor: disabled ? 'not-allowed' : (onClick ? 'pointer' : 'default'),
    }

    const variants = {
      default: {
        border: 'none',
        boxShadow: 'none',
      },
      outlined: {
        border: '1px solid #e5e5e5',
        boxShadow: 'none',
      },
      elevated: {
        border: 'none',
        boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
      },
      interactive: {
        border: '1px solid #e5e5e5',
        boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
        cursor: onClick ? 'pointer' : 'default',
      },
    }

    if (hoverable && isHovered && !disabled) {
      return {
        ...base,
        ...variants[variant],
        transform: isPressed ? 'scale(0.99)' : 'scale(1)',
        boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
      }
    }

    return { ...base, ...variants[variant] }
  }

  return (
    <div
      className={className}
      style={{
        ...getVariantStyles(),
        padding: paddingMap[padding],
        ...style,
      }}
      onClick={disabled ? undefined : onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false)
        setIsPressed(false)
      }}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      {...props}
    >
      {children}
    </div>
  )
}

export default Card