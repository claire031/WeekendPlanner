export const defaultPlans = [
  {
    plan_id: 'orange-family',
    theme: '周末家庭欢乐时光',
    tag: '热闹欢聚型',
    people: 4,
    total_cost: 1520,
    travel_distance: 2.3,
    duration_minutes: 255,
    start_time: '14:00',
    radar_scores: { 体验感: 5, 性价比: 4, 推荐度: 5, 舒适度: 4, 便利度: 4 },
    advantages: ['亲子友好', '餐饮娱乐一站式', '排队风险可控'],
    red_flags: ['海底捞当前排队15桌，预计45分钟'],
    timeline: [
      {
        start_time: '14:00',
        end_time: '16:00',
        poi: {
          name: '朝阳公园野餐',
          address: '朝阳区农展馆南路',
          category_l1: '户外',
          category_l2: '公园',
          rating: 4.6,
          avg_price: 95,
          cost: 380,
          review_tags: ['开阔中', '适合带娃', '停车方便'],
          features: ['建议带野餐垫'],
        },
      },
      {
        start_time: '16:30',
        end_time: '18:30',
        poi: {
          name: '海底捞火锅',
          address: '望京凯德MALL 4F',
          category_l1: '餐饮',
          category_l2: '火锅',
          rating: 4.8,
          avg_price: 170,
          cost: 680,
          review_tags: ['儿童友好', '服务好', '排队中'],
          features: ['可在线取号', '更换至巴奴毛肚排队3桌'],
        },
      },
      {
        start_time: '19:30',
        end_time: '20:15',
        poi: {
          name: '万达影城IMAX',
          address: '万达广场 6F',
          category_l1: '电影',
          category_l2: '影城',
          rating: 4.7,
          avg_price: 115,
          cost: 460,
          review_tags: ['余票充足', '座椅舒适'],
          features: ['动画电影', '亲子座位'],
        },
      },
    ],
  },
  {
    plan_id: 'orange-food',
    theme: '朋友聚餐轻松局',
    tag: '省心聚会型',
    people: 4,
    total_cost: 980,
    travel_distance: 1.8,
    duration_minutes: 210,
    start_time: '18:00',
    radar_scores: { 体验感: 4, 性价比: 5, 推荐度: 4, 舒适度: 4, 便利度: 5 },
    advantages: ['距离近', '好拍照', '可临时加人'],
    red_flags: ['热门时段建议提前取号'],
    timeline: [
      {
        start_time: '18:00',
        end_time: '19:30',
        poi: {
          name: '湘遇小馆',
          address: '三里屯太古里北区',
          category_l1: '餐饮',
          category_l2: '湘菜',
          rating: 4.7,
          avg_price: 138,
          cost: 552,
          review_tags: ['下饭', '热闹', '可拼桌'],
        },
      },
      {
        start_time: '20:00',
        end_time: '21:30',
        poi: {
          name: '露台清吧',
          address: '工体西路',
          category_l1: '休闲',
          category_l2: '酒吧',
          rating: 4.5,
          avg_price: 98,
          cost: 392,
          review_tags: ['夜景好', '适合聊天'],
        },
      },
      {
        start_time: '21:40',
        end_time: '22:00',
        poi: {
          name: '深夜甜品站',
          address: '三里屯南街',
          category_l1: '餐饮',
          category_l2: '甜品',
          rating: 4.4,
          avg_price: 36,
          cost: 144,
          review_tags: ['收尾刚好', '不排队'],
        },
      },
    ],
  },
  {
    plan_id: 'orange-date',
    theme: '情侣约会好去处',
    tag: '浪漫约会型',
    people: 2,
    total_cost: 760,
    travel_distance: 3.1,
    duration_minutes: 240,
    start_time: '17:30',
    radar_scores: { 体验感: 5, 性价比: 4, 推荐度: 5, 舒适度: 5, 便利度: 3 },
    advantages: ['动线浪漫', '适合拍照', '晚餐氛围好'],
    red_flags: ['展览末场需确认入场时间'],
    timeline: [
      {
        start_time: '17:30',
        end_time: '18:40',
        poi: {
          name: '落日艺术展',
          address: '东四环艺术园区',
          category_l1: '娱乐',
          category_l2: '展览',
          rating: 4.8,
          avg_price: 128,
          cost: 256,
          review_tags: ['出片', '人少', '沉浸式'],
        },
      },
      {
        start_time: '19:10',
        end_time: '20:40',
        poi: {
          name: '云端西餐厅',
          address: '国贸商城 72F',
          category_l1: '餐饮',
          category_l2: '西餐',
          rating: 4.6,
          avg_price: 210,
          cost: 420,
          review_tags: ['窗边位', '安静', '仪式感'],
        },
      },
      {
        start_time: '21:00',
        end_time: '21:30',
        poi: {
          name: '亮马河夜游',
          address: '蓝色港湾码头',
          category_l1: '户外',
          category_l2: '夜游',
          rating: 4.5,
          avg_price: 42,
          cost: 84,
          review_tags: ['夜景', '散步', '轻松'],
        },
      },
    ],
  },
]

