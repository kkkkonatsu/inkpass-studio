import * as React from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  Nfc,
  Smartphone,
} from 'lucide-react'
import { Button } from 'splatoon-ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from 'splatoon-ui/dialog'
import { Loader } from 'splatoon-ui/loader'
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
import { DEFAULT_COMM_ERROR_RATE, resolveTapPass } from './tap-pass'
import './nfc-tap.css'

interface NfcTapPageProps {
  templateId: string
  query?: string
}

interface AccentStyle {
  hex: string
  rgb: string
  glowBg: string
  cardChrome: string
  badge: string
  button: string
  ring: string
  readerBg: string
  sheetBorder: string
  activePill: string
  linkHover: string
  loaderVariant: 'default' | 'blue' | 'red'
}

const ACCENT_STYLES: Record<string, AccentStyle> = {
  orange: {
    hex: '#ff6a33',
    rgb: '242, 86, 38',
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(242, 86, 38, 0.36) 0%, rgba(201, 56, 27, 0.14) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(242,86,38,0.22)] ring-orange-400/35',
    badge: 'bg-orange-500/18 text-orange-300 ring-orange-400/35',
    button:
      'bg-gradient-to-b from-[#ff6a33] to-[#d9411a] text-white shadow-[0_8px_24px_rgba(232,78,32,0.4)] hover:brightness-110',
    ring: 'border-orange-400/80',
    readerBg: 'bg-orange-500/15 ring-orange-400/35 text-orange-200',
    sheetBorder: 'border-orange-400/20',
    activePill: 'bg-[#f05626] text-white',
    linkHover: 'hover:text-orange-300',
    loaderVariant: 'red',
  },
  blue: {
    hex: '#5578ff',
    rgb: '74, 108, 247',
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(74, 108, 247, 0.36) 0%, rgba(47, 65, 145, 0.16) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(74,108,247,0.22)] ring-blue-400/35',
    badge: 'bg-blue-500/18 text-blue-300 ring-blue-400/35',
    button:
      'bg-gradient-to-b from-[#5578ff] to-[#334ec9] text-white shadow-[0_8px_24px_rgba(68,98,214,0.42)] hover:brightness-110',
    ring: 'border-blue-400/80',
    readerBg: 'bg-blue-500/15 ring-blue-400/35 text-blue-200',
    sheetBorder: 'border-blue-400/20',
    activePill: 'bg-[#4a6cf7] text-white',
    linkHover: 'hover:text-blue-300',
    loaderVariant: 'blue',
  },
  yellow: {
    hex: '#eaff3d',
    rgb: '234, 255, 61',
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(234, 255, 61, 0.28) 0%, rgba(217, 230, 0, 0.1) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(234,255,61,0.16)] ring-yellow-300/35',
    badge: 'bg-yellow-400/15 text-yellow-200 ring-yellow-300/35',
    button:
      'bg-gradient-to-b from-[#f4ff2e] to-[#d9e600] text-[#0d0d0d] shadow-[0_8px_24px_rgba(217,230,0,0.34)] hover:brightness-105',
    ring: 'border-yellow-300/80',
    readerBg: 'bg-yellow-400/15 ring-yellow-300/35 text-yellow-200',
    sheetBorder: 'border-yellow-300/20',
    activePill: 'bg-[#eaff3d] text-[#0d0d0d]',
    linkHover: 'hover:text-yellow-200',
    loaderVariant: 'default',
  },
  green: {
    hex: '#2de39b',
    rgb: '45, 227, 155',
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(45, 227, 155, 0.3) 0%, rgba(18, 184, 122, 0.12) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(45,227,155,0.18)] ring-emerald-400/35',
    badge: 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/35',
    button:
      'bg-gradient-to-b from-[#2de39b] to-[#12b87a] text-[#062217] shadow-[0_8px_24px_rgba(18,184,122,0.36)] hover:brightness-105',
    ring: 'border-emerald-400/80',
    readerBg: 'bg-emerald-500/15 ring-emerald-400/35 text-emerald-200',
    sheetBorder: 'border-emerald-400/20',
    activePill: 'bg-[#2de39b] text-[#062217]',
    linkHover: 'hover:text-emerald-300',
    loaderVariant: 'blue',
  },
  purple: {
    hex: '#a855f7',
    rgb: '168, 85, 247',
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(168, 85, 247, 0.36) 0%, rgba(126, 34, 206, 0.14) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(168,85,247,0.22)] ring-purple-400/35',
    badge: 'bg-purple-500/18 text-purple-200 ring-purple-400/35',
    button:
      'bg-gradient-to-b from-[#a855f7] to-[#7e22ce] text-white shadow-[0_8px_24px_rgba(126,34,206,0.4)] hover:brightness-110',
    ring: 'border-purple-400/80',
    readerBg: 'bg-purple-500/15 ring-purple-400/35 text-purple-200',
    sheetBorder: 'border-purple-400/20',
    activePill: 'bg-[#a855f7] text-white',
    linkHover: 'hover:text-purple-200',
    loaderVariant: 'blue',
  },
}

