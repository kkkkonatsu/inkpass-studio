import * as React from 'react'
import { LayoutGrid, Wrench } from 'lucide-react'
import { Button } from 'splatoon-ui/button'
import { SegmentedControl, SegmentedControlItem } from 'splatoon-ui/segmented-control'
import { SUPPORTED_LOCALES, useI18n, type Locale } from '@/i18n'
import { buildHashPath, navigateTo, type AppRoute } from '@/router'

export interface HeaderScrollState {
  isCompact: boolean
  lastScrollY: number
  anchorY: number
  direction: 'up' | 'down' | null
}

export interface HeaderScrollMetrics {
  scrollY: number
  viewportHeight: number
  documentHeight: number
}

export const HEADER_TOP_EXPAND_Y = 24
export const HEADER_COMPACT_START_Y = 64
export const HEADER_DOWN_THRESHOLD = 16
export const HEADER_UP_THRESHOLD = 12
export const HEADER_BOTTOM_BOUNCE_MARGIN = 12
/** Only compact the header below Tailwind's `lg` breakpoint (1024px). */
export const HEADER_COMPACT_MEDIA_QUERY = '(max-width: 1023px)'

export function nextHeaderScrollState(
  prev: HeaderScrollState,
  metrics: HeaderScrollMetrics
): HeaderScrollState {
  const y = Math.max(0, metrics.scrollY)

  // Always show the full header near the top of the page.
  if (y <= HEADER_TOP_EXPAND_Y) {
    return {
      isCompact: false,
      lastScrollY: y,
      anchorY: y,
      direction: null,
    }
  }

  const delta = y - prev.lastScrollY
  if (Math.abs(delta) < 1) {
    return prev
  }

  const nextDirection: 'up' | 'down' = delta > 0 ? 'down' : 'up'
  const anchorY = prev.direction === nextDirection ? prev.anchorY : prev.lastScrollY
  let isCompact = prev.isCompact

  if (nextDirection === 'down') {
    if (y >= HEADER_COMPACT_START_Y && y - anchorY >= HEADER_DOWN_THRESHOLD) {
      isCompact = true
    }
  } else {
    // Ignore upward rubber-band rebound at the very bottom of the page (iOS/macOS overscroll).
    const nearBottom =
      metrics.documentHeight > metrics.viewportHeight + HEADER_COMPACT_START_Y &&
      y + metrics.viewportHeight >= metrics.documentHeight - HEADER_BOTTOM_BOUNCE_MARGIN
    if (!nearBottom && anchorY - y >= HEADER_UP_THRESHOLD) {
      isCompact = false
    }
  }

  return {
    isCompact,
    lastScrollY: y,
    anchorY,
    direction: nextDirection,
  }
}

interface HeaderProps {
  route: AppRoute
}