export const historyItems = [
  { icon: 'tree', title: '深圳周末家庭出游推荐', time: '昨天 18:30' },
  { icon: 'utensils', title: '北京适合朋友聚餐的餐厅', time: '昨天 12:45' },
  { icon: 'heart', title: '上海情侣约会好去处', time: '5月20日 20:15' },
  { icon: 'users', title: '广州亲子活动推荐', time: '5月19日 16:20' },
  { icon: 'briefcase', title: '商务宴请餐厅推荐', time: '5月18日 11:05' },
]

export const categoryPrompts = {
  家庭出游: '我想找一家适合家庭聚餐的火锅店，4个人，今晚6点左右去。',
  朋友聚会: '帮我安排今晚朋友聚餐，4个人，想吃得热闹一点。',
  情侣约会: '帮我规划一个今晚情侣约会路线，要有晚餐和散步。',
  亲子活动: '周末带孩子出去玩，想要轻松一点的亲子活动。',
  商务宴请: '帮我找适合商务宴请的餐厅，需要安静、有包间。',
}

export const formatMoney = (value = 0) => Math.round(Number(value) || 0).toLocaleString('zh-CN')

export const inferPeopleFromText = (text = '') => {
  const match = String(text).match(/(\d+)\s*(个)?人/)
  if (match) return Math.max(1, Number(match[1]))
  if (/两人|二人|情侣|女朋友|男朋友|约会/.test(text)) return 2
  if (/爸妈|父母|一家三口/.test(text)) return 3
  return 4
}

export const normalizeBackendPlans = (plans = [], userText = '') => {
  const people = inferPeopleFromText(userText)
  return plans.map((plan) => ({
    ...plan,
    people: Number(plan.people) || people,
    cost_scope: plan.cost_scope || 'per_person',
    source: plan.source || 'backend',
  }))
}

export const getPeople = (plan) => Number(plan?.people) || 4

export const getNodePrice = (node, people = 4) => {
  const raw = node?.poi?.cost ?? node?.poi?.avg_price ?? 0
  const price = Number(raw) || 0
  return price > 260 ? price : price * people
}

export const getTotalCost = (plan) => {
  const existing = Number(plan?.total_cost)
  if (Number.isFinite(existing) && existing > 0) {
    return Math.round(plan?.cost_scope === 'per_person' ? existing * getPeople(plan) : existing)
  }
  const people = getPeople(plan)
  return Math.round((plan?.timeline || []).reduce((sum, node) => sum + getNodePrice(node, people), 0))
}

export const getPerPersonCost = (plan) => {
  const existing = Number(plan?.total_cost)
  if (Number.isFinite(existing) && existing > 0) {
    return Math.round(plan?.cost_scope === 'per_person' ? existing : existing / Math.max(getPeople(plan), 1))
  }
  return Math.round(getTotalCost(plan) / Math.max(getPeople(plan), 1))
}

export const timeToMinutes = (time = '00:00') => {
  const [h = 0, m = 0] = String(time).split(':').map(Number)
  return h * 60 + m
}

