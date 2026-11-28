import { gregorianToJapaneseEra, parseJapaneseEraString } from './japanese-era'

/**
 * Pure text formatting & layout utilities used by the Canvas 2D renderer.
 * Kept free of DOM/Canvas globals so they are trivial to read and unit-test.
 */

export type MeasureTextWidth = (text: string, fontSize: number) => number

export interface FormatDateOptions {
  /** Convert ASCII digits, letters, spaces, and punctuation to full-width (全角) */
  fullWidth?: boolean
}

/**
 * Converts half-width ASCII characters (digits, letters, punctuation, spaces)
 * into their full-width (全角) Unicode equivalents while leaving CJK characters untouched.
 */
export function toFullWidth(text: string): string {
  return text
    .replace(/[!-~]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0xfee0))
    .replace(/ /g, '\u3000')
}

/** Inserts `insertion` into `current` replacing `[start, end)`, returning the new text and cursor index. */
export function applyTextInsert(
  current: string,
  start: number,
  end: number,
  insertion: string
): { value: string; cursor: number } {
  const safeStart = Math.max(0, Math.min(current.length, start))
  const safeEnd = Math.max(safeStart, Math.min(current.length, end))
  const value = `${current.slice(0, safeStart)}${insertion}${current.slice(safeEnd)}`
  return { value, cursor: safeStart + insertion.length }
}

/**
 * Converts either the selected slice `[start, end)` (when non-empty) or the entire string
 * to full-width (全角) characters, preserving cursor/selection offsets.
 */
export function applyFullWidthTransform(
  current: string,
  start: number,
  end: number
): { value: string; selectionStart: number; selectionEnd: number } {
  const safeStart = Math.max(0, Math.min(current.length, start))
  const safeEnd = Math.max(safeStart, Math.min(current.length, end))

  if (safeStart < safeEnd) {
    const converted = toFullWidth(current.slice(safeStart, safeEnd))
    return {
      value: `${current.slice(0, safeStart)}${converted}${current.slice(safeEnd)}`,
      selectionStart: safeStart,
      selectionEnd: safeStart + converted.length,
    }
  }

  return {
    value: toFullWidth(current),
    selectionStart: safeStart,
    selectionEnd: safeStart,
  }
}

/**
 * Formats an ISO date ("2026-04-01") or Japanese era string ("令和8年4月1日" / "R8.4.1")
 * using single-pass tokens so Western & Japanese Era tokens never collide:
 * - Western: `YYYY`, `YY`, `MM`, `M`, `DD`, `D`
 * - Japanese Era (和暦): `GGG` (令和), `G` (R), `EEE` (元 for year 1 else number), `EE` (08), `E` (8)
 *
 * If the input isn't a recognized date (e.g. user typed free text), returns it unchanged
 * (or converted to full-width if `options.fullWidth` is enabled).
 */
export function formatDateString(
  rawValue: string,
  format = 'YYYY.MM.DD',
  options: FormatDateOptions = {}
): string {
  const trimmed = rawValue.trim()
  if (!trimmed) return ''

  const applyWidth = (value: string) => (options.fullWidth ? toFullWidth(value) : value)

  const normalizedIso = parseJapaneseEraString(trimmed) ?? trimmed
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(normalizedIso)
  if (!match) return applyWidth(trimmed)

  const year = match[1]
  const monthNum = Number(match[2])
  const dayNum = Number(match[3])
  const monthPadded = String(monthNum).padStart(2, '0')
  const dayPadded = String(dayNum).padStart(2, '0')
  const era = gregorianToJapaneseEra(`${year}-${monthPadded}-${dayPadded}`)

  // If the template asks for era tokens but the date predates Meiji, fall back cleanly to Western YYYY.MM.DD.
  if (!era && /G|E/.test(format)) {
    return applyWidth(`${year}.${monthPadded}.${dayPadded}`)
  }

  const formatted = format.replace(/YYYY|YY|GGG|G|EEE|EE|E|MM|M|DD|D/g, (token) => {
    switch (token) {
      case 'YYYY':
        return year
      case 'YY':
        return year.slice(-2)
      case 'MM':
        return monthPadded
      case 'M':
        return String(monthNum)
      case 'DD':
        return dayPadded
      case 'D':
        return String(dayNum)
      case 'GGG':
        return era?.kanji ?? ''
      case 'G':
        return era?.short ?? ''
      case 'EEE':
        return era ? (era.year === 1 ? '元' : String(era.year)) : ''
      case 'EE':
        return era ? String(era.year).padStart(2, '0') : ''
      case 'E':
        return era ? String(era.year) : ''
      default:
        return token
    }
  })

  return applyWidth(formatted)
}

