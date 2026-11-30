import * as React from 'react'
import { AlertTriangle, Sparkles } from 'lucide-react'
import {
  findMissingFontChars,
  suggestJapaneseKanjiFix,
  type JapaneseKanjiSuggestion,
} from '@/engine/font-glyphs'
import type { BundledCardFont } from '@/fonts'
import { useI18n } from '@/i18n'

interface FontGlyphWarningProps {
  /** Rendered text checked against the active card font's glyph coverage */
  text: string
  /** Underlying editable field value passed to JP Kanji conversion */
  rawValue: string
  /** Active bundled card font (if undefined or lacking `glyphRanges`, warning stays hidden) */
  font: BundledCardFont | undefined
  /** Whether a 1-click JP Kanji replacement makes sense for this input (false for ISO date values) */
  canConvert?: boolean
  onApplyConverted: (nextValue: string) => void
}

const MAX_SHOWN_CHARS = 8

/**
 * Compact inline notice shown beneath an editor field ONLY when the active bundled card font
 * is missing one or more glyphs (e.g. Simplified Chinese characters in a Japanese card font),
 * with a lazy-loaded 1-click "Convert to JP Kanji" action when OpenCC fixes them.
 */
export function FontGlyphWarning({
  text,
  rawValue,
  font,
  canConvert = true,
  onApplyConverted,
}: FontGlyphWarningProps) {
  const { t } = useI18n()

  const missingChars = React.useMemo(
    () => findMissingFontChars(text, font?.glyphRanges),
    [text, font?.glyphRanges]
  )

  const [suggestion, setSuggestion] = React.useState<JapaneseKanjiSuggestion | null>(null)

  React.useEffect(() => {
    if (missingChars.length === 0 || !canConvert || !font?.glyphRanges) {
      setSuggestion(null)
      return
    }

    let cancelled = false
    void suggestJapaneseKanjiFix(rawValue, font.glyphRanges).then((next) => {
      if (!cancelled) {
        setSuggestion(next)
      }
    })

    return () => {
      cancelled = true
    }
  }, [missingChars.length, canConvert, rawValue, font?.glyphRanges])

  if (missingChars.length === 0) return null

  const displayedChars =
    missingChars.length > MAX_SHOWN_CHARS
      ? `${missingChars.slice(0, MAX_SHOWN_CHARS).join(' ')} +${missingChars.length - MAX_SHOWN_CHARS}`
      : missingChars.join(' ')

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/60 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-950">
      <div className="flex min-w-0 items-start gap-1.5">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
        <span className="leading-snug">
          {t('editor.missingGlyphsWarning', { chars: displayedChars })}
        </span>
      </div>

      {suggestion && (
        <button
          type="button"
          onClick={() => onApplyConverted(suggestion.converted)}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border-2 border-chaos-black bg-yellow px-2 py-0.5 text-[11px] font-extrabold text-chaos-black transition-colors hover:bg-yellow/80"
          title={suggestion.converted}
        >
          <Sparkles className="h-3 w-3 shrink-0" />
          <span>{t('editor.convertToJpKanji')}</span>
          <span className="max-w-36 truncate font-normal text-chaos-black/75">
            ({suggestion.converted})
          </span>
        </button>
      )}
    </div>
  )
}