export const getDurationMinutes = (plan) => {
  if (Number(plan?.duration_minutes)) return Number(plan.duration_minutes)
  const timeline = plan?.timeline || []
  if (!timeline.length) return 240
  const first = timeline[0]?.start_time || plan?.start_time || '14:00'
  const last = timeline[timeline.length - 1]?.end_time || timeline[timeline.length - 1]?.start_time || first
  return Math.max(60, timeToMinutes(last) - timeToMinutes(first))
}

export const formatDuration = (minutes = 0) => {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h && m) return `${h}小时${m}分钟`
  if (h) return `${h}小时`
  return `${m}分钟`
}

export const getStartTime = (plan) => plan?.start_time || plan?.timeline?.[0]?.start_time || '14:00'

export const getDistance = (plan) => {
  const distance = Number(plan?.travel_distance)
  return Number.isFinite(distance) && distance > 0 ? distance.toFixed(1) : '2.3'
}

export const getLiveSourceLabel = (plan) => {
  const timeline = plan?.timeline || []
  if (timeline.some((node) => node?.poi?.source === 'local+amap')) return '高德校准'
  if (timeline.some((node) => node?.poi?.source === 'amap')) return '高德实时'
  return '本地数据'
}

export const getPlanWeather = (plan) => {
  const node = (plan?.timeline || []).find((item) => item?.poi?.weather_summary)
  return node?.poi?.weather_summary || ''
}

