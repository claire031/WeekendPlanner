import React from 'react'
import * as Icons from 'lucide-react'

const iconMap = {
  arrowLeft: Icons.ArrowLeft,
  arrowRight: Icons.ArrowRight,
  arrowUp: Icons.ArrowUp,
  arrowDown: Icons.ArrowDown,
  chevronLeft: Icons.ChevronLeft,
  chevronRight: Icons.ChevronRight,
  close: Icons.X,
  check: Icons.Check,
  checkCircle: Icons.CheckCircle,
  home: Icons.Home,
  user: Icons.User,
  userCircle: Icons.UserCircle,
  settings: Icons.Settings,
  settings01: Icons.Settings,
  edit: Icons.Edit,
  edit01: Icons.Edit,
  trash: Icons.Trash2,
  send: Icons.Send,
  send01: Icons.SendHorizontal,
  share: Icons.Share,
  share01: Icons.Share,
  share02: Icons.Share2,
  share03: Icons.Share2,
  search: Icons.Search,
  search01: Icons.Search,
  search02: Icons.Search,
  filter: Icons.Filter,
  menu: Icons.Menu,
  more: Icons.MoreHorizontal,
  microphone: Icons.Mic,
  mic: Icons.Mic,
  mic01: Icons.Mic,
  microphone02: Icons.Mic,
  volume: Icons.Volume2,
  volumeOff: Icons.VolumeX,
  food: Icons.UtensilsCrossed,
  restaurant: Icons.UtensilsCrossed,
  servingFood: Icons.UtensilsCrossed,
  entertainment: Icons.Gamepad2,
  game: Icons.Gamepad2,
  gameController: Icons.Gamepad2,
  bus: Icons.Bus,
  shopping: Icons.ShoppingCart,
  shoppingBag: Icons.ShoppingBag,
  shoppingCart: Icons.ShoppingCart,
  cart: Icons.ShoppingCart,
  package: Icons.Package,
  star: Icons.Star,
  starFilled: Icons.Star,
  heart: Icons.Heart,
  heartAdd: Icons.Heart,
  bookmark: Icons.Bookmark,
  bookmark01: Icons.Bookmark,
  clock: Icons.Clock,
  clock01: Icons.Clock,
  clockCircle: Icons.Clock,
  calendar: Icons.Calendar,
  calendar01: Icons.Calendar,
  location: Icons.MapPin,
  location01: Icons.MapPin,
  mapPin: Icons.MapPin,
  compass: Icons.Compass,
  compass01: Icons.Compass,
  navigation: Icons.Navigation,
  direction: Icons.Navigation,
  info: Icons.Info,
  infoCircle: Icons.Info,
  warning: Icons.AlertTriangle,
  warningCircle: Icons.AlertCircle,
  error: Icons.XCircle,
  success: Icons.CheckCircle2,
  eye: Icons.Eye,
  lock: Icons.Lock,
  plus: Icons.Plus,
  add01: Icons.Plus,
  minus: Icons.Minus,
  remove01: Icons.Minus,
  image: Icons.Image,
  image01: Icons.Image,
  imagePlus: Icons.ImagePlus,
  video: Icons.Video,
  camera: Icons.Camera,
  play: Icons.PlayCircle,
  playCircle: Icons.PlayCircle,
  pause: Icons.PauseCircle,
  pauseCircle: Icons.PauseCircle,
  stop: Icons.StopCircle,
  stopCircle: Icons.StopCircle,
  gift: Icons.Gift,
  ticket: Icons.Ticket,
  ticket01: Icons.Ticket,
  qrCode: Icons.QrCode,
  qrCode01: Icons.QrCode,
  wallet: Icons.Wallet,
  bell: Icons.Bell,
  notification: Icons.Bell,
  notification01: Icons.Bell,
  refresh: Icons.RefreshCw,
  refresh01: Icons.RefreshCw,
  chat: Icons.MessageCircle,
  chat01: Icons.MessageCircle,
  activity: Icons.Activity,
  receipt: Icons.Receipt,
  receipt01: Icons.Receipt,
  grid: Icons.Grid3X3,
  history: Icons.History,
  swap: Icons.ArrowLeftRight,
  lightbulb: Icons.Lightbulb,
  receiptText: Icons.Receipt,
  tree: Icons.TreePine,
  trees: Icons.Trees,
  soup: Icons.Soup,
  bowl: Icons.Soup,
  film: Icons.Film,
  clapperboard: Icons.Clapperboard,
  utensils: Icons.Utensils,
  users: Icons.Users,
  route: Icons.Route,
  sparkle: Icons.Sparkles,
  sparkles: Icons.Sparkles,
  rotate: Icons.RotateCcw,
  rotateCcw: Icons.RotateCcw,
  x: Icons.X,
  walletCards: Icons.WalletCards,
  briefcase: Icons.BriefcaseBusiness,
  wrench: Icons.Wrench,
  helpCircle: Icons.CircleHelp,
  ticketPercent: Icons.TicketPercent,
  coffee: Icons.Coffee,
}