/**
 * Generates a random ID matching a simple pattern:
 * - `#` -> random digit 0-9
 * - `@` -> random uppercase letter A-Z
 * All other characters (prefixes like "AMA-" or "GRZ-", dashes, digits) are kept verbatim.
 */
export function generateRandomPattern(pattern: string, rng: () => number = Math.random): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  let out = ''
  for (const ch of pattern) {
    if (ch === '#') {
      out += String(Math.floor(rng() * 10))
    } else if (ch === '@') {
      out += letters[Math.floor(rng() * letters.length)]
    } else {
      out += ch
    }
  }
  return out
}

type PatternToken = { kind: 'literal'; text: string } | { kind: 'slot'; index: number }

function tokenizeMultiPartPattern(pattern: string): PatternToken[] {
  const tokens: PatternToken[] = []
  const regex = /\{([1-3])\}/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = regex.exec(pattern)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'literal', text: pattern.slice(lastIndex, match.index) })
    }
    tokens.push({ kind: 'slot', index: Number(match[1]) - 1 })
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < pattern.length) {
    tokens.push({ kind: 'literal', text: pattern.slice(lastIndex) })
  }

  return tokens
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function getDefaultMultiPartPattern(partCount: number): string {
  return partCount >= 3 ? '{1}\u3000{2}\u3000{3}' : '{1}\u3000{2}'
}

/**
 * Combines 2–3 sub-input values using a pattern like `"{1}　{2}"` or `"{1} / {2} / {3}"`.
 * Omits dangling separators around empty sub-inputs while preserving exact literal formatting
 * when all referenced slots are filled.
 */
export function formatMultiPartValue(parts: readonly string[], pattern?: string): string {
  const effectivePattern = pattern?.trim() ? pattern : getDefaultMultiPartPattern(parts.length)
  const tokens = tokenizeMultiPartPattern(effectivePattern)
  const slotTokens = tokens.filter((t): t is { kind: 'slot'; index: number } => t.kind === 'slot')

  if (slotTokens.length === 0) {
    return parts.filter(Boolean).join('\u3000')
  }

  const hasValue = (slotIndex: number) => Boolean((parts[slotIndex] ?? '').trim())
  const populatedSlots = slotTokens.filter((t) => hasValue(t.index))
  if (populatedSlots.length === 0) return ''

  // All referenced slots are filled -> substitute verbatim
  if (populatedSlots.length === slotTokens.length) {
    return tokens.map((t) => (t.kind === 'literal' ? t.text : (parts[t.index] ?? ''))).join('')
  }

  // Partial input -> include leading/trailing literals only when their adjacent slot is filled,
  // and emit the separator immediately following each populated slot when another populated slot follows.
  let out = ''
  const firstToken = tokens[0]
  if (firstToken?.kind === 'literal' && hasValue(slotTokens[0].index)) {
    out += firstToken.text
  }

  let seenPopulated = 0
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    if (token.kind !== 'slot') continue
    if (!hasValue(token.index)) continue

    out += parts[token.index] ?? ''
    seenPopulated += 1

    if (seenPopulated < populatedSlots.length) {
      const nextToken = tokens[i + 1]
      if (nextToken?.kind === 'literal') {
        out += nextToken.text
      }
    }
  }

  const lastToken = tokens[tokens.length - 1]
  if (lastToken?.kind === 'literal' && hasValue(slotTokens[slotTokens.length - 1].index)) {
    out += lastToken.text
  }

  return out
}

/**
 * Parses a combined text string back into `partCount` sub-values using `pattern`.
 * Returns `null` if the string does not match the pattern (e.g. free-form custom text).
 */
