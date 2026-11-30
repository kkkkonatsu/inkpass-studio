import { describe, expect, it } from 'vitest'
import { findBundledFont } from '@/fonts'
import {
  convertToJapaneseKanji,
  findMissingFontChars,
  isCodePointInGlyphRanges,
  parseGlyphRanges,
  suggestJapaneseKanjiFix,
} from './font-glyphs'

describe('font glyph coverage & JP Kanji conversion', () => {
  it('parses compact hex ranges and checks code points accurately', () => {
    const ranges = parseGlyphRanges('20-7e,3000,4e00-4e05')
    expect(isCodePointInGlyphRanges(ranges, 0x41)).toBe(true) // 'A'
    expect(isCodePointInGlyphRanges(ranges, 0x3000)).toBe(true) // full-width space
    expect(isCodePointInGlyphRanges(ranges, 0x4e03)).toBe(true)
    expect(isCodePointInGlyphRanges(ranges, 0x4e06)).toBe(false)
    expect(isCodePointInGlyphRanges(ranges, 0x1f991)).toBe(false) // squid emoji
  })

  it('detects Simplified-only characters missing from bundled Japanese card fonts', () => {
    const serif = findBundledFont('source-han-serif-jp-heavy')
    const wapuro = findBundledFont('wapuro-mincho')
    expect(serif?.glyphRanges).toBeTruthy()
    expect(wapuro?.glyphRanges).toBeTruthy()

    expect(findMissingFontChars('現場作業部　イクラ収集課', serif?.glyphRanges)).toEqual([])
    expect(findMissingFontChars('美术学科　员工证', serif?.glyphRanges)).toEqual(['术', '员', '证'])
    expect(findMissingFontChars('美术学科　员工证', wapuro?.glyphRanges)).toEqual(['术', '员', '证'])
    // Rare Japanese kanji used in sample cards are supported
    expect(findMissingFontChars('鱶 鱓', serif?.glyphRanges)).toEqual([])
  })

  it('converts Simplified/Traditional Chinese to Japanese Shinjitai and suggests fixes only when helpful', async () => {
    const serif = findBundledFont('source-han-serif-jp-heavy')
    expect(await convertToJapaneseKanji('美术学院 现场作业部 樱花 黑猫')).toBe(
      '美術学院 現場作業部 桜花 黒猫'
    )

    const fix = await suggestJapaneseKanjiFix('美术学科　员工证', serif?.glyphRanges)
    expect(fix).toEqual({
      converted: '美術学科　員工証',
      remainingMissing: [],
    })

    // Already valid Japanese text needs no conversion
    expect(await suggestJapaneseKanjiFix('美術学部　美術学科', serif?.glyphRanges)).toBeNull()

    // Unconvertible emoji still reports no fix suggestion
    expect(await suggestJapaneseKanjiFix('イカ🦑', serif?.glyphRanges)).toBeNull()
  })
})