export function Header({ route }: HeaderProps) {
  const { locale, setLocale, t } = useI18n()
  const headerRef = React.useRef<HTMLElement | null>(null)
  const [canCompact, setCanCompact] = React.useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia(HEADER_COMPACT_MEDIA_QUERY).matches
  })
  const [isCompact, setIsCompact] = React.useState(false)
  const [expandedHeight, setExpandedHeight] = React.useState(64)
  const scrollStateRef = React.useRef<HeaderScrollState>({
    isCompact: false,
    lastScrollY: 0,
    anchorY: 0,
    direction: null,
  })

  const routeKey =
    route.page === 'home' ? 'home' : `${route.page}:${route.templateId ?? ''}`

  // Enable scroll-compacting only on smaller viewports (< 1024px); keep header static on desktop.
  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mediaQuery = window.matchMedia(HEADER_COMPACT_MEDIA_QUERY)
    const updateMatches = () => setCanCompact(mediaQuery.matches)

    updateMatches()
    mediaQuery.addEventListener('change', updateMatches)
    return () => {
      mediaQuery.removeEventListener('change', updateMatches)
    }
  }, [])

  // Reset to expanded header whenever route changes or viewport grows to desktop size.
  React.useEffect(() => {
    const y = typeof window !== 'undefined' ? Math.max(0, window.scrollY) : 0
    scrollStateRef.current = {
      isCompact: false,
      lastScrollY: y,
      anchorY: y,
      direction: null,
    }
    setIsCompact(false)
  }, [routeKey, canCompact])

  // Keep a static spacer equal to the expanded header height so toggling compact mode
  // never shifts document flow or triggers scroll-feedback flicker.
  React.useLayoutEffect(() => {
    const header = headerRef.current
    if (!header || isCompact) return

    const measureExpanded = () => {
      const nextHeight = Math.round(header.getBoundingClientRect().height)
      if (nextHeight > 0) {
        setExpandedHeight(nextHeight)
      }
    }

    measureExpanded()

    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measureExpanded)
      observer.observe(header)
    }
    window.addEventListener('resize', measureExpanded)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measureExpanded)
    }
  }, [isCompact, locale, routeKey])

  // Collapse header on downward scroll and restore on upward scroll or at top (smaller viewports only).
  React.useEffect(() => {
    if (typeof window === 'undefined' || !canCompact) return

    const initialY = Math.max(0, window.scrollY)
    scrollStateRef.current = {
      isCompact: false,
      lastScrollY: initialY,
      anchorY: initialY,
      direction: null,
    }

    const handleScroll = () => {
      const next = nextHeaderScrollState(scrollStateRef.current, {
        scrollY: window.scrollY,
        viewportHeight: window.innerHeight,
        documentHeight: document.documentElement.scrollHeight,
      })
      scrollStateRef.current = next
      setIsCompact((prev) => (prev === next.isCompact ? prev : next.isCompact))
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [canCompact])

  const compactActive = canCompact && isCompact

  return (
    <>
      <div aria-hidden="true" style={{ height: `${expandedHeight}px` }} />
      <header
        ref={headerRef}
        data-compact={compactActive ? 'true' : 'false'}
        className={`fixed inset-x-0 top-0 z-50 bg-chaos-black text-white shadow-md ${
          compactActive ? 'border-b-2 border-chaos-black' : 'border-b-4 border-chaos-black'
        }`}
      >
        <div
          className={`mx-auto flex max-w-6xl items-center justify-between px-4 transition-[padding] duration-150 sm:px-6 ${
            compactActive ? 'flex-nowrap gap-2 py-1.5' : 'flex-wrap gap-3 py-3'
          }`}
        >
          <a
            href={buildHashPath({ page: 'home' })}
            className={`font-heading flex min-w-0 items-center gap-2 tracking-wide text-yellow transition-transform hover:-rotate-1 ${
              compactActive ? 'truncate text-base sm:text-lg' : 'text-xl sm:text-2xl'
            }`}
          >
            <span className={compactActive ? 'truncate' : ''}>{t('app.title')}</span>
          </a>

          {/* Compact icon navigation (keeps header to a single slim row on smaller screens while scrolling down) */}
          {compactActive ? (
            <nav aria-label="Main navigation" className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label={t('nav.home')}
                aria-current={route.page === 'home' ? 'page' : undefined}
                title={t('nav.home')}
                onClick={() => navigateTo({ page: 'home' })}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${
                  route.page === 'home'
                    ? 'bg-yellow text-chaos-black'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>

              <button
                type="button"
                aria-label={t('nav.designer')}
                aria-current={route.page === 'designer' ? 'page' : undefined}
                title={t('nav.designer')}
                onClick={() => navigateTo({ page: 'designer' })}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors ${
                  route.page === 'designer'
                    ? 'bg-blue text-white'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Wrench className="h-4 w-4" />
              </button>
            </nav>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <nav aria-label="Main navigation" className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={route.page === 'home' ? 'yellow' : 'ghost'}
                  className={route.page === 'home' ? '' : 'text-white'}
                  onClick={() => navigateTo({ page: 'home' })}
                >
                  {t('nav.home')}
                </Button>

                <Button
                  size="sm"
                  variant={route.page === 'designer' ? 'blue' : 'ghost'}
                  className={route.page === 'designer' ? '' : 'text-white'}
                  leftIcon={<Wrench className="h-4 w-4" />}
                  onClick={() => navigateTo({ page: 'designer' })}
                >
                  {t('nav.designer')}
                </Button>
              </nav>

              <SegmentedControl
                appearance="track"
                density="compact"
                value={locale}
                onValueChange={(next) => setLocale(next as Locale)}
                aria-label={t('nav.language')}
                style={{ '--segmented-control-track-width': '3.5rem' } as React.CSSProperties}
              >
                {SUPPORTED_LOCALES.map((item) => (
                  <SegmentedControlItem key={item.code} value={item.code}>
                    {item.shortLabel}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
          )}
        </div>
      </header>
    </>
  )
}