export const formatPoiDistance = (poi = {}) => {
  const meters = Number(poi.distance_m)
  if (!Number.isFinite(meters) || meters <= 0) return ''
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)}km`
  return `${Math.round(meters)}m`
}

export const formatPoiTravelTime = (poi = {}) => {
  const minutes = Number(poi.travel_time_minutes)
  if (!Number.isFinite(minutes) || minutes <= 0) return ''
  return `${Math.round(minutes)}分钟车程`
}

export const hasBaiduSocialSignal = (poi = {}) => {
  if (!poi) return false
  return Boolean(
    poi.social_signal_source ||
    Number(poi.social_overall_rating) > 0 ||
    Number(poi.social_comment_num) > 0 ||
    Number(poi.social_image_num) > 0 ||
    Number(poi.social_favorite_num) > 0 ||
    Number(poi.social_checkin_num) > 0 ||
    Number(poi.social_heat_score) > 0 ||
    poi.social_place_name ||
    poi.social_content_tag ||
    poi.social_sample_comments?.length
  )
}

export const getBaiduSocialMetrics = (poi = {}) => {
  const heatScore = Number(poi.social_heat_score) || 0
  const comments = Array.isArray(poi.social_sample_comments) ? poi.social_sample_comments : []
  return {
    source: poi.social_signal_source || '',
    placeName: poi.social_place_name || '',
    address: poi.social_address || '',
    detailUrl: poi.social_detail_url || '',
    rating: Number(poi.social_overall_rating) || 0,
    comments: Number(poi.social_comment_num) || 0,
    images: Number(poi.social_image_num) || 0,
    favorites: Number(poi.social_favorite_num) || 0,
    checkins: Number(poi.social_checkin_num) || 0,
    heat: heatScore,
    heatPercent: Math.round(Math.max(0, Math.min(1, heatScore)) * 100),
    price: Number(poi.social_price) || 0,
    shopHours: poi.social_shop_hours || '',
    contentTag: poi.social_content_tag || '',
    sampleComments: comments,
  }
}

export const getPlanBaiduSocialSummary = (plan) => {
  const pois = (plan?.timeline || [])
    .map(node => node?.poi)
    .filter(hasBaiduSocialSignal)
  if (!pois.length) return ''

  const best = pois
    .map(getBaiduSocialMetrics)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.comments || 0) - (a.comments || 0))[0]

  const parts = []
  if (best.rating) parts.push(`百度 ${best.rating.toFixed(1)}`)
  if (best.comments) parts.push(`${best.comments}条评论`)
  if (best.images) parts.push(`${best.images}张图片`)
  if (best.heatPercent) parts.push(`热度${best.heatPercent}%`)
  return parts.join(' · ') || '百度真实评价已命中'
}

export const getScore = (plan) => {
  const vibeScore = Number(plan?.radar_scores?.氛围)
  if (Number.isFinite(vibeScore) && vibeScore > 0) return vibeScore
  const scores = Object.values(plan?.radar_scores || {}).filter((value) => Number.isFinite(Number(value)))
  if (!scores.length) return 4.8
  return scores.reduce((sum, value) => sum + Number(value), 0) / scores.length
}

export const getPlanTag = (plan, index = 0) => {
  if (plan?.tag) return plan.tag
  if (plan?.social_adjusted) return 'UGC验证优选'
  return ['热闹欢聚型', '省心聚会型', '轻松探索型'][index] || '智能推荐'
}

const VENUE_ISSUE_DEFINITIONS = [
  {
    category: 'arrival',
    tag: '到店提醒',
    keywords: ['建议提前到达', '当前客流较大', '到店提醒'],
    type: 'warning',
    severity: 'medium',
    meaning: '客流偏高或入场流程可能变慢，但通常不影响行程执行。',
    suggestion: '提前 10-20 分钟到达，给排队、安检或取号留出缓冲。',
  },
  {
    category: 'queue',
    tag: '排队/余位紧张',
    keywords: ['排队', '等位', '座位紧张', '余位紧张'],
    type: 'warning',
    severity: 'medium',
    meaning: '当前等位或座位压力较高，可能压缩后续行程时间。',
    suggestion: '优先在线取号；如果后续安排较紧，准备同类型备选商家。',
  },
  {
    category: 'maintenance',
    tag: '设备维护',
    keywords: ['设备维护'],
    type: 'blocking',
    severity: 'high',
    meaning: '场所的关键设施或体验项目可能暂不可用。',
    suggestion: '建议更换同类场所，或改选不依赖该设备的活动。',
  },
  {
    category: 'closed',
    tag: '临时闭店',
    keywords: ['临时闭店', '闭馆', '暂停营业'],
    type: 'blocking',
    severity: 'high',
    meaning: '该场所当前可能无法接待，属于阻断风险。',
    suggestion: '建议直接切换备选地点。',
  },
  {
    category: 'capacity',
    tag: '名额/场次不足',
    keywords: ['售罄', '已客满', '场次不足', '名额不足'],
    type: 'blocking',
    severity: 'high',
    meaning: '当前时段可能没有可用座位、票或预约名额。',
    suggestion: '建议更换时段，或切换备选场所。',
  },
  {
    category: 'hours',
    tag: '营业时间需确认',
    keywords: ['营业时间', '开门时间', '闭店时间'],
    type: 'warning',
    severity: 'medium',
    meaning: '计划时间可能和场所营业时间不完全匹配。',
    suggestion: '建议确认营业时间，必要时调整到店顺序或时间。',
  },
]

const findVenueDefinition = (issue = {}) => {
  const text = `${issue.category || ''}${issue.tag || ''}${issue.message || issue}`.trim()
  return VENUE_ISSUE_DEFINITIONS.find(definition => (
    definition.category === issue.category ||
    definition.tag === issue.tag ||
    definition.keywords.some(keyword => text.includes(keyword))
  )) || null
}

export const normalizeVenueIssue = (issueOrMessage, fallbackPoiName = '') => {
  const rawIssue = typeof issueOrMessage === 'string'
    ? { message: issueOrMessage }
    : (issueOrMessage || {})
  const definition = findVenueDefinition(rawIssue) || {
    category: rawIssue.category || 'general',
    tag: rawIssue.tag || '场所提醒',
    type: rawIssue.type || 'warning',
    severity: rawIssue.severity || 'medium',
    meaning: '该场所在当前时间段存在不确定性。',
    suggestion: '建议到店前再次确认，必要时准备备选地点。',
  }
  const severity = rawIssue.severity || definition.severity
  const type = rawIssue.type || definition.type
  const isBlocking = severity === 'high' || type === 'blocking'
  return {
    ...rawIssue,
    category: rawIssue.category || definition.category,
    tag: rawIssue.tag || definition.tag,
    type: isBlocking ? 'blocking' : 'warning',
    severity: isBlocking ? 'high' : 'medium',
    statusLabel: isBlocking ? '需处理' : '提醒',
    tone: isBlocking ? 'danger' : 'warning',
    message: rawIssue.message || definition.tag,
    meaning: rawIssue.meaning || definition.meaning,
    suggestion: rawIssue.suggestion || definition.suggestion,
    poi_name: rawIssue.poi_name || fallbackPoiName,
  }
}

const parseVenueIssuesFromFlag = (flag = '') => {
  const text = String(flag || '').trim()
  if (!text || !/场所校验|建议提前到达|当前客流较大|设备维护|临时闭店|闭馆|暂停营业|售罄|已客满|营业时间/.test(text)) {
    return []
  }

  const body = text
    .replace(/^场所校验(?:未通过)?[:：]?/, '')
    .replace(/^T3\s*场所校验[:：]?/, '')
    .trim()

  return body
    .split(/[；;]/)
    .map(item => item.replace(/^(提醒|需处理)[:：]\s*/, '').trim())
    .filter(Boolean)
    .map(item => normalizeVenueIssue(item))
}

export const getVenueIssues = (plan) => {
  const structuredIssues = Array.isArray(plan?.venue_issues) ? plan.venue_issues : []
  const issues = structuredIssues.length
    ? structuredIssues.map(issue => normalizeVenueIssue(issue))
    : (plan?.red_flags || []).flatMap(parseVenueIssuesFromFlag)

  const seen = new Set()
  return issues.filter(issue => {
    const key = `${issue.poi_id || issue.poi_name || ''}-${issue.category}-${issue.tag}-${issue.message}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export const getVenueIssueSummary = (plan) => {
  const issues = getVenueIssues(plan)
  if (!issues.length) return ''
  const warningCount = issues.filter(issue => issue.type !== 'blocking').length
  const blockingCount = issues.filter(issue => issue.type === 'blocking').length
  const counts = [
    warningCount ? `${warningCount}项提醒` : '',
    blockingCount ? `${blockingCount}项需处理` : '',
  ].filter(Boolean).join(' · ')
  const tags = issues.slice(0, 3).map(issue => issue.tag).join('、')
  return `T3场所校验：${counts}${tags ? `（${tags}）` : ''}`
}

