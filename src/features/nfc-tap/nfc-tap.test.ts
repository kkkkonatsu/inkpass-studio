import { describe, expect, it } from 'vitest'
import { getTemplateById } from '@/templates/registry'
import {
  detectMobilePlatform,
  getNintendoAppLaunchUrl,
  NSO_ANDROID_INTENT_URL,
  NSO_APP_STORE_URL,
  NSO_IOS_SCHEME,
} from './app-launcher'
import {
  buildNfcTapUrl,
  decodeTapQuery,
  encodeTapTextData,
  estimateNdefUrlBytes,
  getNfcChipFit,
  getTapShareableFields,
  resolveTapPass,
} from './tap-pass'

describe('NFC Tap plugin', () => {
  it('builds compact NFC URLs that fit even on NTAG213 chips', () => {
    const url = buildNfcTapUrl('grizzco-staff-id', 'https://inkpass.wenky.net/#/editor/grizzco-staff-id')
    expect(url).toBe('https://inkpass.wenky.net/#/tap/grizzco-staff-id')

    const bytes = estimateNdefUrlBytes(url)
    expect(bytes).toBeLessThan(64)
    expect(getNfcChipFit(bytes)).toBe('ntag213')
    expect(getNfcChipFit(200)).toBe('ntag215')
    expect(getNfcChipFit(600)).toBe('ntag216')
    expect(getNfcChipFit(950)).toBe('too-large')
  })

  it('resolves generic template passes by default and preserves Stage 2 query extensibility', () => {
    const grizzco = getTemplateById('grizzco-staff-id')
    expect(grizzco).toBeDefined()

    const generic = resolveTapPass(grizzco!)
    expect(generic.mode).toBe('generic')
    expect(generic.accent).toBe('orange')
    expect(generic.cardImageUrl).toContain('/templates/grizzco-staff-id/')
    expect(generic.payload).toBeNull()
    expect(generic.details).toEqual([])

    // Unknown/future query params gracefully fall back instead of crashing
    expect(decodeTapQuery('')).toBeNull()
    expect(decodeTapQuery('d=future-stage2-token', grizzco)).toBeNull()
    expect(decodeTapQuery('url=https://example.com/invite')).toEqual({
      version: 1,
      actionUrl: 'https://example.com/invite',
    })
  })

  it('encodes and decodes selected UTF-8 card text fields compactly for the pass details panel', () => {
    const grizzco = getTemplateById('grizzco-staff-id')!
    const shareableIds = getTapShareableFields(grizzco).map((f) => f.id)
    // Excludes photo and linked mirror field (employeeIdBack)
    expect(shareableIds).not.toContain('photo')
    expect(shareableIds).not.toContain('employeeIdBack')
    expect(shareableIds).toContain('name')
    expect(shareableIds).toContain('employeeId')

    const values = {
      name: '鱶',
      nameKatakana: 'フウカ',
      affiliation: '現場作業部　イクラ収集課',
      salmonRank: 'たつじん＋３',
      expireDate: '2036-08-31',
      employeeId: 'SW-0000-0000-0000',
    }

    // Partial selection omits unchecked fields (e.g. affiliation)
    const token = encodeTapTextData(
      grizzco,
      values,
      new Set(['name', 'salmonRank', 'expireDate', 'employeeId'])
    )
    expect(token.startsWith('1.')).toBe(true)

    const url = buildNfcTapUrl(grizzco.id, 'https://inkpass.wenky.net/', `d=${token}`)
    const bytes = estimateNdefUrlBytes(url)
    expect(getNfcChipFit(bytes)).toBe('ntag213')

    const fullToken = encodeTapTextData(grizzco, values)
    const fullUrl = buildNfcTapUrl(grizzco.id, 'https://inkpass.wenky.net/', `d=${fullToken}`)
    expect(getNfcChipFit(estimateNdefUrlBytes(fullUrl))).toBe('ntag215')

    const resolved = resolveTapPass(grizzco, `d=${token}`)
    expect(resolved.mode).toBe('custom')
    expect(resolved.details.map((row) => [row.id, row.value])).toEqual([
      ['name', '鱶'],
      ['salmonRank', 'たつじん＋３'],
      ['expireDate', '2036年08月31日'],
      ['employeeId', 'SW-0000-0000-0000'],
    ])

    // All-empty values produce an empty token (generic link)
    expect(encodeTapTextData(grizzco, {})).toBe('')

    // Comm error Easter egg defaults to 15%, customizable via `?e=0..100`
    expect(resolveTapPass(grizzco).commErrorRate).toBe(15)
    const noEasterEgg = resolveTapPass(grizzco, 'e=0')
    expect(noEasterEgg.mode).toBe('generic')
    expect(noEasterEgg.commErrorRate).toBe(0)

    const alwaysError = resolveTapPass(grizzco, 'e=100')
    expect(alwaysError.mode).toBe('generic')
    expect(alwaysError.commErrorRate).toBe(100)

    // Invalid or out-of-range values fall back to default 15%
    expect(resolveTapPass(grizzco, 'e=150').commErrorRate).toBe(15)
    expect(resolveTapPass(grizzco, 'e=abc').commErrorRate).toBe(15)

    const customHalfError = resolveTapPass(grizzco, `d=${token}&e=50`)
    expect(customHalfError.mode).toBe('custom')
    expect(customHalfError.commErrorRate).toBe(50)
    expect(customHalfError.details.length).toBe(4)
  })

  it('picks the right Nintendo Switch App launcher URL per platform', () => {
    expect(detectMobilePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('ios')
    expect(detectMobilePlatform('Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe('android')
    expect(detectMobilePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('desktop')

    expect(getNintendoAppLaunchUrl('ios')).toBe(NSO_IOS_SCHEME)
    expect(getNintendoAppLaunchUrl('ios')).toContain('znca/game/4834290508791808')
    expect(getNintendoAppLaunchUrl('android')).toBe(NSO_ANDROID_INTENT_URL)
    expect(getNintendoAppLaunchUrl('android')).toContain('intent://znca/game/4834290508791808#Intent;')
    expect(getNintendoAppLaunchUrl('desktop')).toBe(NSO_APP_STORE_URL)
  })
})