export function parseMultiPartValue(
  value: string,
  pattern: string | undefined,
  partCount: number
): string[] | null {
  const count = Math.max(2, Math.min(3, partCount))
  if (!value) return Array.from({ length: count }, () => '')

  const effectivePattern = pattern?.trim() ? pattern : getDefaultMultiPartPattern(count)
  const tokens = tokenizeMultiPartPattern(effectivePattern)
  const slotPositions = tokens
    .map((t, idx) => (t.kind === 'slot' ? { idx, slotIndex: t.index } : null))
    .filter((entry): entry is { idx: number; slotIndex: number } => entry !== null)

  if (slotPositions.length === 0) return null

  // Build full-pattern regex matching all referenced slots
  const lastSlotTokenIdx = slotPositions[slotPositions.length - 1].idx
  let regexSource = '^'
  const captureOrder: number[] = []
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    if (token.kind === 'literal') {
      regexSource += escapeRegExp(token.text)
    } else {
      captureOrder.push(token.index)
      regexSource += i === lastSlotTokenIdx ? '(.*)' : '(.*?)'
    }
  }
  regexSource += '$'

  const match = new RegExp(regexSource, 's').exec(value)
  if (match) {
    const result = Array.from({ length: count }, () => '')
    captureOrder.forEach((slotIndex, captureIdx) => {
      if (slotIndex >= 0 && slotIndex < count) {
        result[slotIndex] = match[captureIdx + 1] ?? ''
      }
    })
    return result
  }

  // Fallback for single-part partial value (e.g. only part 1 filled without trailing separator)
  const innerLiterals = tokens
    .slice(slotPositions[0].idx + 1, lastSlotTokenIdx)
    .filter((t): t is { kind: 'literal'; text: string } => t.kind === 'literal' && t.text.length > 0)
  const firstToken = tokens[0]
  const lastToken = tokens[tokens.length - 1]
  const hasLeadingLiteral = firstToken?.kind === 'literal' && firstToken.text.length > 0
  const hasTrailingLiteral = lastToken?.kind === 'literal' && lastToken.text.length > 0

  if (
    !hasLeadingLiteral &&
    !hasTrailingLiteral &&
    innerLiterals.every((lit) => !value.includes(lit.text))
  ) {
    const result = Array.from({ length: count }, () => '')
    result[0] = value
    return result
  }

  return null
}

/**
 * Computes the largest font size (between `minFontSize` and `baseFontSize`)
 * at which `text` fits inside `maxWidth`.
 */
export function computeFittedFontSize(
  measureWidth: MeasureTextWidth,
  text: string,
  baseFontSize: number,
  minFontSize: number | undefined,
  maxWidth: number
): number {
  if (!text || maxWidth <= 0) return baseFontSize
  const floorSize = Math.max(6, Math.min(minFontSize ?? baseFontSize, baseFontSize))

  if (measureWidth(text, baseFontSize) <= maxWidth) {
    return baseFontSize
  }

  let size = baseFontSize
  while (size > floorSize && measureWidth(text, size) > maxWidth) {
    size = Math.max(floorSize, size - 1)
  }
  return size
}

/**
 * Wraps text into lines that fit within `maxWidth`, supporting explicit newlines
 * as well as both space-delimited Latin text and CJK text without spaces.
 */
export function wrapTextLines(
  measureWidth: MeasureTextWidth,
  text: string,
  fontSize: number,
  maxWidth: number
): string[] {
  if (!text) return []
  if (maxWidth <= 0) return [text]

  const paragraphs = text.split(/\r?\n/)
  const lines: string[] = []

  for (const paragraph of paragraphs) {
    if (!paragraph) {
      lines.push('')
      continue
    }

    // Split into word tokens (keeping spaces) while letting long CJK runs split character-by-character.
    let currentLine = ''
    for (const char of Array.from(paragraph)) {
      const candidate = currentLine + char
      if (currentLine && measureWidth(candidate, fontSize) > maxWidth) {
        // If we are inside an English word (no CJK) and there is a space earlier in the line, wrap at that space.
        const lastSpace = currentLine.lastIndexOf(' ')
        if (lastSpace > 0 && !/\s/.test(char) && !isCjkChar(char)) {
          lines.push(currentLine.slice(0, lastSpace).trimEnd())
          currentLine = currentLine.slice(lastSpace + 1) + char
        } else {
          lines.push(currentLine.trimEnd())
          currentLine = char.trimStart()
        }
      } else {
        currentLine = candidate
      }
    }

    if (currentLine) {
      lines.push(currentLine)
    }
  }

  return lines
}

function isCjkChar(char: string): boolean {
  const code = char.codePointAt(0) ?? 0
  return (
    (code >= 0x3000 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xffef)
  )
}
