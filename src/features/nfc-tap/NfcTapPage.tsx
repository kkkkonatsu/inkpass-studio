import * as React from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  Nfc,
  Smartphone,
} from 'lucide-react'
import { Badge, type BadgeColor } from 'splatoon-ui/badge'
import { Button } from 'splatoon-ui/button'
import { CardImage } from 'splatoon-ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from 'splatoon-ui/dialog'
import { Loader } from 'splatoon-ui/loader'
import { Section, type SectionPattern } from 'splatoon-ui/section'
import { SegmentedControl, SegmentedControlItem } from 'splatoon-ui/segmented-control'
import { TornCard } from 'splatoon-ui/torn-card'
import { SUPPORTED_LOCALES, useI18n, type Locale } from '@/i18n'
import { buildHashPath } from '@/router'
import { useRuntimeTemplates } from '@/templates/runtime-store'
import { getLocalizedText } from '@/templates/schema'
import {
  detectMobilePlatform,
  getNintendoAppLaunchUrl,
  NSO_APP_STORE_URL,
  NSO_PLAY_STORE_URL,
} from './app-launcher'
import { InkSplashOverlay } from './InkSplashOverlay'
import { DEFAULT_COMM_ERROR_RATE, resolveTapPass } from './tap-pass'
import './nfc-tap.css'

interface NfcTapPageProps {
  templateId: string
  query?: string
}

interface AccentStyle {
  hex: string
  rgb: string
  pageBg: string
  panelColor: string
  glowBg: string
  cardShadow: string
  badge: string
  button: string
  activePill: string
  linkHover: string
}

const DARK_ACCENT_STYLES: Record<string, AccentStyle> = {
  orange: {
    hex: '#ff6a33',
    rgb: '242, 86, 38',
    pageBg: '#14100f',
    panelColor: '#241c1a',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(242, 86, 38, 0.42) 0%, rgba(201, 56, 27, 0.16) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_20px_48px_rgba(0,0,0,0.42),0_8px_18px_rgba(0,0,0,0.28),0_0_36px_rgba(242,86,38,0.12)]',
    badge: 'bg-orange-500/18 text-orange-300',
    button: 'bg-[#e85324] text-white hover:brightness-110',
    activePill: 'bg-[#f05626] text-white',
    linkHover: 'hover:text-orange-300',
  },
  blue: {
    hex: '#5578ff',
    rgb: '74, 108, 247',
    pageBg: '#0e111a',
    panelColor: '#1a2030',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(74, 108, 247, 0.42) 0%, rgba(47, 65, 145, 0.16) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_20px_48px_rgba(0,0,0,0.42),0_8px_18px_rgba(0,0,0,0.28),0_0_36px_rgba(74,108,247,0.12)]',
    badge: 'bg-blue-500/18 text-blue-300',
    button: 'bg-[#4463eb] text-white hover:brightness-110',
    activePill: 'bg-[#4a6cf7] text-white',
    linkHover: 'hover:text-blue-300',
  },
  yellow: {
    hex: '#eaff3d',
    rgb: '234, 255, 61',
    pageBg: '#14140e',
    panelColor: '#222218',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(234, 255, 61, 0.34) 0%, rgba(217, 230, 0, 0.12) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_20px_48px_rgba(0,0,0,0.42),0_8px_18px_rgba(0,0,0,0.28),0_0_36px_rgba(234,255,61,0.1)]',
    badge: 'bg-yellow-400/15 text-yellow-200',
    button: 'bg-[#e5f21a] text-[#0d0d0d] hover:brightness-105',
    activePill: 'bg-[#eaff3d] text-[#0d0d0d]',
    linkHover: 'hover:text-yellow-200',
  },
  green: {
    hex: '#2de39b',
    rgb: '45, 227, 155',
    pageBg: '#0d1513',
    panelColor: '#182622',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(45, 227, 155, 0.36) 0%, rgba(18, 184, 122, 0.14) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_20px_48px_rgba(0,0,0,0.42),0_8px_18px_rgba(0,0,0,0.28),0_0_36px_rgba(45,227,155,0.1)]',
    badge: 'bg-emerald-400/15 text-emerald-300',
    button: 'bg-[#1fd18b] text-[#062217] hover:brightness-105',
    activePill: 'bg-[#2de39b] text-[#062217]',
    linkHover: 'hover:text-emerald-300',
  },
  purple: {
    hex: '#a855f7',
    rgb: '168, 85, 247',
    pageBg: '#130f19',
    panelColor: '#211b2b',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.42) 0%, rgba(126, 34, 206, 0.16) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_20px_48px_rgba(0,0,0,0.42),0_8px_18px_rgba(0,0,0,0.28),0_0_36px_rgba(168,85,247,0.12)]',
    badge: 'bg-purple-500/18 text-purple-200',
    button: 'bg-[#9333ea] text-white hover:brightness-110',
    activePill: 'bg-[#a855f7] text-white',
    linkHover: 'hover:text-purple-200',
  },
}

const LIGHT_ACCENT_STYLES: Record<string, AccentStyle> = {
  orange: {
    hex: '#e85324',
    rgb: '242, 86, 38',
    pageBg: '#f5efec',
    panelColor: '#fbf7f5',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(242, 86, 38, 0.28) 0%, rgba(232, 83, 36, 0.1) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_12px_28px_rgba(15,23,42,0.06),0_3px_10px_rgba(15,23,42,0.03),0_0_24px_rgba(242,86,38,0.05)]',
    badge: 'bg-orange-500/14 text-orange-700',
    button: 'bg-[#e85324] text-white hover:brightness-105',
    activePill: 'bg-[#e85324] text-white',
    linkHover: 'hover:text-orange-600',
  },
  blue: {
    hex: '#3d5be6',
    rgb: '68, 99, 235',
    pageBg: '#edf0f8',
    panelColor: '#f6f8fd',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(68, 99, 235, 0.26) 0%, rgba(59, 86, 214, 0.09) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_12px_28px_rgba(15,23,42,0.06),0_3px_10px_rgba(15,23,42,0.03),0_0_24px_rgba(68,99,235,0.05)]',
    badge: 'bg-blue-600/12 text-blue-700',
    button: 'bg-[#4463eb] text-white hover:brightness-105',
    activePill: 'bg-[#4463eb] text-white',
    linkHover: 'hover:text-blue-600',
  },
  yellow: {
    hex: '#bfa300',
    rgb: '218, 200, 0',
    pageBg: '#f5f4e8',
    panelColor: '#fbfaf2',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(234, 216, 0, 0.32) 0%, rgba(212, 194, 0, 0.11) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_12px_28px_rgba(15,23,42,0.06),0_3px_10px_rgba(15,23,42,0.03),0_0_24px_rgba(218,200,0,0.06)]',
    badge: 'bg-amber-400/22 text-amber-900',
    button: 'bg-[#e5f21a] text-[#0d0d0d] hover:brightness-97',
    activePill: 'bg-[#e5f21a] text-[#0d0d0d]',
    linkHover: 'hover:text-amber-700',
  },
  green: {
    hex: '#10b977',
    rgb: '16, 185, 119',
    pageBg: '#ebf5f1',
    panelColor: '#f4faf7',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(16, 185, 119, 0.26) 0%, rgba(16, 185, 119, 0.09) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_12px_28px_rgba(15,23,42,0.06),0_3px_10px_rgba(15,23,42,0.03),0_0_24px_rgba(16,185,119,0.05)]',
    badge: 'bg-emerald-500/15 text-emerald-800',
    button: 'bg-[#14bd7b] text-white hover:brightness-105',
    activePill: 'bg-[#14bd7b] text-white',
    linkHover: 'hover:text-emerald-700',
  },
  purple: {
    hex: '#9333ea',
    rgb: '147, 51, 234',
    pageBg: '#f2eef8',
    panelColor: '#f9f6fd',
    glowBg:
      'radial-gradient(circle at 50% 50%, rgba(147, 51, 234, 0.26) 0%, rgba(126, 34, 206, 0.09) 40%, transparent 70%)',
    cardShadow:
      'shadow-[0_12px_28px_rgba(15,23,42,0.06),0_3px_10px_rgba(15,23,42,0.03),0_0_24px_rgba(147,51,234,0.05)]',
    badge: 'bg-purple-600/12 text-purple-800',
    button: 'bg-[#9333ea] text-white hover:brightness-105',
    activePill: 'bg-[#9333ea] text-white',
    linkHover: 'hover:text-purple-700',
  },
}

