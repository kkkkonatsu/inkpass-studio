import * as React from 'react'
import { applyFullWidthTransform, applyTextInsert } from '@/engine/text-layout'
import { useI18n } from '@/i18n'

interface QuickInsertBarProps {
  containerRef: React.RefObject<HTMLElement | null>
}

interface QuickCharItem {
  char: string
  display: string
  tooltipKey: string
}

const QUICK_CHARS: readonly QuickCharItem[] = [
  { char: '\u3000', display: '␣ 全角', tooltipKey: 'quickInsert.fullWidthSpace' },
  { char: '・', display: '・', tooltipKey: 'quickInsert.middleDot' },
  { char: 'ー', display: 'ー', tooltipKey: 'quickInsert.prolongedMark' },
  { char: '〜', display: '〜', tooltipKey: 'quickInsert.waveDash' },
  { char: '（', display: '（', tooltipKey: 'quickInsert.leftParen' },
  { char: '）', display: '）', tooltipKey: 'quickInsert.rightParen' },
  { char: '＋', display: '＋', tooltipKey: 'quickInsert.fullWidthPlus' },
]

function isEditableTextElement(
  el: Element | null,
  container: HTMLElement | null
): el is HTMLInputElement | HTMLTextAreaElement {
  if (!el || !container || !container.contains(el)) return false
  if (el instanceof HTMLTextAreaElement) {
    return !el.disabled && !el.readOnly
  }
  if (el instanceof HTMLInputElement) {
    const type = (el.type || 'text').toLowerCase()
    return (type === 'text' || type === 'search') && !el.disabled && !el.readOnly
  }
  return false
}

function setReactInputValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string,
  selectionStart: number,
  selectionEnd = selectionStart
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  if (nativeSetter) {
    nativeSetter.call(el, nextValue)
  } else {
    el.value = nextValue
  }
  el.dispatchEvent(new Event('input', { bubbles: true }))
  try {
    el.setSelectionRange(selectionStart, selectionEnd)
  } catch {
    // Ignore selection errors on unsupported input types.
  }
}

/**
 * Compact quick-insert helper bar for full-width (全角) & Japanese punctuation characters.
 * Inserts directly at the cursor of the currently focused text input inside the form
 * without stealing focus, or copies the character to clipboard when no input is focused.
 * Sticks right beneath the page header while scrolling through long forms.
 */
export function QuickInsertBar({ containerRef }: QuickInsertBarProps) {
  const { t } = useI18n()
  const barRef = React.useRef<HTMLDivElement | null>(null)
  const [headerHeight, setHeaderHeight] = React.useState(64)
  const [isStuck, setIsStuck] = React.useState(false)
  const [feedback, setFeedback] = React.useState<string | null>(null)
  const feedbackTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current)
      }
    }
  }, [])

  // Keep sticky offset aligned with the actual <header> height (handles mobile header wrapping).
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const header = document.querySelector('header')
    if (!header) {
      setHeaderHeight(0)
      return
    }

    const measureHeader = () => {
      setHeaderHeight(Math.round(header.getBoundingClientRect().height))
    }

    measureHeader()

    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measureHeader)
      observer.observe(header)
    }
    window.addEventListener('resize', measureHeader)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measureHeader)
    }
  }, [])

  // Detect when the sticky bar is floating beneath the header so we can elevate its styling.
  React.useEffect(() => {
    if (typeof window === 'undefined') return

    const updateStuck = () => {
      const barEl = barRef.current
      const containerEl = containerRef.current
      if (!barEl || !containerEl) return
      const marginTop = Number.parseFloat(window.getComputedStyle(barEl).marginTop) || 0
      const naturalTop = containerEl.getBoundingClientRect().top + marginTop
      setIsStuck(naturalTop < headerHeight - 0.5)
    }

    updateStuck()
    window.addEventListener('scroll', updateStuck, { passive: true })
    window.addEventListener('resize', updateStuck)

    return () => {
      window.removeEventListener('scroll', updateStuck)
      window.removeEventListener('resize', updateStuck)
    }
  }, [containerRef, headerHeight])

  const showFeedback = (message: string) => {
    setFeedback(message)
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current)
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null)
      feedbackTimerRef.current = null
    }, 1800)
  }

  const preventFocusLoss = (e: React.SyntheticEvent) => {
    e.preventDefault()
  }

  const handleInsertChar = async (item: QuickCharItem) => {
    const active = document.activeElement
    if (isEditableTextElement(active, containerRef.current)) {
      const start = active.selectionStart ?? active.value.length
      const end = active.selectionEnd ?? start
      const { value, cursor } = applyTextInsert(active.value, start, end, item.char)
      setReactInputValue(active, value, cursor)
      return
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(item.char)
        showFeedback(t('quickInsert.copiedChar', { char: item.display }))
        return
      } catch {
        // Clipboard unavailable
      }
    }
    showFeedback(t('quickInsert.focusHint'))
  }

  const handleConvertFullWidth = () => {
    const active = document.activeElement
    if (!isEditableTextElement(active, containerRef.current)) {
      showFeedback(t('quickInsert.focusHint'))
      return
    }
    const start = active.selectionStart ?? active.value.length
    const end = active.selectionEnd ?? start
    const { value, selectionStart, selectionEnd } = applyFullWidthTransform(
      active.value,
      start,
      end
    )
    if (value !== active.value) {
      setReactInputValue(active, value, selectionStart, selectionEnd)
    }
  }

  return (
    <div
      ref={barRef}
      style={{ top: `${headerHeight}px` }}
      className={`sticky z-30 -mx-5 -mt-5 space-y-1.5 border-b-2 px-5 py-3 transition-[border-color,box-shadow,background-color] ${
        isStuck
          ? 'rounded-none border-chaos-black bg-[#f5f0e8]/95 shadow-[0_6px_16px_rgba(13,13,13,0.16)] backdrop-blur-sm'
          : 'rounded-t-[9px] border-chaos-black/15 bg-[#f5f0e8]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold tracking-wider text-chaos-black/65 uppercase">
          {t('quickInsert.title')}
        </span>
        {feedback && <span className="text-[11px] font-bold text-blue">{feedback}</span>}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_CHARS.map((item) => (
          <button
            key={item.char}
            type="button"
            title={t(item.tooltipKey)}
            aria-label={t(item.tooltipKey)}
            onMouseDown={preventFocusLoss}
            onPointerDown={preventFocusLoss}
            onClick={() => void handleInsertChar(item)}
            className="inline-flex h-7 min-w-7 cursor-pointer items-center justify-center rounded border-2 border-chaos-black/25 bg-white px-2 text-xs font-extrabold text-chaos-black transition-colors hover:border-chaos-black hover:bg-yellow"
          >
            {item.display}
          </button>
        ))}

        <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-chaos-black/20" />

        <button
          type="button"
          title={t('quickInsert.convertFullWidthTooltip')}
          onMouseDown={preventFocusLoss}
          onPointerDown={preventFocusLoss}
          onClick={handleConvertFullWidth}
          className="inline-flex h-7 cursor-pointer items-center justify-center rounded border-2 border-chaos-black/25 bg-white px-2 font-mono text-[11px] font-extrabold text-chaos-black transition-colors hover:border-chaos-black hover:bg-yellow"
        >
          {t('quickInsert.convertFullWidth')}
        </button>
      </div>
    </div>
  )
}
