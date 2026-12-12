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
  estimateNdefUrlBytes,
  getNfcChipFit,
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

    // Unknown/future query params gracefully fall back instead of crashing
    expect(decodeTapQuery('')).toBeNull()
    expect(decodeTapQuery('d=future-stage2-token')).toBeNull()
    expect(decodeTapQuery('url=https://example.com/invite')).toEqual({
      version: 1,
      actionUrl: 'https://example.com/invite',
    })
  })

  it('picks the right Nintendo Switch App launcher URL per platform', () => {
    expect(detectMobilePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('ios')
    expect(detectMobilePlatform('Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe('android')
    expect(detectMobilePlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('desktop')

    expect(getNintendoAppLaunchUrl('ios')).toBe(NSO_IOS_SCHEME)
    expect(getNintendoAppLaunchUrl('android')).toBe(NSO_ANDROID_INTENT_URL)
    expect(getNintendoAppLaunchUrl('desktop')).toBe(NSO_APP_STORE_URL)
  })
})