const DARK_SURFACE_BG = '#090b10'
const LIGHT_SURFACE_BG = '#f2f3f7'

const SPLASH_INK_STYLES: Record<string, { color: string; text: string; subtext: string }> = {
  orange: { color: '#e85324', text: 'text-white', subtext: 'text-white/80' },
  blue: { color: '#4463eb', text: 'text-white', subtext: 'text-white/80' },
  yellow: { color: '#e5f21a', text: 'text-[#11131a]', subtext: 'text-[#11131a]/70' },
  green: { color: '#1fd18b', text: 'text-[#062217]', subtext: 'text-[#062217]/75' },
  purple: { color: '#9333ea', text: 'text-white', subtext: 'text-white/80' },
}

const STICKER_BADGE_COLORS: Record<string, BadgeColor> = {
  orange: 'red',
  blue: 'blue',
  yellow: 'yellow',
  green: 'green',
  purple: 'purple',
}

function usePrefersDarkMode(): boolean {
  const [isDark, setIsDark] = React.useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (e: MediaQueryListEvent) => setIsDark(e.matches)
    setIsDark(mql.matches)
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange)
      return () => mql.removeEventListener('change', handleChange)
    }
    mql.addListener(handleChange)
    return () => mql.removeListener(handleChange)
  }, [])

  return isDark
}

const READING_MIN_MS = 500
const READING_MAX_MS = 3000
/** Auto-hide delay for the top header & bottom studio link after inactivity */
const CHROME_AUTO_HIDE_MS = 2000
/** Physical IC card (ISO/IEC 7810 ID-1 / CR80) corner radius in millimeters */
const IC_CARD_CORNER_RADIUS_MM = 3
/** Simulated remote profile lookup delay after the ink splash finishes revealing the panel */
const DETAILS_FETCH_MIN_MS = 220
const DETAILS_FETCH_MAX_MS = 480

type BgPatternTone = 'dark' | 'light' | 'auto'

interface BgPatternOption {
  pattern: SectionPattern
  opacity: number
  tone: BgPatternTone
  lightOnly?: boolean
}

const NFC_BG_PATTERNS: ReadonlyArray<BgPatternOption> = [
  // Always-dark opaque textures (100% opacity, both modes)
  { pattern: 'camo-black', opacity: 1, tone: 'dark' },
  { pattern: 'squid-black', opacity: 1, tone: 'dark' },
  { pattern: 'octo-black', opacity: 1, tone: 'dark' },
  { pattern: 'monsters-black', opacity: 1, tone: 'dark' },
  { pattern: 'tapes-black', opacity: 1, tone: 'dark' },
  { pattern: 'base-bg-pattern', opacity: 1, tone: 'dark' },
  { pattern: 'tapes-pattern', opacity: 1, tone: 'dark' },
  // Light-only opaque textures (100% opacity, light mode only)
  { pattern: 'chip-white', opacity: 1, tone: 'light', lightOnly: true },
  { pattern: 'camo-white', opacity: 1, tone: 'light', lightOnly: true },
  { pattern: 'camo-white-outline', opacity: 1, tone: 'light', lightOnly: true },
  // Translucent textures (50% opacity over tinted surface, follows device mode)
  { pattern: 'graffiti', opacity: 0.5, tone: 'auto' },
  { pattern: 'hardware-background', opacity: 0.5, tone: 'auto' },
]

function pickRandomBgPattern(isDark: boolean, exclude?: SectionPattern): BgPatternOption {
  const pool = NFC_BG_PATTERNS.filter((item) => !isDark || !item.lightOnly)
  const candidates =
    exclude && pool.length > 1 ? pool.filter((item) => item.pattern !== exclude) : pool
  return candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0]
}

/* Ambient loading glow (disabled for now; uncomment to re-enable)
interface GlowBreathState {
  x: number
  y: number
  scaleX: number
  scaleY: number
  opacity: number
  durationMs: number
}

const FADED_PRIMARY_GLOW: GlowBreathState = {
  x: 0,
  y: 0,
  scaleX: 0.84,
  scaleY: 0.84,
  opacity: 0,
  durationMs: 900,
}

const FADED_BLOOM_GLOW: GlowBreathState = {
  x: 0,
  y: 0,
  scaleX: 0.78,
  scaleY: 0.78,
  opacity: 0,
  durationMs: 850,
}

const REDUCED_MOTION_READING_GLOW: GlowBreathState = {
  x: 0,
  y: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 0.75,
  durationMs: 0,
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function nextPrimaryGlowState(inhale: boolean): GlowBreathState {
  return inhale
    ? {
        x: randomBetween(-7, 7),
        y: randomBetween(-6, 6),
        scaleX: randomBetween(1.06, 1.28),
        scaleY: randomBetween(1.06, 1.28),
        opacity: randomBetween(0.84, 1),
        durationMs: Math.round(randomBetween(1400, 2600)),
      }
    : {
        x: randomBetween(-7, 7),
        y: randomBetween(-6, 6),
        scaleX: randomBetween(0.78, 0.96),
        scaleY: randomBetween(0.78, 0.96),
        opacity: randomBetween(0.36, 0.62),
        durationMs: Math.round(randomBetween(1600, 2900)),
      }
}

function nextBloomGlowState(inhale: boolean): GlowBreathState {
  return inhale
    ? {
        x: randomBetween(-14, 14),
        y: randomBetween(-12, 12),
        scaleX: randomBetween(1.04, 1.3),
        scaleY: randomBetween(1.04, 1.3),
        opacity: randomBetween(0.45, 0.8),
        durationMs: Math.round(randomBetween(1700, 3100)),
      }
    : {
        x: randomBetween(-14, 14),
        y: randomBetween(-12, 12),
        scaleX: randomBetween(0.8, 0.98),
        scaleY: randomBetween(0.8, 0.98),
        opacity: randomBetween(0.14, 0.36),
        durationMs: Math.round(randomBetween(1800, 3300)),
      }
}
*/

function formatTapTime(date: Date, locale: Locale): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date)
  } catch {
    return date.toTimeString().slice(0, 5)
  }
}

/**
 * Full-screen Apple Wallet / Google Pay-inspired card tap page (`#/tap/<templateId>`).
 * Self-contained inside `src/features/nfc-tap/` so it stays decoupled from the main studio UI.
 */