const READING_MIN_MS = 480
const READING_MAX_MS = 1050
/** Auto-hide delay for the top header & bottom studio link after inactivity */
const CHROME_AUTO_HIDE_MS = 2000
/** Physical IC card (ISO/IEC 7810 ID-1 / CR80) corner radius in millimeters */
const IC_CARD_CORNER_RADIUS_MM = 3
/** Simulated remote profile lookup delay after the pass panel appears */
const DETAILS_FETCH_MIN_MS = 520
const DETAILS_FETCH_MAX_MS = 860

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
  const { getTemplateEntry, isHydrating } = useRuntimeTemplates()
  const entry = React.useMemo(() => getTemplateEntry(templateId), [getTemplateEntry, templateId])
  const template = entry?.config

  const [tapPhase, setTapPhase] = React.useState<'reading' | 'verified'>('reading')
  const [commErrorOpen, setCommErrorOpen] = React.useState(false)
  const [chromeVisible, setChromeVisible] = React.useState(false)
  const [showAppFallback, setShowAppFallback] = React.useState(false)
  const [detailsLoaded, setDetailsLoaded] = React.useState(false)
  const [tapKey, setTapKey] = React.useState(0)
  const [tapTime, setTapTime] = React.useState<Date>(() => new Date())
  const [imageLoaded, setImageLoaded] = React.useState(false)
  const [tilt, setTilt] = React.useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 })
  const imgRef = React.useRef<HTMLImageElement | null>(null)
  const chromeHideTimerRef = React.useRef<number | null>(null)
  const chromePinnedRef = React.useRef(false)

  const platform = React.useMemo(() => detectMobilePlatform(), [])
  const passModel = React.useMemo(
    () => (template ? resolveTapPass(template, query, entry?.assetOverrides) : null),
    [template, query, entry?.assetOverrides]
  )

  // Match iOS Safari status bar, bottom toolbar tint, and overscroll canvas to the dark Wallet surface
  React.useEffect(() => {
    const html = document.documentElement
    const body = document.body
    const prevHtmlBg = html.style.backgroundColor
    const prevBodyBg = body.style.backgroundColor
    const prevColorScheme = html.style.colorScheme
    const prevOverscroll = body.style.overscrollBehaviorY

    html.style.backgroundColor = '#090b10'
    body.style.backgroundColor = '#090b10'
    html.style.colorScheme = 'dark'
    body.style.overscrollBehaviorY = 'none'

    let themeMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null
    const createdMeta = !themeMeta
    const prevThemeColor = themeMeta?.getAttribute('content') ?? null
    if (!themeMeta) {
      themeMeta = document.createElement('meta')
      themeMeta.name = 'theme-color'
      document.head.appendChild(themeMeta)
    }
    themeMeta.setAttribute('content', '#090b10')

    return () => {
      html.style.backgroundColor = prevHtmlBg
      body.style.backgroundColor = prevBodyBg
      html.style.colorScheme = prevColorScheme
      body.style.overscrollBehaviorY = prevOverscroll
      if (createdMeta) {
        themeMeta?.remove()
      } else if (themeMeta) {
        if (prevThemeColor === null) {
          themeMeta.removeAttribute('content')
        } else {
          themeMeta.setAttribute('content', prevThemeColor)
        }
      }
    }
  }, [])

  const commErrorRate = passModel?.commErrorRate ?? DEFAULT_COMM_ERROR_RATE

  // Replay the Apple Pay top-sensor reader -> verified (or Splatoon 3 comm error dialog!) on mount or tap
  React.useEffect(() => {
    setTapPhase('reading')
    setCommErrorOpen(false)
    setChromeVisible(false)
    setShowAppFallback(false)
    setDetailsLoaded(false)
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

  // Reveal recorded pass text fields shortly after the panel lands (simulates remote record lookup)
  React.useEffect(() => {
    if (tapPhase !== 'verified' || !passModel || passModel.details.length === 0) {
      setDetailsLoaded(false)
      return
    }
    const fetchDelayMs =
      DETAILS_FETCH_MIN_MS +
      Math.floor(Math.random() * (DETAILS_FETCH_MAX_MS - DETAILS_FETCH_MIN_MS + 1))
    const timer = window.setTimeout(() => {
      setDetailsLoaded(true)
    }, fetchDelayMs)
    return () => window.clearTimeout(timer)
  }, [tapPhase, tapKey, passModel])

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
    if (tapPhase !== 'verified' || showAppFallback) {
      if (chromeHideTimerRef.current !== null) {
        window.clearTimeout(chromeHideTimerRef.current)
        chromeHideTimerRef.current = null
      }
      if (tapPhase !== 'verified') {
        chromePinnedRef.current = false
      }
      return
    }
    const handleInteraction = () => {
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
  }, [tapPhase, showAppFallback, scheduleChromeAutoHide])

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

  const accentTheme = ACCENT_STYLES[passModel?.accent ?? 'blue'] ?? ACCENT_STYLES.blue
  const primaryLaunchUrl = passModel?.payload?.actionUrl ?? getNintendoAppLaunchUrl(platform)

  if (!template || !passModel) {
    if (isHydrating) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#090b10] text-white">
          <Loader variant="blue" size="2em" />
        </div>
      )
    }

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#090b10] px-6 text-center text-white">
        <div className="max-w-sm space-y-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
          <Nfc className="mx-auto h-8 w-8 text-white/50" />
          <h1 className="text-lg font-extrabold">{t('nfcTap.notFoundTitle')}</h1>
          <p className="text-xs text-white/65">{t('nfcTap.notFoundDescription')}</p>
          <a
            href={buildHashPath({ page: 'home' })}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#090b10] transition-transform hover:scale-[1.02]"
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
  const panelCornerRadius = `${cornerWidthPct.toFixed(3)}cqw`

  return (
    <div
      className="nfc-tap-root relative flex min-h-dvh flex-col overflow-x-hidden bg-[#090b10] text-white selection:bg-white/20"
      style={
        {
          '--nfc-accent': accentTheme.hex,
          '--nfc-accent-rgb': accentTheme.rgb,
        } as React.CSSProperties
      }
    >
      {/* Ambient wallet glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[62vh]"
        style={{ background: accentTheme.glowBg }}
      />

      {/* Top-of-screen NFC antenna sensor field (waves radiate down from the top bezel) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[55vh] overflow-hidden"
      >
        {tapPhase === 'reading' ? (
          <React.Fragment key={`waves-${tapKey}`}>
            <div className="nfc-top-beacon absolute top-0 left-1/2 h-16 w-64 blur-xl" />
            <span className="nfc-top-wave nfc-top-wave-1" />
            <span className="nfc-top-wave nfc-top-wave-2" />
          </React.Fragment>
        ) : (
          <span key={`confirm-${tapKey}`} className="nfc-top-confirm-wave" />
        )}
      </div>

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
            className={`mx-auto flex w-full max-w-md items-center justify-between px-5 pt-4 pb-1 transition-transform duration-400 ease-out motion-reduce:transition-none ${
              showChrome ? 'translate-y-0' : '-translate-y-2'
            }`}
          >
            <a
              href={buildHashPath({ page: 'home' })}
              tabIndex={showChrome ? 0 : -1}
              className="font-heading text-lg font-normal tracking-wide text-white/85 transition-colors hover:text-white"
            >
              {t('app.title')}
            </a>

            <div
              role="group"
              aria-label={t('nav.language')}
              className="inline-flex items-center gap-0.5 rounded-full bg-white/8 p-1 ring-1 ring-white/10 backdrop-blur-md"
            >
              {SUPPORTED_LOCALES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  tabIndex={showChrome ? 0 : -1}
                  onClick={() => setLocale(item.code)}
                  className={`cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-bold transition-colors ${
                    locale === item.code
                      ? accentTheme.activePill
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  {item.shortLabel}
                </button>
              ))}
            </div>
          </header>
        </div>
      </div>

      {/* Main Wallet Pass Stage — edge-to-edge until header/footer expand on interaction */}
      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-between gap-6 px-5 pt-5 pb-6">
        {/* Physical Card Showcase — fades in from the top once identity is verified */}
        <div
          aria-hidden={tapPhase !== 'verified'}
          className={`nfc-perspective w-full ${
            tapPhase === 'verified' ? '' : 'pointer-events-none select-none'
          }`}
        >
          <div
            key={tapPhase === 'verified' ? `card-${tapKey}` : 'card-hidden'}
            className={tapPhase === 'verified' ? 'nfc-card-reveal' : 'opacity-0'}
          >
            <button
              type="button"
              tabIndex={tapPhase === 'verified' ? 0 : -1}
              onClick={replayTap}
              onPointerMove={handleCardPointerMove}
              onPointerLeave={resetTilt}
              title={t('nfcTap.tapCardHint')}
              className={`group relative block w-full cursor-pointer overflow-hidden bg-white/5 ring-1 transition-transform duration-200 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${accentTheme.cardChrome}`}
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
                <div className="absolute inset-0 flex items-center justify-center bg-white/5">
                  <Loader variant={accentTheme.loaderVariant} size="1.8em" />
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

              {/* Holographic sheen sweep on reveal */}
              {tapPhase === 'verified' && (
                <div
                  key={`sheen-${tapKey}`}
                  aria-hidden="true"
                  className="nfc-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                />
              )}

              {/* Subtle inner glass edge highlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/25"
              />
            </button>
          </div>
        </div>

        {/* Apple Pay Contactless Reader Ring -> 360° Confirmation Ring & Checkmark */}
        <div className="flex flex-col items-center gap-2.5 text-center">
          <div className="relative flex h-14 w-14 items-center justify-center">
            {tapPhase === 'reading' ? (
              <>
                <span
                  aria-hidden="true"
                  className={`nfc-ripple-1 absolute inset-0 rounded-full border ${accentTheme.ring}`}
                />
                <span
                  aria-hidden="true"
                  className={`nfc-ripple-2 absolute inset-0 rounded-full border ${accentTheme.ring}`}
                />
                <span
                  className={`relative flex h-14 w-14 items-center justify-center rounded-full ring-1 backdrop-blur-md ${accentTheme.readerBg}`}
                >
                  <svg
                    viewBox="0 0 56 56"
                    fill="none"
                    className="absolute inset-0 h-full w-full"
                    aria-hidden="true"
                  >
                    <circle
                      cx="28"
                      cy="28"
                      r="24"
                      stroke="var(--nfc-accent)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray="44 110"
                      className="nfc-reader-spin"
                    />
                  </svg>
                  <Nfc className="relative h-6 w-6" />
                </span>
              </>
            ) : (
              <div
                key={`verified-${tapKey}`}
                className="relative flex h-14 w-14 items-center justify-center"
              >
                <span
                  aria-hidden="true"
                  className="nfc-confirm-burst absolute inset-0 rounded-full border-2"
                />
                <span
                  aria-hidden="true"
                  className="nfc-disc-fill absolute inset-[2px] rounded-full"
                />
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
            <p className="text-sm font-extrabold tracking-wide text-white">
              {tapPhase === 'reading' ? t('nfcTap.statusReading') : t('nfcTap.statusVerified')}
            </p>
            <p className="text-xs font-medium text-white/55">
              {tapPhase === 'reading'
                ? t('nfcTap.statusHoldNear')
                : `${t('nfcTap.checkedInAt', { time: formatTapTime(tapTime, locale) })}`}
            </p>
          </div>
        </div>

        {/* Wallet-style Pass Details & "Top Up / Launch App" Action Sheet anchored near bottom */}
        <div className="w-full [container-type:inline-size]">
          <section
            key={tapPhase === 'verified' ? `sheet-${tapKey}` : 'sheet-hidden'}
            aria-hidden={tapPhase !== 'verified'}
            className={`w-full rounded-[14px] border bg-white/[0.06] p-5 shadow-2xl backdrop-blur-xl ${accentTheme.sheetBorder} ${
              tapPhase === 'verified'
                ? 'nfc-sheet-enter'
                : 'pointer-events-none opacity-0 select-none'
            }`}
            style={{ borderRadius: panelCornerRadius }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-bold tracking-wider text-white/55 uppercase">
                  {orgName}
                </p>
                <h1 className="truncate text-lg font-extrabold text-white">{cardName}</h1>
              </div>

              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ring-1 ${accentTheme.badge}`}
              >
                <Nfc className="h-3 w-3" />
                <span>{t('nfcTap.passBadge')}</span>
              </span>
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
                  <div className="pt-3.5">
                    <dl className="nfc-details-scroll max-h-[min(11.5rem,24dvh)] divide-y divide-white/8 overflow-y-auto overscroll-contain border-y border-white/10 py-0.5 pr-1">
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
                          <dt className="shrink-0 font-semibold text-white/50">
                            {getLocalizedText(row.label, locale)}
                          </dt>
                          <dd className="min-w-0 text-right font-bold break-words text-white/95">
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              </div>
            )}

            {/* Primary Wallet-style button (launches Nintendo Switch App) */}
            <div className="pt-4">
              <a
                href={primaryLaunchUrl}
                tabIndex={tapPhase === 'verified' ? 0 : -1}
                target={platform === 'desktop' ? '_blank' : undefined}
                rel={platform === 'desktop' ? 'noreferrer' : undefined}
                onClick={() => {
                  setShowAppFallback(true)
                  setChromeVisible(true)
                }}
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-extrabold transition-all active:scale-[0.98] ${accentTheme.button}`}
              >
                <Smartphone className="h-4 w-4 shrink-0" />
                <span>{t('nfcTap.launchNintendoApp')}</span>
                <ArrowUpRight className="h-4 w-4 shrink-0 opacity-80" />
              </a>

              <div
                aria-hidden={!showAppFallback}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                  showAppFallback
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'pointer-events-none grid-rows-[0fr] opacity-0 select-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2.5 text-[11px] font-semibold text-white/55">
                    <a
                      href={NSO_APP_STORE_URL}
                      tabIndex={tapPhase === 'verified' && showAppFallback ? 0 : -1}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center gap-0.5 text-white/80 underline underline-offset-2 transition-colors ${accentTheme.linkHover}`}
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
                      className={`inline-flex items-center gap-0.5 text-white/80 underline underline-offset-2 transition-colors ${accentTheme.linkHover}`}
                    >
                      <span>Google Play</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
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
              className={`inline-flex items-center gap-1 text-xs font-medium text-white/40 transition-colors ${accentTheme.linkHover}`}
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