export const getPrimaryRisk = (plan, fallback = '排队15桌') => {
  const venueSummary = getVenueIssueSummary(plan)
  if (venueSummary) return venueSummary
  const flags = plan?.red_flags || []
  return flags.find((flag) => /排队|等位|闭店|售罄|校验|替换|预警/.test(flag)) || flags[0] || fallback
}

export const summarizeRisk = (text = '') => {
  if (!text) return 'UGC提醒'
  if (/设备维护/.test(text)) return '设备维护'
  if (/临时闭店|闭店/.test(text)) return '临时闭店'
  if (/场所校验|到店提醒|建议提前到达|当前客流较大/.test(text)) return 'T3提醒'
  if (/售罄/.test(text)) return '余票紧张'
  if (/排队|等位|人太多/.test(text)) return '排队预警'
  if (/替换/.test(text)) return '已替换'
  if (/亲子|带娃|孩子/.test(text)) return '亲子加分'
  if (/拍照|出片/.test(text)) return '出片加分'
  return 'UGC提醒'
}

export const getPoiIcon = (nodeOrPoi) => {
  const poi = nodeOrPoi?.poi || nodeOrPoi || {}
  const text = `${poi.category_l1 || ''}${poi.category_l2 || ''}${poi.name || ''}`
  if (/火锅|餐饮|饭|菜|烧|锅|披萨|甜品|西餐|日料/.test(text)) return 'soup'
  if (/影|IMAX|电影/.test(text)) return 'film'
  if (/公园|户外|野餐|夜游|河/.test(text)) return 'tree'
  if (/展|艺术|娱乐|体验/.test(text)) return 'sparkles'
  if (/酒|吧|休闲/.test(text)) return 'coffee'
  return 'mapPin'
}

export const getPoiEmoji = (nodeOrPoi) => {
  const icon = getPoiIcon(nodeOrPoi)
  return {
    tree: '🌳',
    soup: '🍲',
    film: '🎬',
    sparkles: '✨',
    coffee: '🍹',
    mapPin: '📍',
  }[icon] || '📍'
}