export function NfcTapPage({ templateId, query }: NfcTapPageProps) {
  const { locale, setLocale, t } = useI18n()
  const isDark = usePrefersDarkMode()
  const isDarkRef = React.useRef(isDark)
  isDarkRef.current = isDark
  // Starts null so the page shows only the plain tinted surface until the ink splash covers the viewport
  const [bgPattern, setBgPattern] = React.useState<BgPatternOption | null>(null)
  const { getTemplateEntry, isHydrating } = useRuntimeTemplates()
  const entry = React.useMemo(() => getTemplateEntry(templateId), [getTemplateEntry, templateId])
  const template = entry?.config

  const [tapPhase, setTapPhase] = React.useState<'reading' | 'verified'>('reading')
  const [splashMounted, setSplashMounted] = React.useState(true)
  const [splashCovered, setSplashCovered] = React.useState(false)
  const [commErrorOpen, setCommErrorOpen] = React.useState(false)
  const [chromeVisible, setChromeVisible] = React.useState(false)
  const [showAppFallback, setShowAppFallback] = React.useState(false)
  const [detailsLoaded, setDetailsLoaded] = React.useState(false)
  const [tapKey, setTapKey] = React.useState(0)
  const [tapTime, setTapTime] = React.useState<Date>(() => new Date())
  const [imageLoaded, setImageLoaded] = React.useState(false)
  const [tilt, setTilt] = React.useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 })
  const [detailsMetrics, setDetailsMetrics] = React.useState<{
    collapsedMaxPx: number
    expandedMaxPx: number
    overflows: boolean
  }>({ collapsedMaxPx: 118, expandedMaxPx: 118, overflows: false })
  const [sheetExpanded, setSheetExpanded] = React.useState(false)
  const [dragExtraPx, setDragExtraPx] = React.useState<number | null>(null)
  const [lockedSlotHeight, setLockedSlotHeight] = React.useState<number | null>(null)
  /* Ambient loading glow state (disabled for now; uncomment to re-enable)
  const [primaryGlow, setPrimaryGlow] = React.useState<GlowBreathState>(() => ({
    ...nextPrimaryGlowState(false),
    durationMs: 0,
  }))
  const [bloomGlow, setBloomGlow] = React.useState<GlowBreathState>(() => ({
    ...nextBloomGlowState(false),
    durationMs: 0,
  }))
  */
  const imgRef = React.useRef<HTMLImageElement | null>(null)
  const chromeHideTimerRef = React.useRef<number | null>(null)
  const chromePinnedRef = React.useRef(false)
  const cardWrapRef = React.useRef<HTMLDivElement | null>(null)
  const statusWrapRef = React.useRef<HTMLDivElement | null>(null)
  const sheetSlotRef = React.useRef<HTMLDivElement | null>(null)
  const sheetHeaderRef = React.useRef<HTMLDivElement | null>(null)
  const sheetActionRef = React.useRef<HTMLDivElement | null>(null)
  const detailsListRef = React.useRef<HTMLDListElement | null>(null)
  const lockedSlotHeightRef = React.useRef<number | null>(null)
  const unlockSlotTimerRef = React.useRef<number | null>(null)
  const suppressHandleClickRef = React.useRef(false)
  const sheetDragRef = React.useRef<{
    pointerId: number
    startY: number
    lastY: number
    lastTime: number
    vy: number
    startExpanded: boolean
    active: boolean
    latestExtraPx: number
  } | null>(null)

  const platform = React.useMemo(() => detectMobilePlatform(), [])
  const passModel = React.useMemo(
    () => (template ? resolveTapPass(template, query, entry?.assetOverrides) : null),
    [template, query, entry?.assetOverrides]
  )
  const accentPalette = isDark ? DARK_ACCENT_STYLES : LIGHT_ACCENT_STYLES
  const accentTheme = accentPalette[passModel?.accent ?? 'blue'] ?? accentPalette.blue
  const splashInk = SPLASH_INK_STYLES[passModel?.accent ?? 'blue'] ?? SPLASH_INK_STYLES.blue
  const surfaceBg = passModel ? accentTheme.pageBg : isDark ? DARK_SURFACE_BG : LIGHT_SURFACE_BG
  const isBgDark =
    !bgPattern || bgPattern.tone === 'auto' ? isDark : bgPattern.tone === 'dark'
  const bgAccentPalette = isBgDark ? DARK_ACCENT_STYLES : LIGHT_ACCENT_STYLES
  const bgAccentTheme = bgAccentPalette[passModel?.accent ?? 'blue'] ?? bgAccentPalette.blue
  const chromeSurfaceBg =
    bgPattern?.tone === 'dark'
      ? '#222222'
      : bgPattern?.tone === 'light'
        ? '#f8ece4'
        : surfaceBg

  // While the ink splash covers the full viewport, tint Safari's top/bottom bars to the ink color
  // (or dim dark when the comm error modal backdrop is open), then transition to the revealed surface.
  const isSplashChromeActive = tapPhase === 'reading' && splashCovered
  const activeChromeBg = commErrorOpen
    ? '#14161c'
    : isSplashChromeActive
      ? splashInk.color
      : chromeSurfaceBg
  const activeColorSchemeDark = commErrorOpen
    ? true
    : isSplashChromeActive
      ? splashInk.text === 'text-white'
      : isBgDark

  // Preserve original document/Safari chrome styles and restore them only when leaving the NFC Tap page
  React.useEffect(() => {
    const html = document.documentElement
    const body = document.body
    const prevHtmlBg = html.style.backgroundColor
    const prevBodyBg = body.style.backgroundColor
    const prevColorScheme = html.style.colorScheme
    const prevOverscroll = body.style.overscrollBehaviorY

    const existingMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null
    const hadExistingMeta = Boolean(existingMeta)
    const prevThemeColor = existingMeta?.getAttribute('content') ?? null
    body.style.overscrollBehaviorY = 'none'

    return () => {
      html.style.backgroundColor = prevHtmlBg
      body.style.backgroundColor = prevBodyBg
      html.style.colorScheme = prevColorScheme
      body.style.overscrollBehaviorY = prevOverscroll
      document.querySelectorAll('meta[name="theme-color"]').forEach((el) => el.remove())
      if (hadExistingMeta) {
        const restored = document.createElement('meta')
        restored.name = 'theme-color'
        if (prevThemeColor !== null) {
          restored.setAttribute('content', prevThemeColor)
        }
        document.head.appendChild(restored)
      }
    }
  }, [])

  // Sync iOS Safari status bar, bottom toolbar tint, and overscroll canvas across splash -> verified.
  // Replacing the <meta name="theme-color"> node forces WebKit to fire themeColorDidChange immediately
  // instead of caching the old value until Safari is reopened.
  React.useEffect(() => {
    const html = document.documentElement
    const body = document.body
    html.style.backgroundColor = activeChromeBg
    body.style.backgroundColor = activeChromeBg
    html.style.colorScheme = activeColorSchemeDark ? 'dark' : 'light'

    document.querySelectorAll('meta[name="theme-color"]').forEach((el) => el.remove())
    const freshMeta = document.createElement('meta')
    freshMeta.name = 'theme-color'
    freshMeta.content = activeChromeBg
    document.head.appendChild(freshMeta)
  }, [activeChromeBg, activeColorSchemeDark])

  // Load or swap the randomized background pattern once the ink splash completely blocks the screen
  const handleSplashInComplete = React.useCallback(() => {
    setSplashCovered(true)
    setBgPattern((prev) => pickRandomBgPattern(isDarkRef.current, prev?.pattern))
  }, [])

  // Safety net: ensure a background is chosen if verification finishes before splash-in (e.g. throttled tab)
  React.useEffect(() => {
    if (tapPhase === 'verified') {
      setBgPattern((prev) => prev ?? pickRandomBgPattern(isDarkRef.current))
    }
  }, [tapPhase])

  // Swap to a dark-safe pattern if the device switches into dark mode while a light-only pattern is active
  React.useEffect(() => {
    if (isDark && bgPattern?.lightOnly) {
      setBgPattern((prev) => pickRandomBgPattern(true, prev?.pattern))
    }
  }, [isDark, bgPattern?.lightOnly])

  const commErrorRate = passModel?.commErrorRate ?? DEFAULT_COMM_ERROR_RATE

  // Replay the Apple Pay top-sensor reader -> verified (or Splatoon 3 comm error dialog!) on mount or tap
  React.useEffect(() => {
    setTapPhase('reading')
    setSplashMounted(true)
    setSplashCovered(false)
    setCommErrorOpen(false)
    setChromeVisible(false)
    setShowAppFallback(false)
    setDetailsLoaded(false)
    setSheetExpanded(false)
    setDragExtraPx(null)
    lockedSlotHeightRef.current = null
    setLockedSlotHeight(null)
    if (unlockSlotTimerRef.current !== null) {
      window.clearTimeout(unlockSlotTimerRef.current)
      unlockSlotTimerRef.current = null
    }
    const readingDurationMs =
      READING_MIN_MS + Math.floor(Math.random() * (READING_MAX_MS - READING_MIN_MS + 1))
    const timer = window.setTimeout(() => {
      const isCommError = commErrorRate > 0 && Math.random() < commErrorRate / 100
      if (isCommError) {
        setCommErrorOpen(true)
      } else {
        setTapTime(new Date())
        setTapPhase('verified')
      }
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(isCommError ? [28, 45, 28] : [12, 32, 18])
        }
      } catch {
        // Ignore browsers blocking vibration without user gesture
      }
    }, readingDurationMs)
    return () => window.clearTimeout(timer)
  }, [templateId, tapKey, commErrorRate])

  /* Ambient loading glow loop (disabled for now; uncomment to re-enable)
  React.useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (tapPhase !== 'reading') {
      setPrimaryGlow(FADED_PRIMARY_GLOW)
      setBloomGlow(FADED_BLOOM_GLOW)
      return
    }

    if (prefersReducedMotion) {
      setPrimaryGlow(REDUCED_MOTION_READING_GLOW)
      setBloomGlow(FADED_BLOOM_GLOW)
      return
    }

    let cancelled = false
    let primaryTimer: number | null = null
    let bloomTimer: number | null = null
    let primaryInhale = Math.random() < 0.7
    let bloomInhale = !primaryInhale

    const stepPrimary = () => {
      if (cancelled) return
      const next = nextPrimaryGlowState(primaryInhale)
      primaryInhale = !primaryInhale
      setPrimaryGlow(next)
      primaryTimer = window.setTimeout(stepPrimary, next.durationMs)
    }

    const stepBloom = () => {
      if (cancelled) return
      const next = nextBloomGlowState(bloomInhale)
      bloomInhale = !bloomInhale
      setBloomGlow(next)
      bloomTimer = window.setTimeout(stepBloom, next.durationMs)
    }

    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return
      stepPrimary()
      stepBloom()
    })

    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
      if (primaryTimer !== null) window.clearTimeout(primaryTimer)
      if (bloomTimer !== null) window.clearTimeout(bloomTimer)
    }
  }, [tapPhase, tapKey])
  */

  // Reveal recorded pass text fields shortly after the ink splash clears so layout stays stable during the wipe
  React.useEffect(() => {
    if (tapPhase !== 'verified' || splashMounted || !passModel || passModel.details.length === 0) {
      if (tapPhase !== 'verified') {
        setDetailsLoaded(false)
      }
      return
    }
    const fetchDelayMs =
      DETAILS_FETCH_MIN_MS +
      Math.floor(Math.random() * (DETAILS_FETCH_MAX_MS - DETAILS_FETCH_MIN_MS + 1))
    const timer = window.setTimeout(() => {
      setDetailsLoaded(true)
    }, fetchDelayMs)
    return () => window.clearTimeout(timer)
  }, [tapPhase, splashMounted, tapKey, passModel])

  // Dynamically measure available viewport height for the info section and full expanded height
  const measureDetails = React.useCallback(() => {
    const dl = detailsListRef.current
    if (!dl || !passModel || passModel.details.length === 0) {
      setDetailsMetrics({ collapsedMaxPx: 118, expandedMaxPx: 118, overflows: false })
      return
    }
    const viewportH = typeof window !== 'undefined' ? window.innerHeight : 720
    const cardH = cardWrapRef.current?.offsetHeight ?? 220
    const statusH = statusWrapRef.current?.offsetHeight ?? 104
    const sheetChromeH =
      (sheetHeaderRef.current?.offsetHeight ?? 48) +
      (sheetActionRef.current?.offsetHeight ?? 68) +
      44
    // Main vertical padding + two flex gaps + details top spacing
    const layoutOverhead = 116
    const availableForDetails = Math.max(
      72,
      Math.floor(viewportH - cardH - statusH - sheetChromeH - layoutOverhead)
    )
    const fullScrollH = dl.scrollHeight
    const maxViewportExpandedPx = Math.max(
      availableForDetails + 64,
      Math.floor(viewportH - sheetChromeH - 56)
    )
    const expandedMaxPx = Math.min(fullScrollH, maxViewportExpandedPx)
    const overflows = fullScrollH > availableForDetails + 6
    setDetailsMetrics((prev) => {
      if (
        prev.collapsedMaxPx === availableForDetails &&
        prev.expandedMaxPx === expandedMaxPx &&
        prev.overflows === overflows
      ) {
        return prev
      }
      return { collapsedMaxPx: availableForDetails, expandedMaxPx, overflows }
    })
  }, [passModel])

  React.useLayoutEffect(() => {
    if (tapPhase !== 'verified' || !passModel || passModel.details.length === 0) {
      setDetailsMetrics({ collapsedMaxPx: 118, expandedMaxPx: 118, overflows: false })
      return
    }
    measureDetails()
    const rafId = window.requestAnimationFrame(measureDetails)
    const dl = detailsListRef.current
    let ro: ResizeObserver | null = null
    if (dl && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measureDetails)
      ro.observe(dl)
    }
    window.addEventListener('resize', measureDetails)
    return () => {
      window.cancelAnimationFrame(rafId)
      ro?.disconnect()
      window.removeEventListener('resize', measureDetails)
    }
  }, [tapPhase, detailsLoaded, passModel, locale, measureDetails])

  // Clean up pending slot-unlock timer on unmount
  React.useEffect(() => {
    return () => {
      if (unlockSlotTimerRef.current !== null) {
        window.clearTimeout(unlockSlotTimerRef.current)
      }
    }
  }, [])

  const canExpandDetails =
    tapPhase === 'verified' && detailsLoaded && detailsMetrics.overflows
  const expandTravelPx = Math.max(
    0,
    detailsMetrics.expandedMaxPx - detailsMetrics.collapsedMaxPx
  )

  const lockSlotHeight = React.useCallback(() => {
    if (unlockSlotTimerRef.current !== null) {
      window.clearTimeout(unlockSlotTimerRef.current)
      unlockSlotTimerRef.current = null
    }
    if (lockedSlotHeightRef.current === null && sheetSlotRef.current) {
      const h = sheetSlotRef.current.getBoundingClientRect().height
      if (h > 0) {
        lockedSlotHeightRef.current = h
        setLockedSlotHeight(h)
      }
    }
  }, [])

  const expandSheet = React.useCallback(() => {
    if (!canExpandDetails) return
    lockSlotHeight()
    setDragExtraPx(null)
    setSheetExpanded(true)
    if (!showAppFallback) {
      setChromeVisible(false)
    }
  }, [canExpandDetails, lockSlotHeight, showAppFallback])

  const collapseSheet = React.useCallback(() => {
    setDragExtraPx(null)
    setSheetExpanded(false)
    if (unlockSlotTimerRef.current !== null) {
      window.clearTimeout(unlockSlotTimerRef.current)
    }
    unlockSlotTimerRef.current = window.setTimeout(() => {
      unlockSlotTimerRef.current = null
      lockedSlotHeightRef.current = null
      setLockedSlotHeight(null)
    }, 400)
  }, [])

  // Allow Escape key to collapse an expanded pass sheet
  React.useEffect(() => {
    if (!sheetExpanded) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        collapseSheet()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [sheetExpanded, collapseSheet])

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (!canExpandDetails || expandTravelPx <= 0) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const target = e.target as HTMLElement | null
    if (target?.closest('a, button:not([data-sheet-handle])')) return
    sheetDragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: performance.now(),
      vy: 0,
      startExpanded: sheetExpanded,
      active: false,
      latestExtraPx: sheetExpanded ? expandTravelPx : 0,
    }
  }

  const handleSheetPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = sheetDragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const dyFromStart = drag.startY - e.clientY

    if (!drag.active) {
      if (Math.abs(dyFromStart) < 6) return
      drag.active = true
      suppressHandleClickRef.current = true
      lockSlotHeight()
      if (!showAppFallback) {
        setChromeVisible(false)
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // Ignore if capture is unavailable
      }
    }

    const now = performance.now()
    const dt = Math.max(1, now - drag.lastTime)
    drag.vy = (drag.lastY - e.clientY) / dt
    drag.lastY = e.clientY
    drag.lastTime = now

    const base = drag.startExpanded ? expandTravelPx : 0
    const nextExtra = Math.min(expandTravelPx, Math.max(0, base + dyFromStart))
    drag.latestExtraPx = nextExtra
    setDragExtraPx(nextExtra)
  }

  const finishSheetDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = sheetDragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    sheetDragRef.current = null
    if (!drag.active) return

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId)
      }
    } catch {
      // Ignore capture release errors
    }

    const shouldExpand =
      drag.vy > 0.35
        ? true
        : drag.vy < -0.35
          ? false
          : drag.startExpanded
            ? drag.latestExtraPx > expandTravelPx * 0.68
            : drag.latestExtraPx > expandTravelPx * 0.32

    if (shouldExpand) {
      expandSheet()
    } else {
      collapseSheet()
    }
    window.setTimeout(() => {
      suppressHandleClickRef.current = false
    }, 0)
  }

  const scheduleChromeAutoHide = React.useCallback(() => {
    if (chromeHideTimerRef.current !== null) {
      window.clearTimeout(chromeHideTimerRef.current)
      chromeHideTimerRef.current = null
    }
    if (chromePinnedRef.current || showAppFallback) return
    chromeHideTimerRef.current = window.setTimeout(() => {
      chromeHideTimerRef.current = null
      if (!chromePinnedRef.current) {
        setChromeVisible(false)
      }
    }, CHROME_AUTO_HIDE_MS)
  }, [showAppFallback])

  // Reveal the top header & bottom "Make Your Own" link on interaction, then auto-hide after inactivity
  React.useEffect(() => {
    if (tapPhase !== 'verified' || showAppFallback || sheetExpanded || dragExtraPx !== null) {
      if (chromeHideTimerRef.current !== null) {
        window.clearTimeout(chromeHideTimerRef.current)
        chromeHideTimerRef.current = null
      }
      if (tapPhase !== 'verified') {
        chromePinnedRef.current = false
      }
      return
    }
    const handleInteraction = (e: Event) => {
      if (
        canExpandDetails &&
        sheetSlotRef.current &&
        e.target instanceof Node &&
        sheetSlotRef.current.contains(e.target)
      ) {
        return
      }
      setChromeVisible(true)
      scheduleChromeAutoHide()
    }
    window.addEventListener('pointerdown', handleInteraction, { passive: true })
    window.addEventListener('wheel', handleInteraction, { passive: true })
    window.addEventListener('touchmove', handleInteraction, { passive: true })
    window.addEventListener('scroll', handleInteraction, { passive: true })
    window.addEventListener('keydown', handleInteraction)
    return () => {
      window.removeEventListener('pointerdown', handleInteraction)
      window.removeEventListener('wheel', handleInteraction)
      window.removeEventListener('touchmove', handleInteraction)
      window.removeEventListener('scroll', handleInteraction)
      window.removeEventListener('keydown', handleInteraction)
      if (chromeHideTimerRef.current !== null) {
        window.clearTimeout(chromeHideTimerRef.current)
        chromeHideTimerRef.current = null
      }
    }
  }, [
    tapPhase,
    showAppFallback,
    sheetExpanded,
    dragExtraPx,
    canExpandDetails,
    scheduleChromeAutoHide,
  ])

  const handleChromePointerEnter = () => {
    chromePinnedRef.current = true
    if (chromeHideTimerRef.current !== null) {
      window.clearTimeout(chromeHideTimerRef.current)
      chromeHideTimerRef.current = null
    }
  }

  const handleChromePointerLeave = () => {
    chromePinnedRef.current = false
    if (tapPhase === 'verified' && chromeVisible) {
      scheduleChromeAutoHide()
    }
  }

  // Preload card artwork silently during the reading phase so it reveals instantly on verify
  React.useEffect(() => {
    const src = passModel?.cardImageUrl
    if (!src) {
      setImageLoaded(true)
      return
    }
    const existingImg = imgRef.current
    if (existingImg && existingImg.complete && existingImg.naturalWidth > 0) {
      setImageLoaded(true)
      return
    }
    setImageLoaded(false)
    let cancelled = false
    const preloader = new Image()
    preloader.onload = () => {
      if (!cancelled) setImageLoaded(true)
    }
    preloader.onerror = () => {
      if (!cancelled) setImageLoaded(true)
    }
    preloader.src = src
    return () => {
      cancelled = true
    }
  }, [passModel?.cardImageUrl])

  const replayTap = () => {
    setTapKey((prev) => prev + 1)
  }

  const handleCardPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse') return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    setTilt({ rx: -y * 8, ry: x * 10 })
  }

  const resetTilt = () => setTilt({ rx: 0, ry: 0 })

  const primaryLaunchUrl = passModel?.payload?.actionUrl ?? getNintendoAppLaunchUrl(platform)

  if (!template || !passModel) {
    if (isHydrating) {
      return (
        <div
          className={`flex min-h-dvh items-center justify-center ${
            isDark ? 'text-white' : 'text-[#11131a]'
          }`}
          style={{ backgroundColor: surfaceBg }}
        >
          <Loader variant="blue" size="2em" />
        </div>
      )
    }

    return (
      <div
        className={`flex min-h-dvh flex-col items-center justify-center px-6 text-center ${
          isDark ? 'text-white' : 'text-[#11131a]'
        }`}
        style={{ backgroundColor: surfaceBg }}
      >
        <div
          className={`max-w-sm space-y-4 rounded-3xl border p-6 backdrop-blur-xl ${
            isDark
              ? 'border-white/10 bg-white/5'
              : 'border-black/[0.08] bg-white/80 shadow-[0_12px_28px_rgba(15,23,42,0.06)]'
          }`}
        >
          <Nfc className={`mx-auto h-8 w-8 ${isDark ? 'text-white/50' : 'text-[#11131a]/45'}`} />
          <h1 className="text-lg font-extrabold">{t('nfcTap.notFoundTitle')}</h1>
          <p className={`text-xs ${isDark ? 'text-white/65' : 'text-[#11131a]/60'}`}>
            {t('nfcTap.notFoundDescription')}
          </p>
          <a
            href={buildHashPath({ page: 'home' })}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition-transform hover:scale-[1.02] ${
              isDark ? 'bg-white text-[#090b10]' : 'bg-[#11131a] text-white'
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('nfcTap.backToStudio')}</span>
          </a>
        </div>
      </div>
    )
  }

  const orgName = getLocalizedText(template.organization, locale)
  const cardName = getLocalizedText(template.name, locale)
  const showChrome = tapPhase === 'verified' && (chromeVisible || showAppFallback)
  const cornerWidthPct = (IC_CARD_CORNER_RADIUS_MM / template.physicalSizeMm.width) * 100
  const cornerHeightPct = (IC_CARD_CORNER_RADIUS_MM / template.physicalSizeMm.height) * 100
  const cardCornerRadius = `${cornerWidthPct.toFixed(3)}% / ${cornerHeightPct.toFixed(3)}%`

  const isDraggingSheet = dragExtraPx !== null
  const isSheetElevated = lockedSlotHeight !== null
  const currentExtraPx =
    dragExtraPx !== null ? dragExtraPx : sheetExpanded ? expandTravelPx : 0
  const expandProgress =
    expandTravelPx > 0 ? Math.min(1, Math.max(0, currentExtraPx / expandTravelPx)) : 0
  const currentDetailsMaxPx = detailsMetrics.collapsedMaxPx + currentExtraPx

  return (
    <div
      className={`nfc-tap-root relative flex min-h-dvh flex-col overflow-x-hidden transition-colors duration-300 ${
        isDark
          ? 'text-white selection:bg-white/20'
          : 'nfc-tap-light text-[#11131a] selection:bg-black/10'
      } ${isBgDark ? '' : 'nfc-tap-bg-light'}`}
      style={
        {
          backgroundColor: surfaceBg,
          '--nfc-accent': bgAccentTheme.hex,
          '--nfc-accent-rgb': bgAccentTheme.rgb,
        } as React.CSSProperties
      }
    >
      {/* Randomized Splatoon UI section pattern background (mounts once ink splash covers the viewport) */}
      {bgPattern && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
          style={{ opacity: bgPattern.opacity }}
        >
          <Section
            as="div"
            pattern={bgPattern.pattern}
            className="h-full w-full !p-0"
          />
        </div>
      )}

      {/* Splatoon-style WebGL ink splash page transition: splashes in on load, wipes away on verify */}
      {splashMounted && (
        <InkSplashOverlay
          state={tapPhase === 'reading' ? 'in' : 'out'}
          color={splashInk.color}
          seed={tapKey}
          onInComplete={handleSplashInComplete}
          onOutComplete={() => setSplashMounted(false)}
          className="z-40"
        />
      )}

      {/* Ambient loading glow (disabled for now; uncomment to re-enable)
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden"
      >
        <div
          className="nfc-ambient-glow aspect-square w-[min(86vw,440px)] will-change-[transform,opacity]"
          style={{
            background: accentTheme.glowBg,
            opacity: primaryGlow.opacity,
            transform: `translate3d(${primaryGlow.x.toFixed(2)}%, ${primaryGlow.y.toFixed(2)}%, 0) scale(${primaryGlow.scaleX.toFixed(3)}, ${primaryGlow.scaleY.toFixed(3)})`,
            transition: `transform ${primaryGlow.durationMs}ms ${
              tapPhase === 'reading'
                ? 'cubic-bezier(0.45, 0.05, 0.55, 0.95)'
                : 'cubic-bezier(0.22, 1, 0.36, 1)'
            }, opacity ${primaryGlow.durationMs}ms ${
              tapPhase === 'reading'
                ? 'cubic-bezier(0.45, 0.05, 0.55, 0.95)'
                : 'cubic-bezier(0.22, 1, 0.36, 1)'
            }`,
          }}
        />
        <div
          className="nfc-ambient-glow nfc-ambient-bloom absolute aspect-square w-[min(92vw,480px)] blur-3xl will-change-[transform,opacity]"
          style={{
            opacity: bloomGlow.opacity,
            transform: `translate3d(${bloomGlow.x.toFixed(2)}%, ${bloomGlow.y.toFixed(2)}%, 0) scale(${bloomGlow.scaleX.toFixed(3)}, ${bloomGlow.scaleY.toFixed(3)})`,
            transition: `transform ${bloomGlow.durationMs}ms ${
              tapPhase === 'reading'
                ? 'cubic-bezier(0.45, 0.05, 0.55, 0.95)'
                : 'cubic-bezier(0.22, 1, 0.36, 1)'
            }, opacity ${bloomGlow.durationMs}ms ${
              tapPhase === 'reading'
                ? 'cubic-bezier(0.45, 0.05, 0.55, 0.95)'
                : 'cubic-bezier(0.22, 1, 0.36, 1)'
            }`,
          }}
        />
      </div>
      */}

      {/* Top header — takes 0px until user interacts, then smoothly expands & nudges card down */}
      <div
        aria-hidden={!showChrome}
        onPointerEnter={handleChromePointerEnter}
        onPointerLeave={handleChromePointerLeave}
        className={`relative z-10 grid transition-[grid-template-rows,opacity] duration-400 ease-out motion-reduce:transition-none ${
          showChrome
            ? 'grid-rows-[1fr] opacity-100'
            : 'pointer-events-none grid-rows-[0fr] opacity-0 select-none'
        }`}
      >
        <div className="overflow-hidden">
          <header
            className={`mx-auto flex w-full max-w-md items-center justify-between gap-2 px-5 pt-4 pb-1 transition-transform duration-400 ease-out motion-reduce:transition-none ${
              showChrome ? 'translate-y-0' : '-translate-y-2'
            }`}
          >
            <a
              href={buildHashPath({ page: 'home' })}
              tabIndex={showChrome ? 0 : -1}
              className={`font-heading min-w-0 truncate text-lg font-normal tracking-wide transition-colors ${
                isBgDark
                  ? 'text-white/85 hover:text-white'
                  : 'text-[#11131a]/80 hover:text-[#11131a]'
              }`}
            >
              {t('app.title')}
            </a>

            <SegmentedControl
              appearance="track"
              density="compact"
              value={locale}
              onValueChange={(next) => setLocale(next as Locale)}
              aria-label={t('nav.language')}
              className="shrink-0 opacity-75 transition-opacity hover:opacity-100 focus-within:opacity-100"
              style={{ '--segmented-control-track-width': '3rem' } as React.CSSProperties}
            >
              {SUPPORTED_LOCALES.map((item) => (
                <SegmentedControlItem
                  key={item.code}
                  value={item.code}
                  tabIndex={showChrome ? undefined : -1}
                >
                  {item.shortLabel}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </header>
        </div>
      </div>

      {/* Main Wallet Pass Stage — edge-to-edge until header/footer expand on interaction */}
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-between gap-6 px-5 pt-5 pb-6">
        {/* Physical Card Showcase — fades in from the top once identity is verified */}
        <div
          ref={cardWrapRef}
          aria-hidden={tapPhase !== 'verified'}
          className={`nfc-perspective relative z-10 w-full ${
            tapPhase === 'verified' ? '' : 'pointer-events-none select-none'
          }`}
        >
          <div className={tapPhase === 'verified' ? 'nfc-card-reveal' : 'opacity-0'}>
            <CardImage className="overflow-visible transition-transform duration-300 ease-out hover:[transform:rotate(0deg)]">
              <button
                type="button"
                tabIndex={tapPhase === 'verified' ? 0 : -1}
                onClick={replayTap}
                onPointerMove={handleCardPointerMove}
                onPointerLeave={resetTilt}
                title={t('nfcTap.tapCardHint')}
                className={`group relative block w-full cursor-pointer overflow-hidden transition-transform duration-200 ease-out focus:outline-none focus-visible:ring-2 ${
                  isBgDark
                    ? 'bg-white/5 focus-visible:ring-white'
                    : 'bg-black/5 focus-visible:ring-[#11131a]'
                } ${bgAccentTheme.cardShadow}`}
                style={{
                  aspectRatio: `${template.physicalSizeMm.width} / ${template.physicalSizeMm.height}`,
                  borderRadius: cardCornerRadius,
                  transform:
                    tilt.rx !== 0 || tilt.ry !== 0
                      ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.01)`
                      : undefined,
                }}
              >
                {!imageLoaded && (
                  <div
                    className={`absolute inset-0 flex items-center justify-center ${
                      isDark ? 'bg-white/5' : 'bg-black/5'
                    }`}
                  >
                    <Loader
                      size="1.8em"
                      style={
                        {
                          '--color': accentTheme.hex,
                          '--loader-shadow': 'transparent',
                        } as React.CSSProperties
                      }
                    />
                  </div>
                )}

                {passModel.cardImageUrl && (
                  <img
                    ref={imgRef}
                    src={passModel.cardImageUrl}
                    alt={`${orgName} — ${cardName}`}
                    onLoad={() => setImageLoaded(true)}
                    onError={() => setImageLoaded(true)}
                    className={`h-full w-full object-cover transition-opacity duration-300 ${
                      imageLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}

                {/* Holographic sheen sweep on reveal (disabled for now; uncomment to re-enable)
                {tapPhase === 'verified' && (
                  <div
                    key={`sheen-${tapKey}`}
                    aria-hidden="true"
                    className={`nfc-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent to-transparent ${
                      isDark ? 'via-white/45' : 'via-white/60'
                    }`}
                  />
                )}
                */}
              </button>
            </CardImage>
          </div>
        </div>

        {/* Apple Pay Contactless Reader Ring -> 360° Confirmation Ring & Checkmark */}
        <div
          ref={statusWrapRef}
          className={`relative flex flex-col items-center gap-2.5 text-center ${
            tapPhase === 'reading' ? 'z-50' : 'z-10'
          }`}
        >
          <div className="relative flex h-14 w-14 items-center justify-center">
            {tapPhase === 'reading' ? (
              <span className="relative flex h-14 w-14 items-center justify-center">
                <Loader animation="morph" size="3em" />
              </span>
            ) : (
              <div
                key={`verified-${tapKey}`}
                className="relative flex h-14 w-14 items-center justify-center"
              >
                <svg
                  viewBox="0 0 56 56"
                  fill="none"
                  className="relative h-14 w-14"
                  aria-hidden="true"
                >
                  <circle
                    cx="28"
                    cy="28"
                    r="24"
                    stroke="var(--nfc-accent)"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    className="nfc-ring-draw"
                  />
                  <path
                    d="M18.5 28.8L24.8 35.1L37.8 21.8"
                    stroke="var(--nfc-accent)"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="nfc-check-path"
                  />
                </svg>
              </div>
            )}
          </div>

          <div key={`status-${tapKey}-${tapPhase}`} className="nfc-status-fade space-y-0.5">
            <p
              className={`text-sm font-extrabold tracking-wide ${
                tapPhase === 'reading'
                  ? splashInk.text
                  : isBgDark
                    ? 'text-white'
                    : 'text-[#11131a]'
              }`}
            >
              {tapPhase === 'reading' ? t('nfcTap.statusReading') : t('nfcTap.statusVerified')}
            </p>
            <p
              className={`text-xs font-medium ${
                tapPhase === 'reading'
                  ? splashInk.subtext
                  : isBgDark
                    ? 'text-white/55'
                    : 'text-[#11131a]/55'
              }`}
            >
              {tapPhase === 'reading'
                ? t('nfcTap.statusHoldNear')
                : `${t('nfcTap.checkedInAt', { time: formatTapTime(tapTime, locale) })}`}
            </p>
          </div>
        </div>

        {/* Transparent click-outside overlay when expanded — tap outside to collapse */}
        {canExpandDetails && sheetExpanded && (
          <div
            aria-hidden="true"
            onClick={collapseSheet}
            className="fixed inset-0 z-20"
          />
        )}

        {/* Wallet-style Pass Details & "Top Up / Launch App" Action Sheet anchored near bottom */}
        <div
          ref={sheetSlotRef}
          className="relative z-30 w-full"
          style={lockedSlotHeight !== null ? { height: `${lockedSlotHeight}px` } : undefined}
        >
          <TornCard
            variant="a"
            rotation="0deg"
            background={accentTheme.panelColor}
            showTape={false}
            aria-hidden={tapPhase !== 'verified'}
            onPointerDown={handleSheetPointerDown}
            onPointerMove={handleSheetPointerMove}
            onPointerUp={finishSheetDrag}
            onPointerCancel={finishSheetDrag}
            className={`nfc-torn-panel text-left ${
              canExpandDetails ? 'nfc-torn-panel-expandable' : ''
            } ${isSheetElevated ? '!absolute inset-x-0 bottom-0' : 'relative'} ${
              tapPhase === 'verified'
                ? 'nfc-sheet-enter'
                : 'pointer-events-none opacity-0 select-none'
            }`}
          >
            <div className="relative z-10">
              {canExpandDetails && (
                <button
                  type="button"
                  data-sheet-handle="true"
                  onClick={() => {
                    if (suppressHandleClickRef.current) {
                      suppressHandleClickRef.current = false
                      return
                    }
                    if (sheetExpanded) collapseSheet()
                    else expandSheet()
                  }}
                  aria-expanded={sheetExpanded}
                  aria-label={
                    sheetExpanded ? t('nfcTap.collapseDetails') : t('nfcTap.expandDetails')
                  }
                  className={`mx-auto mb-2 flex w-full cursor-grab items-center justify-center rounded-lg py-1 touch-none active:cursor-grabbing focus:outline-none focus-visible:ring-2 ${
                    isDark ? 'focus-visible:ring-white/40' : 'focus-visible:ring-black/30'
                  }`}
                >
                  <span
                    className={`h-1 w-9 rounded-full transition-colors ${
                      isDark
                        ? 'bg-white/30 hover:bg-white/50'
                        : 'bg-black/20 hover:bg-black/35'
                    }`}
                  />
                </button>
              )}

              <div
                ref={sheetHeaderRef}
                className={`flex items-start justify-between gap-3 ${
                  canExpandDetails ? 'touch-none select-none' : ''
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <p
                    className={`text-xs font-bold tracking-wider uppercase ${
                      isDark ? 'text-white/55' : 'text-[#11131a]/50'
                    }`}
                  >
                    {orgName}
                  </p>
                  <h1
                    className={`truncate text-lg font-extrabold ${
                      isDark ? 'text-white' : 'text-[#11131a]'
                    }`}
                  >
                    {cardName}
                  </h1>
                </div>

                <Badge
                  variant="torn"
                  color={STICKER_BADGE_COLORS[passModel.accent] ?? 'blue'}
                  className={passModel.accent === 'orange' ? 'nfc-sticker-badge-orange' : undefined}
                >
                  <span className="inline-flex items-center gap-1">
                    <Nfc className="h-3 w-3 shrink-0" />
                    <span>{t('nfcTap.passBadge')}</span>
                  </span>
                </Badge>
              </div>

              {/* Optional recorded card text fields — expand in shortly after the panel lands */}
              {passModel.details.length > 0 && (
                <div
                  aria-hidden={!detailsLoaded}
                  className={`grid transition-[grid-template-rows,opacity] duration-400 ease-out motion-reduce:transition-none ${
                    detailsLoaded
                      ? 'grid-rows-[1fr] opacity-100'
                      : 'pointer-events-none grid-rows-[0fr] opacity-0 select-none'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="relative pt-3.5">
                      <dl
                        ref={detailsListRef}
                        className={`divide-y border-y py-0.5 ${
                          isDark
                            ? 'divide-white/8 border-white/10'
                            : 'divide-black/[0.07] border-black/[0.09]'
                        } ${
                          canExpandDetails
                            ? `overflow-hidden touch-none select-none ${
                                isDraggingSheet
                                  ? ''
                                  : 'transition-[max-height] duration-380 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
                              }`
                            : ''
                        }`}
                        style={
                          canExpandDetails
                            ? { maxHeight: `${Math.round(currentDetailsMaxPx)}px` }
                            : undefined
                        }
                      >
                        {passModel.details.map((row, index) => (
                          <div
                            key={row.id}
                            className={`flex items-baseline justify-between gap-4 py-1.5 text-xs ${
                              detailsLoaded ? 'nfc-detail-row' : 'opacity-0'
                            }`}
                            style={
                              detailsLoaded
                                ? { animationDelay: `${60 + index * 45}ms` }
                                : undefined
                            }
                          >
                            <dt
                              className={`shrink-0 font-semibold ${
                                isDark ? 'text-white/50' : 'text-[#11131a]/50'
                              }`}
                            >
                              {getLocalizedText(row.label, locale)}
                            </dt>
                            <dd
                              className={`min-w-0 text-right font-bold break-words ${
                                isDark ? 'text-white/95' : 'text-[#11131a]/90'
                              }`}
                            >
                              {row.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      {canExpandDetails && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-8 transition-opacity duration-200 motion-reduce:transition-none"
                          style={{
                            background: `linear-gradient(to bottom, transparent 0%, ${accentTheme.panelColor} 100%)`,
                            opacity: expandProgress < 0.15 ? 1 : 0,
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Primary Splatoon UI button (launches Nintendo Switch App) */}
              <div ref={sheetActionRef} className="pt-4">
                <Button
                  variant={passModel.accent}
                  size="sm"
                  hasChevron={true}
                  leftIcon={<Smartphone className="h-4 w-4" />}
                  className="nfc-launch-btn w-full !shadow-none"
                  tabIndex={tapPhase === 'verified' ? 0 : -1}
                  render={
                    <a
                      href={primaryLaunchUrl}
                      target={platform === 'desktop' ? '_blank' : undefined}
                      rel={platform === 'desktop' ? 'noreferrer' : undefined}
                    />
                  }
                  onClick={() => {
                    setShowAppFallback(true)
                    setChromeVisible(true)
                  }}
                >
                  {t('nfcTap.launchNintendoApp')}
                </Button>

                <div
                  aria-hidden={!showAppFallback}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                    showAppFallback
                      ? 'grid-rows-[1fr] opacity-100'
                      : 'pointer-events-none grid-rows-[0fr] opacity-0 select-none'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div
                      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2.5 text-[11px] font-semibold ${
                        isDark ? 'text-white/55' : 'text-[#11131a]/50'
                      }`}
                    >
                      <a
                        href={NSO_APP_STORE_URL}
                        tabIndex={tapPhase === 'verified' && showAppFallback ? 0 : -1}
                        target="_blank"
                        rel="noreferrer"
                        className={`inline-flex items-center gap-0.5 underline underline-offset-2 transition-colors ${
                          isDark ? 'text-white/80' : 'text-[#11131a]/75'
                        } ${accentTheme.linkHover}`}
                      >
                        <span>App Store</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <span aria-hidden="true">·</span>
                      <a
                        href={NSO_PLAY_STORE_URL}
                        tabIndex={tapPhase === 'verified' && showAppFallback ? 0 : -1}
                        target="_blank"
                        rel="noreferrer"
                        className={`inline-flex items-center gap-0.5 underline underline-offset-2 transition-colors ${
                          isDark ? 'text-white/80' : 'text-[#11131a]/75'
                        } ${accentTheme.linkHover}`}
                      >
                        <span>Google Play</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TornCard>
        </div>
      </main>

      {/* Bottom subtle studio link — takes 0px until user interacts, then smoothly expands & nudges panel up */}
      <div
        aria-hidden={!showChrome}
        onPointerEnter={handleChromePointerEnter}
        onPointerLeave={handleChromePointerLeave}
        className={`relative z-10 grid transition-[grid-template-rows,opacity] duration-400 ease-out motion-reduce:transition-none ${
          showChrome
            ? 'grid-rows-[1fr] opacity-100'
            : 'pointer-events-none grid-rows-[0fr] opacity-0 select-none'
        }`}
      >
        <div className="overflow-hidden">
          <footer
            className={`mx-auto flex w-full max-w-md justify-center px-5 pt-0 pb-5 transition-transform duration-400 ease-out motion-reduce:transition-none ${
              showChrome ? 'translate-y-0' : 'translate-y-2'
            }`}
          >
            <a
              href={buildHashPath({ page: 'editor', templateId: template.id })}
              tabIndex={showChrome ? 0 : -1}
              className={`inline-flex items-center gap-1 text-xs font-medium transition-colors ${
                isBgDark ? 'text-white/40' : 'text-[#11131a]/45'
              } ${bgAccentTheme.linkHover}`}
            >
              <span>{t('nfcTap.customizeOwn')}</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </footer>
        </div>
      </div>

      {/* Splatoon 3 Communication Error Easter Egg Dialog */}
      <Dialog
        open={commErrorOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setCommErrorOpen(false)
            replayTap()
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="nfc-comm-error-dialog max-w-xs !animate-none ![transform:translate(-50%,-50%)]"
        >
          <DialogHeader className="items-center pt-2 text-center">
            <DialogTitle className="text-center text-base font-extrabold text-white">
              {t('nfcTap.statusCommError')}
            </DialogTitle>
          </DialogHeader>

          <div className="flex justify-center pt-2 pb-1">
            <Button
              type="button"
              size="sm"
              variant="yellow"
              hasChevron={false}
              className="min-w-28"
              onClick={() => {
                setCommErrorOpen(false)
                replayTap()
              }}
            >
              {t('nfcTap.commErrorOk')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
export default NfcTapPage
