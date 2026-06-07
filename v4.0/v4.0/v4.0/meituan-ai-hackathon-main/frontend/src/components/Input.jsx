import React, { useState, useRef } from 'react'
import { theme, Icon } from '../theme.jsx'

const Input = ({
  type = 'text',
  value = '',
  placeholder = '请输入...',
  disabled = false,
  error = '',
  prefix = null,
  suffix = null,
  maxLength,
  autoFocus = false,
  onChange,
  onFocus,
  onBlur,
  onKeyPress,
  onClear,
  className = '',
  style = {},
  containerStyle = {},
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const inputRef = useRef(null)

  React.useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus()
    }
  }, [autoFocus])

  const handleChange = (e) => {
    if (onChange) onChange(e.target.value)
  }

  const handleFocus = (e) => {
    setIsFocused(true)
    if (onFocus) onFocus(e)
  }

  const handleBlur = (e) => {
    setIsFocused(false)
    if (onBlur) onBlur(e)
  }

  const handleClear = () => {
    if (onClear) {
      onClear()
    } else if (onChange) {
      onChange('')
    }
    if (inputRef.current) inputRef.current.focus()
  }

  const showClear = value && value.length > 0 && !disabled && !error

  const getInputStyles = () => {
    const base = {
      width: '100%',
      height: 44,
      padding: '0 12px',
      fontSize: 14,
      color: '#1a1918',
      background: '#f5f7fa',
      border: `1.5px solid ${error ? '#ff4d4f' : isFocused ? '#fb8500' : 'transparent'}`,
      borderRadius: 22,
      outline: 'none',
      transition: 'all 200ms ease',
      cursor: disabled ? 'not-allowed' : 'text',
      opacity: disabled ? 0.6 : 1,
      fontFamily: 'inherit',
      boxSizing: 'border-box',
    }

    const focusStyles = isFocused && !disabled && !error ? {
      background: '#ffffff',
      boxShadow: '0 0 0 3px rgba(251,133,0,0.12)',
    } : {}

    const hoverStyles = isHovered && !isFocused && !disabled ? {
      background: '#f0f2f5',
    } : {}

    const errorStyles = error ? {
      background: '#fff1f0',
      boxShadow: '0 0 0 3px rgba(255,77,79,0.1)',
    } : {}

    return { ...base, ...focusStyles, ...hoverStyles, ...errorStyles }
  }

  const inputPadding = {
    paddingLeft: prefix ? 44 : 12,
    paddingRight: (suffix || showClear) ? 44 : 12,
  }

  return (
    <div className={className} style={{ width: '100%', ...containerStyle }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          width: '100%',
          position: 'relative',
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {prefix && (
          <div style={{
            position: 'absolute',
            left: 14,
            color: '#999999',
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
          }}>
            {prefix}
          </div>
        )}

        <input
          ref={inputRef}
          type={type}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyPress={onKeyPress}
          style={{ ...getInputStyles(), ...inputPadding, ...style }}
          {...props}
        />

        {showClear && (
          <div
            onClick={handleClear}
            style={{
              position: 'absolute',
              right: 14,
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              color: '#cccccc',
              padding: 4,
              borderRadius: '50%',
              transition: 'all 150ms ease',
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = '#999999'}
            onMouseLeave={(e) => e.currentTarget.style.color = '#cccccc'}
          >
            <Icon name="Close" size={14} color="currentColor" />
          </div>
        )}

        {suffix && !showClear && (
          <div style={{
            position: 'absolute',
            right: 14,
            color: '#999999',
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
          }}>
            {suffix}
          </div>
        )}
      </div>

      {error && (
        <div style={{
          marginTop: 6,
          fontSize: 12,
          color: '#ff4d4f',
          paddingLeft: 12,
        }}>
          {error}
        </div>
      )}
    </div>
  )
}

export default Input