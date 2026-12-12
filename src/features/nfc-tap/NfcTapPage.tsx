import * as React from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  Nfc,
  Smartphone,
} from 'lucide-react'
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
import { resolveTapPass } from './tap-pass'
import './nfc-tap.css'

interface NfcTapPageProps {
  templateId: string
  query?: string
}

interface AccentStyle {
  glowBg: string
  cardChrome: string
  badge: string
  button: string
  ring: string
  readerBg: string
  checkCircle: string
  sheetBorder: string
  activePill: string
  linkHover: string
  loaderVariant: 'default' | 'blue' | 'red'
}

const ACCENT_STYLES: Record<string, AccentStyle> = {
  orange: {
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(242, 86, 38, 0.36) 0%, rgba(201, 56, 27, 0.14) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(242,86,38,0.22)] ring-orange-400/35',
    badge: 'bg-orange-500/18 text-orange-300 ring-orange-400/35',
    button:
      'bg-gradient-to-b from-[#ff6a33] to-[#d9411a] text-white shadow-[0_8px_24px_rgba(232,78,32,0.4)] hover:brightness-110',
    ring: 'border-orange-400/80',
    readerBg: 'bg-orange-500/15 ring-orange-400/35 text-orange-200',
    checkCircle:
      'bg-gradient-to-b from-[#ff6a33] to-[#d9411a] text-white shadow-[0_0_28px_rgba(242,86,38,0.5)]',
    sheetBorder: 'border-orange-400/20',
    activePill: 'bg-[#f05626] text-white',
    linkHover: 'hover:text-orange-300',
    loaderVariant: 'red',
  },
  blue: {
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(74, 108, 247, 0.36) 0%, rgba(47, 65, 145, 0.16) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(74,108,247,0.22)] ring-blue-400/35',
    badge: 'bg-blue-500/18 text-blue-300 ring-blue-400/35',
    button:
      'bg-gradient-to-b from-[#5578ff] to-[#334ec9] text-white shadow-[0_8px_24px_rgba(68,98,214,0.42)] hover:brightness-110',
    ring: 'border-blue-400/80',
    readerBg: 'bg-blue-500/15 ring-blue-400/35 text-blue-200',
    checkCircle:
      'bg-gradient-to-b from-[#5578ff] to-[#334ec9] text-white shadow-[0_0_28px_rgba(74,108,247,0.5)]',
    sheetBorder: 'border-blue-400/20',
    activePill: 'bg-[#4a6cf7] text-white',
    linkHover: 'hover:text-blue-300',
    loaderVariant: 'blue',
  },
  yellow: {
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(234, 255, 61, 0.28) 0%, rgba(217, 230, 0, 0.1) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(234,255,61,0.16)] ring-yellow-300/35',
    badge: 'bg-yellow-400/15 text-yellow-200 ring-yellow-300/35',
    button:
      'bg-gradient-to-b from-[#f4ff2e] to-[#d9e600] text-[#0d0d0d] shadow-[0_8px_24px_rgba(217,230,0,0.34)] hover:brightness-105',
    ring: 'border-yellow-300/80',
    readerBg: 'bg-yellow-400/15 ring-yellow-300/35 text-yellow-200',
    checkCircle:
      'bg-gradient-to-b from-[#f4ff2e] to-[#d9e600] text-[#0d0d0d] shadow-[0_0_28px_rgba(234,255,61,0.42)]',
    sheetBorder: 'border-yellow-300/20',
    activePill: 'bg-[#eaff3d] text-[#0d0d0d]',
    linkHover: 'hover:text-yellow-200',
    loaderVariant: 'default',
  },
  green: {
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(45, 227, 155, 0.3) 0%, rgba(18, 184, 122, 0.12) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(45,227,155,0.18)] ring-emerald-400/35',
    badge: 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/35',
    button:
      'bg-gradient-to-b from-[#2de39b] to-[#12b87a] text-[#062217] shadow-[0_8px_24px_rgba(18,184,122,0.36)] hover:brightness-105',
    ring: 'border-emerald-400/80',
    readerBg: 'bg-emerald-500/15 ring-emerald-400/35 text-emerald-200',
    checkCircle:
      'bg-gradient-to-b from-[#2de39b] to-[#12b87a] text-[#062217] shadow-[0_0_28px_rgba(45,227,155,0.45)]',
    sheetBorder: 'border-emerald-400/20',
    activePill: 'bg-[#2de39b] text-[#062217]',
    linkHover: 'hover:text-emerald-300',
    loaderVariant: 'blue',
  },
  purple: {
    glowBg:
      'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(168, 85, 247, 0.36) 0%, rgba(126, 34, 206, 0.14) 45%, transparent 78%)',
    cardChrome:
      'shadow-[0_24px_60px_rgba(0,0,0,0.68),0_0_44px_rgba(168,85,247,0.22)] ring-purple-400/35',
    badge: 'bg-purple-500/18 text-purple-200 ring-purple-400/35',
    button:
      'bg-gradient-to-b from-[#a855f7] to-[#7e22ce] text-white shadow-[0_8px_24px_rgba(126,34,206,0.4)] hover:brightness-110',
    ring: 'border-purple-400/80',
    readerBg: 'bg-purple-500/15 ring-purple-400/35 text-purple-200',
    checkCircle:
      'bg-gradient-to-b from-[#a855f7] to-[#7e22ce] text-white shadow-[0_0_28px_rgba(168,85,247,0.48)]',
    sheetBorder: 'border-purple-400/20',
    activePill: 'bg-[#a855f7] text-white',
    linkHover: 'hover:text-purple-200',
    loaderVariant: 'blue',
  },
}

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
  const [tapKey, setTapKey] = React.useState(0)
  const [tapTime, setTapTime] = React.useState<Date>(() => new Date())
  const [imageLoaded, setImageLoaded] = React.useState(false)
  const [tilt, setTilt] = React.useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 })
  const imgRef = React.useRef<HTMLImageElement | null>(null)

  const platform = React.useMemo(() => detectMobilePlatform(), [])
  const passModel = React.useMemo(
    () => (template ? resolveTapPass(template, query, entry?.assetOverrides) : null),
    [template, query, entry?.assetOverrides]
  )

  // Replay the contactless reader -> checkmark animation on mount or tap
  React.useEffect(() => {
    setTapPhase('reading')
    const timer = window.setTimeout(() => {
      setTapTime(new Date())
      setTapPhase('verified')
    }, 680)
    return () => window.clearTimeout(timer)
  }, [templateId, tapKey])

  // Handle cached thumbnails immediately
  React.useEffect(() => {
    const img = imgRef.current
    setImageLoaded(Boolean(img && img.complete && img.naturalWidth > 0))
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

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-[#090b10] text-white selection:bg-white/20">
      {/* Ambient wallet glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[62vh]"
        style={{ background: accentTheme.glowBg }}
      />

      {/* Minimal Wallet top bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between px-5 pt-4 pb-2">
        <a
          href={buildHashPath({ page: 'home' })}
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

      {/* Main Wallet Pass Stage */}
      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-5 py-6">
        {/* Physical Card Showcase */}
        <div className="nfc-perspective w-full">
          <button
            key={tapKey}
            type="button"
            onClick={replayTap}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={resetTilt}
            title={t('nfcTap.tapCardHint')}
            className={`nfc-card-enter group relative block w-full cursor-pointer overflow-hidden rounded-[20px] bg-white/5 ring-1 transition-transform duration-200 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${accentTheme.cardChrome}`}
            style={{
              aspectRatio: `${template.physicalSizeMm.width} / ${template.physicalSizeMm.height}`,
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

            {/* Holographic sheen sweep */}
            <div
              aria-hidden="true"
              className="nfc-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
            />

            {/* Subtle inner glass edge highlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[20px] ring-1 ring-inset ring-white/25"
            />
          </button>
        </div>

        {/* Apple Pay / IC Card Contactless Reader Ring -> Verified Checkmark */}
        <div className="flex flex-col items-center gap-2.5 text-center">
          <div className="relative flex h-14 w-14 items-center justify-center">
            {tapPhase === 'reading' ? (
              <>
                <span
                  aria-hidden="true"
                  className={`nfc-ripple-1 absolute inset-0 rounded-full border-2 ${accentTheme.ring}`}
                />
                <span
                  aria-hidden="true"
                  className={`nfc-ripple-2 absolute inset-0 rounded-full border-2 ${accentTheme.ring}`}
                />
                <span
                  className={`relative flex h-12 w-12 items-center justify-center rounded-full ring-1 backdrop-blur-md ${accentTheme.readerBg}`}
                >
                  <Nfc className="h-6 w-6" />
                </span>
              </>
            ) : (
              <span
                className={`nfc-check-circle flex h-12 w-12 items-center justify-center rounded-full ${accentTheme.checkCircle}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-7 w-7"
                  aria-hidden="true"
                >
                  <path
                    d="M5 12.5L9.5 17L19 7.5"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="nfc-check-path"
                  />
                </svg>
              </span>
            )}
          </div>

          <div className="space-y-0.5">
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

        {/* Wallet-style Pass Details & "Top Up / Launch App" Action Sheet */}
        <section
          className={`nfc-sheet-enter w-full space-y-4 rounded-3xl border bg-white/[0.06] p-5 shadow-2xl backdrop-blur-xl ${accentTheme.sheetBorder}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-bold tracking-wider text-white/55 uppercase">{orgName}</p>
              <h1 className="truncate text-lg font-extrabold text-white">{cardName}</h1>
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ring-1 ${accentTheme.badge}`}
            >
              <Nfc className="h-3 w-3" />
              <span>{t('nfcTap.passBadge')}</span>
            </span>
          </div>

          {/* Primary Wallet-style button (launches Nintendo Switch App) */}
          <div className="space-y-2.5 pt-1">
            <a
              href={primaryLaunchUrl}
              target={platform === 'desktop' ? '_blank' : undefined}
              rel={platform === 'desktop' ? 'noreferrer' : undefined}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold transition-all active:scale-[0.98] ${accentTheme.button}`}
            >
              <Smartphone className="h-4 w-4 shrink-0" />
              <span>{t('nfcTap.launchNintendoApp')}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0 opacity-80" />
            </a>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-semibold text-white/55">
              <span>{t('nfcTap.appStoreFallback')}</span>
              <a
                href={NSO_APP_STORE_URL}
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
                target="_blank"
                rel="noreferrer"
                className={`inline-flex items-center gap-0.5 text-white/80 underline underline-offset-2 transition-colors ${accentTheme.linkHover}`}
              >
                <span>Google Play</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </section>

        {/* Subtle link outside the wallet sheet */}
        <a
          href={buildHashPath({ page: 'editor', templateId: template.id })}
          className={`inline-flex items-center gap-1 text-xs font-medium text-white/40 transition-colors ${accentTheme.linkHover}`}
        >
          <span>{t('nfcTap.customizeOwn')}</span>
          <ArrowUpRight className="h-3 w-3" />
        </a>
      </main>
    </div>
  )
}
export default NfcTapPage
