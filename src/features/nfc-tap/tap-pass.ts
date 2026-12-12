import {
  resolveTemplateAssetUrl,
  type DocumentTemplateConfig,
} from '@/templates/schema'

export type TapPassMode = 'generic' | 'custom'

/**
 * Forward-compatible payload contract for Stage 2 personalized NFC cards (`#/tap/<id>?d=...`).
 * Stage 1 URLs omit query data (`null`) and render the template's generic pass + thumbnail.
 */
export interface TapPassPayload {
  version: number
  /** Optional custom field overrides packed into a Stage 2 NFC link */
  values?: Record<string, string>
  /** Optional custom button destination (e.g. a Nintendo Friend Invite URL) */
  actionUrl?: string
  /** Optional hosted avatar image URL */
  photoUrl?: string
}

export interface TapPassModel {
  mode: TapPassMode
  template: DocumentTemplateConfig
  cardImageUrl: string
  accent: NonNullable<DocumentTemplateConfig['themeAccent']>
  payload: TapPassPayload | null
}

export type NfcChipFit = 'ntag213' | 'ntag215' | 'ntag216' | 'too-large'

const NDEF_URI_PREFIXES = [
  'https://www.',
  'http://www.',
  'https://',
  'http://',
]

/**
 * Decodes optional query parameters from `#/tap/<templateId>?...`.
 * In Stage 1, unrecognized or empty queries gracefully return `null` (generic template mode),
 * keeping every written Stage 1 NFC tag 100% compatible with Stage 2 extensions.
 */
export function decodeTapQuery(query: string | undefined): TapPassPayload | null {
  if (!query?.trim()) return null
  try {
    const params = new URLSearchParams(query.replace(/^\?/, ''))
    const customAction = params.get('url')?.trim()
    if (customAction && /^https?:\/\//i.test(customAction)) {
      return { version: 1, actionUrl: customAction }
    }
    // Reserved `d` parameter for Stage 2 compressed personalized card data
    return null
  } catch {
    return null
  }
}

/** Resolves the display model for the NFC Tap wallet view. */
export function resolveTapPass(
  template: DocumentTemplateConfig,
  query?: string,
  assetOverrides?: Record<string, string>
): TapPassModel {
  const payload = decodeTapQuery(query)
  const rawCardArt = template.thumbnail ?? template.sides[0]?.background ?? ''
  const resolvedDefault = resolveTemplateAssetUrl(template.id, rawCardArt)
  const cardImageUrl =
    assetOverrides?.[rawCardArt] ?? assetOverrides?.[resolvedDefault] ?? resolvedDefault

  return {
    mode: payload ? 'custom' : 'generic',
    template,
    cardImageUrl,
    accent: template.themeAccent ?? 'blue',
    payload,
  }
}

/** Builds a clean absolute `#/tap/<templateId>` URL suitable for writing to an NFC tag. */
export function buildNfcTapUrl(
  templateId: string,
  baseHref = typeof window !== 'undefined' ? window.location.href : 'https://inkpass.wenky.net/',
  query?: string
): string {
  const url = new URL(baseHref)
  const suffix = query ? `?${query.replace(/^\?/, '')}` : ''
  return `${url.origin}${url.pathname}#/tap/${encodeURIComponent(templateId)}${suffix}`
}

/**
 * Estimates the encoded NDEF URI record byte size on an NFC tag, accounting for standard
 * single-byte URI identifier compression (`https://` -> 1 byte) plus ~7 bytes of NDEF/TLV framing.
 */
export function estimateNdefUrlBytes(url: string): number {
  let payloadStr = url
  for (const prefix of NDEF_URI_PREFIXES) {
    if (url.startsWith(prefix)) {
      payloadStr = url.slice(prefix.length)
      break
    }
  }
  const utf8Len = new TextEncoder().encode(payloadStr).length
  // 1 byte URI prefix code + ~7 bytes NDEF header + TLV wrapper + terminator
  return utf8Len + 8
}

/** Returns the smallest common NTAG chip that comfortably fits `ndefBytes`. */
export function getNfcChipFit(ndefBytes: number): NfcChipFit {
  if (ndefBytes <= 144) return 'ntag213'
  if (ndefBytes <= 504) return 'ntag215'
  if (ndefBytes <= 888) return 'ntag216'
  return 'too-large'
}
