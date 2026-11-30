import { findBundledFont, type BundledCardFont } from '@/fonts'
import type { DocumentTemplateConfig, TemplateField } from '@/templates/schema'

const parsedRangesCache = new Map<string, Uint32Array>()

/**
 * Decodes a compact hex range string (e.g. `"20-7e,3000-303f,4e00"`) into a flat
 * sorted `Uint32Array` of `[start0, end0, start1, end1, ...]` inclusive pairs.
 */
export function parseGlyphRanges(encoded: string): Uint32Array {
  const cached = parsedRangesCache.get(encoded)
  if (cached) return cached

  const parts = encoded.split(',').filter(Boolean)
  const out = new Uint32Array(parts.length * 2)
  let count = 0

  for (const part of parts) {
    const dash = part.indexOf('-')
    if (dash < 0) {
      const cp = Number.parseInt(part, 16)
      if (!Number.isNaN(cp)) {
        out[count++] = cp
        out[count++] = cp
      }
    } else {
      const start = Number.parseInt(part.slice(0, dash), 16)
      const end = Number.parseInt(part.slice(dash + 1), 16)
      if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end) {
        out[count++] = start
        out[count++] = end
      }
    }
  }

  const trimmed = count === out.length ? out : out.slice(0, count)
  parsedRangesCache.set(encoded, trimmed)
  return trimmed
}

/** Binary search checking whether Unicode code point `cp` is inside any `[start, end]` interval. */
export function isCodePointInGlyphRanges(ranges: Uint32Array, cp: number): boolean {
  let lo = 0
  let hi = (ranges.length >> 1) - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const start = ranges[mid * 2]
    const end = ranges[mid * 2 + 1]
    if (cp < start) {
      hi = mid - 1
    } else if (cp > end) {
      lo = mid + 1
    } else {
      return true
    }
  }
  return false
}

function shouldIgnoreCodePoint(cp: number, char: string): boolean {
  if (cp < 0x20 || cp === 0x7f) return true
  if (/\s/.test(char)) return true
  // Variation selectors & zero-width joiner
  if ((cp >= 0xfe00 && cp <= 0xfe0f) || cp === 0x200d || cp === 0xfeff) return true
  return false
}

/**
 * Returns deduplicated visible characters in `text` (in order of appearance) that are missing
 * from the font's `glyphRanges`. Returns `[]` if `glyphRanges` is unavailable (e.g. uploaded font).
 */
export function findMissingFontChars(
  text: string,
  glyphRanges: string | undefined
): string[] {
  if (!text || !glyphRanges) return []
  const ranges = parseGlyphRanges(glyphRanges)
  if (ranges.length === 0) return []

  const missing: string[] = []
  const seen = new Set<number>()

  for (const char of text) {
    const cp = char.codePointAt(0)
    if (cp === undefined || seen.has(cp) || shouldIgnoreCodePoint(cp, char)) continue
    if (!isCodePointInGlyphRanges(ranges, cp)) {
      seen.add(cp)
      missing.push(char)
    }
  }

  return missing
}

export interface FontOverrideSelection {
  source: 'bundled' | 'uploaded'
  id?: string
}

/**
 * Resolves the bundled font that will actually render `field` on canvas, matching
 * `canvas-renderer.ts` precedence:
 * 1. User-selected Card Font override (returns `undefined` for uploaded fonts with unknown coverage)
 * 2. Field-level `fontId`
 * 3. Template-level `defaultFontId`
 */
export function resolveActiveFieldFont(
  template: DocumentTemplateConfig,
  field: TemplateField,
  selectedFont: FontOverrideSelection | null | undefined,
  extraFonts?: readonly BundledCardFont[]
): BundledCardFont | undefined {
  if (selectedFont) {
    if (selectedFont.source === 'uploaded') return undefined
    return findBundledFont(selectedFont.id, extraFonts)
  }

  const fieldFontId = 'fontId' in field ? field.fontId : undefined
  if (fieldFontId) {
    return findBundledFont(fieldFontId, extraFonts)
  }

  if (template.defaultFontId) {
    return findBundledFont(template.defaultFontId, extraFonts)
  }

  return undefined
}

let jpKanjiConverterPromise: Promise<(text: string) => string> | null = null

/**
 * Lazily loads `opencc-js/cn2t` and converts Simplified/Traditional Chinese characters
 * to Japanese Shinjitai Kanji forms (`cn -> jp`).
 */
export async function convertToJapaneseKanji(text: string): Promise<string> {
  if (!text) return text
  if (!jpKanjiConverterPromise) {
    jpKanjiConverterPromise = import('opencc-js/cn2t').then(({ Converter }) =>
      Converter({ from: 'cn', to: 'jp' })
    )
  }
  const convert = await jpKanjiConverterPromise
  return convert(text)
}

export interface JapaneseKanjiSuggestion {
  converted: string
  remainingMissing: string[]
}

/**
 * Suggests a Japanese Shinjitai Kanji conversion when `text` has missing glyphs in `glyphRanges`
 * and converting strictly reduces the number of missing characters.
 */
export async function suggestJapaneseKanjiFix(
  text: string,
  glyphRanges: string | undefined
): Promise<JapaneseKanjiSuggestion | null> {
  const beforeMissing = findMissingFontChars(text, glyphRanges)
  if (beforeMissing.length === 0) return null

  const converted = await convertToJapaneseKanji(text)
  if (converted === text) return null

  const remainingMissing = findMissingFontChars(converted, glyphRanges)
  if (remainingMissing.length >= beforeMissing.length) return null

  return { converted, remainingMissing }
}
