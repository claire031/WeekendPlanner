/**
 * 把行程 plan 绘制成卡片图片，返回 base64 PNG
 * 设计风格：浅色背景 + 深色顶部 + 精致时间线，避免大面积色块
 */
export function generatePlanCard(plan) {
  const width = 600
  const height = 420
  const dpr = 2
  const canvas = document.createElement('canvas')
  canvas.width = width * dpr
  canvas.height = height * dpr
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)

  const timeline = plan?.timeline || []
  const theme = plan?.theme || '我的行程'
  const totalCost = plan?.total_cost || 0
  const people = plan?.constraints?.people || 2

  // ---------- 背景 ----------
  ctx.fillStyle = '#f8fafc'
  roundRect(ctx, 0, 0, width, height, 20)
  ctx.fill()

  // 细边框
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 1
  roundRect(ctx, 0.5, 0.5, width - 1, height - 1, 20)
  ctx.stroke()

  // ---------- 顶部深色 Header ----------
  const headerH = 90
  ctx.fillStyle = '#1e293b'
  roundRectTop(ctx, 0, 0, width, headerH, 20)
  ctx.fill()

  // 标题
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 26px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(theme, 28, 48)

  // 副标题标签
  ctx.font = '500 13px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillStyle = 'rgba(255,255,255,0.65)'
  ctx.fillText(`${timeline.length} 个地点 · ${people} 人同行 · 已智能规划`, 28, 72)

  // 右上角小装饰：地图定位图标简化版（小圆+十字）
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.beginPath()
  ctx.arc(width - 38, 45, 22, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(width - 38, 45, 10, 0, Math.PI * 2)
  ctx.stroke()

  // ---------- 时间线区域 ----------
  const contentTop = headerH + 18
  const lineX = 34
  const textX = 58
  const lineHeight = 52
  const maxItems = 4

  // 竖线
  const lineStartY = contentTop + 10
  const lineEndY = contentTop + (Math.min(timeline.length, maxItems) - 1) * lineHeight + 10
  if (timeline.length > 0) {
    ctx.strokeStyle = '#cbd5e1'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(lineX, lineStartY)
    ctx.lineTo(lineX, lineEndY)
    ctx.stroke()
  }

  timeline.slice(0, maxItems).forEach((node, i) => {
    const y = contentTop + i * lineHeight
    const poiName = node.poi?.name || `地点${i + 1}`
    const timeStr = `${node.start_time || ''}-${node.end_time || ''}`
    const cat = node.poi?.category_l2 || ''

    // 圆点（外圈白 + 内圈橙）
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(lineX, y + 10, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f97316'
    ctx.beginPath()
    ctx.arc(lineX, y + 10, 4, 0, Math.PI * 2)
    ctx.fill()

    // 时间
    ctx.font = 'bold 13px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillStyle = '#64748b'
    ctx.fillText(timeStr, textX, y + 6)

    // 地点名
    ctx.font = 'bold 17px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillStyle = '#1e293b'
    ctx.fillText(poiName, textX, y + 26)

    // 类别标签（小圆角背景）
    if (cat) {
      const tagText = cat
      ctx.font = '11px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
      const tagW = ctx.measureText(tagText).width + 14
      const tagH = 18
      const tagX = textX
      const tagY = y + 32
      ctx.fillStyle = '#fff7ed'
      roundRect(ctx, tagX, tagY, tagW, tagH, 6)
      ctx.fill()
      ctx.fillStyle = '#ea580c'
      ctx.fillText(tagText, tagX + 7, tagY + 13)
    }
  })

  // 如果还有更多
  if (timeline.length > maxItems) {
    const moreY = contentTop + maxItems * lineHeight
    ctx.font = '500 13px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillStyle = '#94a3b8'
    ctx.fillText(`+ 还有 ${timeline.length - maxItems} 个地点...`, textX, moreY + 10)
  }

  // ---------- 底部栏 ----------
  const footerY = height - 56
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(16, footerY, width - 32, 40)
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 1
  roundRect(ctx, 16, footerY, width - 32, 40, 12)
  ctx.stroke()

  // 费用
  ctx.font = 'bold 20px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillStyle = '#1e293b'
  ctx.fillText(`¥${Math.round(totalCost)}`, 34, footerY + 26)

  // 小标签
  ctx.font = '12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillStyle = '#94a3b8'
  ctx.fillText('预计人均', 34, footerY + 40)

  // 右侧 slogan
  ctx.font = '500 13px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillStyle = '#64748b'
  ctx.textAlign = 'right'
  ctx.fillText('智能本地生活助手', width - 34, footerY + 26)
  ctx.textAlign = 'left'

  return canvas.toDataURL('image/png')
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function roundRectTop(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x, y + h)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function downloadImage(dataUrl, filename = '行程卡片.png') {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}