// 美团橙版设计系统（基于图片分析的黄橙色系）
export const theme = {
  primary: '#fb8500',
  colors: {
    primary: {
      DEFAULT: '#fb8500',
      hover: '#fc8601',
      active: '#f98401',
      disabled: '#ffd280',
      light: '#fff5e6',
      lighter: '#fffaf0',
      gradient: 'linear-gradient(135deg, #fb8500 0%, #fc8601 100%)',
      dark: '#e67800',
    },
    background: {
      DEFAULT: '#fefefe',
      surface: '#ffffff',
      secondary: '#f6f6f6',
      tertiary: '#fafafa',
      cream: '#fefaf0',
    },
    text: {
      primary: '#1a1918',
      secondary: '#666666',
      tertiary: '#999999',
      light: '#cccccc',
      inverse: '#ffffff',
      hint: '#333333',
    },
    border: {
      DEFAULT: '#f0f0f0',
      light: '#f5f5f5',
      dark: '#e0e0e0',
    },
    functional: {
      success: '#52c41a',
      successBg: '#f6ffed',
      warning: '#faad14',
      warningBg: '#fffbe6',
      error: '#ff4d4f',
      errorBg: '#fff1f0',
      info: '#1890ff',
      infoBg: '#e6f7ff',
    },
    overlay: {
      DEFAULT: 'rgba(0, 0, 0, 0.45)',
      light: 'rgba(0, 0, 0, 0.25)',
      dark: 'rgba(0, 0, 0, 0.65)',
    },
  },

  spacing: {
    0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24,
    8: 32, 10: 40, 12: 48, 16: 64, 20: 80,
  },

  typography: {
    fontSize: {
      xs: '11px', sm: '12px', base: '14px', md: '15px',
      lg: '16px', xl: '18px', '2xl': '20px', '3xl': '24px',
      '4xl': '28px', '5xl': '32px',
    },
    fontWeight: {
      normal: 400, medium: 500, semibold: 600, bold: 700,
    },
    lineHeight: {
      tight: 1.25, normal: 1.5, relaxed: 1.75,
    },
  },

  borderRadius: {
    xs: '4px', sm: '8px', md: '12px', lg: '16px',
    xl: '20px', '2xl': '24px', round: '50%',
    full: '9999px',
  },

  shadow: {
    xs: '0 1px 2px rgba(0, 0, 0, 0.04)',
    sm: '0 2px 6px rgba(0, 0, 0, 0.06)',
    md: '0 4px 12px rgba(0, 0, 0, 0.08)',
    lg: '0 6px 16px rgba(0, 0, 0, 0.1)',
    xl: '0 8px 24px rgba(0, 0, 0, 0.12)',
    card: '0 2px 8px rgba(0,0,0,0.06)',
    cardHover: '0 4px 16px rgba(251,133,0,0.15)',
  },

  transition: {
    fast: '150ms ease',
    normal: '200ms ease',
    slow: '300ms ease',
  },

  zIndex: {
    base: 1, dropdown: 10, sticky: 20, fixed: 30,
    modal: 100, popover: 200, tooltip: 300,
  },

  icons: iconMap,
}

// Icon 组件
export const Icon = ({ name, size = 20, color = 'currentColor', strokeWidth = 2, className = '', onClick }) => {
  const normalizeIconName = (value = '') => String(value).replace(/[-_\s]/g, '').toLowerCase()
  const iconKey = normalizeIconName(name)
  const IconComponent =
    iconMap[name] ||
    iconMap[name?.toLowerCase?.()] ||
    Object.entries(iconMap).find(([key]) => normalizeIconName(key) === iconKey)?.[1] ||
    Icons.HelpCircle

  return (
    <span
      className={className}
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: onClick ? 'pointer' : 'default',
        flexShrink: 0,
        width: size,
        height: size,
      }}
    >
      <IconComponent size={size} color={color} strokeWidth={strokeWidth} />
    </span>
  )
}

// 注入全局动画样式
export const injectGlobalStyles = () => {
  if (typeof document === 'undefined') return
  if (document.getElementById('meituan-global-styles')) return
  const style = document.createElement('style')
  style.id = 'meituan-global-styles'
  style.textContent = `
    @keyframes bounce { 0%, 80%, 100% { transform: scale(0); } 40% { transform: scale(1); } }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
    @keyframes ripple { 0% { transform: scale(1); opacity: 0.4; } 100% { transform: scale(2.5); opacity: 0; } }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes slideUp { from { opacity: 0; transform: translateY(100%); } to { opacity: 1; transform: translateY(0); } }
    @keyframes scaleIn { from { opacity: 0; transform: scale(0.9); } to { opacity: 1; transform: scale(1); } }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 0; }
    button, input { font: inherit; }
    button { -webkit-tap-highlight-color: transparent; }
    ::-webkit-scrollbar { width: 0; height: 0; }
  `
  document.head.appendChild(style)
}

export default theme
