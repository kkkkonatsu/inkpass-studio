import { formatDateString } from '@/engine/text-layout'
import {
  resolveTemplateAssetUrl,
  type CardFieldValues,
  type DocumentTemplateConfig,
  type LocalizedText,
  type TemplateField,
} from '@/templates/schema'

export type TapPassMode = 'generic' | 'custom'

export interface TapPassDetailRow {
  id: string
  label: LocalizedText
  value: string
}

/**
 * Forward-compatible payload contract for personalized NFC cards (`#/tap/<id>?d=1.<base64url>`).
 * Generic URLs omit query data (`null`) and render the template's default pass without personal fields.
 */
export const DEFAULT_COMM_ERROR_RATE = 15

export interface TapPassPayload {
  version: number
  /** Optional custom field values packed into the NFC link */
  values?: Record<string, string>
  /** Optional custom button destination (e.g. a Nintendo Friend Invite URL) */
  actionUrl?: string
  /** Optional hosted avatar image URL */
  photoUrl?: string
  /** Optional custom probability (0–100%) for the Splatoon 3 communication error Easter egg (`?e=0..100`) */
  commErrorRate?: number
}

export interface TapPassModel {
  mode: TapPassMode
  template: DocumentTemplateConfig
  cardImageUrl: string
  accent: NonNullable<DocumentTemplateConfig['themeAccent']>
  payload: TapPassPayload | null
  /** Localized key-value text rows decoded from the link for display in the pass details panel */
  details: TapPassDetailRow[]
  /** Probability (0–100%) of the Splatoon 3 communication error Easter egg (default 15) */
  commErrorRate: number
}

export type NfcChipFit = 'ntag213' | 'ntag215' | 'ntag216' | 'too-large'

const NDEF_URI_PREFIXES = [
  'https://www.',
  'http://www.',
  'https://',
  'http://',
]

const FIELD_DELIMITER = '\x1f'
const TEXT_PAYLOAD_PREFIX = '1.'

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!input || !/^[A-Za-z0-9_-]+$/.test(input)) return null
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4)
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

/**
 * Returns the ordered standalone text-like fields from a template that can be encoded into an NFC link.
 * Excludes photos, barcodes, and auto-linked mirror fields (those with `sourceFieldId`).
 */
export function getTapShareableFields(template: DocumentTemplateConfig): TemplateField[] {
  const seen = new Set<string>()
  const result: TemplateField[] = []
  for (const side of template.sides) {
    for (const field of side.fields) {
      if (seen.has(field.id)) continue
      if (field.type === 'photo' || field.type === 'barcode') continue
      if (field.sourceFieldId) continue
      seen.add(field.id)
      result.push(field)
    }
  }
  return result
}

/**
 * Encodes selected non-empty card text values into a compact URL-safe token (`1.<base64url>`).
 * Uses positional UTF-8 encoding with ASCII unit separators (no repeated field keys) to keep NDEF byte size minimal.
 */
export function encodeTapTextData(
  template: DocumentTemplateConfig,
  values: CardFieldValues,
  selectedFieldIds?: ReadonlySet<string>
): string {
  const fields = getTapShareableFields(template)
  const slots = fields.map((field) => {
    if (selectedFieldIds && !selectedFieldIds.has(field.id)) return ''
    const raw = values[field.id] ?? ''
    // Strip control delimiter if somehow pasted so positional decoding stays unambiguous
    return raw.replace(/\x1f/g, '').trim()
  })

  while (slots.length > 0 && slots[slots.length - 1] === '') {
    slots.pop()
  }
  if (slots.length === 0 || slots.every((slot) => slot === '')) {
    return ''
  }

  const encodedBytes = new TextEncoder().encode(slots.join(FIELD_DELIMITER))
  return `${TEXT_PAYLOAD_PREFIX}${bytesToBase64Url(encodedBytes)}`
}

/**
 * Decodes optional query parameters from `#/tap/<templateId>?...`.
 * Gracefully returns `null` for empty or unrecognized queries so generic Stage 1 NFC links always work.
 */
export function decodeTapQuery(
  query: string | undefined,
  template?: DocumentTemplateConfig
): TapPassPayload | null {
  if (!query?.trim()) return null
  try {
    const params = new URLSearchParams(query.replace(/^\?/, ''))
    let values: Record<string, string> | undefined
    let actionUrl: string | undefined

    const rawData = params.get('d')?.trim()
    if (rawData && rawData.startsWith(TEXT_PAYLOAD_PREFIX) && template) {
      const bytes = base64UrlToBytes(rawData.slice(TEXT_PAYLOAD_PREFIX.length))
      if (bytes) {
        const decoded = new TextDecoder().decode(bytes)
        const parts = decoded.split(FIELD_DELIMITER)
        const fields = getTapShareableFields(template)
        const mapped: Record<string, string> = {}
        for (let i = 0; i < Math.min(parts.length, fields.length); i += 1) {
          const val = parts[i]?.trim()
          if (val) {
            mapped[fields[i].id] = val
          }
        }
        if (Object.keys(mapped).length > 0) {
          values = mapped
        }
      }
    }

    const customAction = params.get('url')?.trim()
    if (customAction && /^https?:\/\//i.test(customAction)) {
      actionUrl = customAction
    }

    let commErrorRate: number | undefined
    const rawRate = params.get('e')?.trim()
    if (rawRate && /^\d{1,3}$/.test(rawRate)) {
      const parsed = Number(rawRate)
      if (parsed >= 0 && parsed <= 100) {
        commErrorRate = parsed
      }
    }

    if (!values && !actionUrl && commErrorRate === undefined) return null
    return {
      version: 1,
      ...(values ? { values } : {}),
      ...(actionUrl ? { actionUrl } : {}),
      ...(commErrorRate !== undefined ? { commErrorRate } : {}),
    }
  } catch {
    return null
  }
}

function formatDetailValue(field: TemplateField, rawValue: string): string {
  if (field.type === 'date') {
    return formatDateString(rawValue, field.format, { fullWidth: field.fullWidth })
  }
  return rawValue
}

/** Resolves the display model for the NFC Tap wallet view. */
export function resolveTapPass(
  template: DocumentTemplateConfig,
  query?: string,
  assetOverrides?: Record<string, string>
): TapPassModel {
  const payload = decodeTapQuery(query, template)
  const rawCardArt = template.thumbnail ?? template.sides[0]?.background ?? ''
  const resolvedDefault = resolveTemplateAssetUrl(template.id, rawCardArt)
  const cardImageUrl =
    assetOverrides?.[rawCardArt] ?? assetOverrides?.[resolvedDefault] ?? resolvedDefault

  const details: TapPassDetailRow[] = []
  if (payload?.values) {
    for (const field of getTapShareableFields(template)) {
      const raw = payload.values[field.id]?.trim()
      if (!raw) continue
      details.push({
        id: field.id,
        label: field.label,
        value: formatDetailValue(field, raw),
      })
    }
  }

  return {
    mode: payload?.values || payload?.actionUrl ? 'custom' : 'generic',
    template,
    cardImageUrl,
    accent: template.themeAccent ?? 'blue',
    payload,
    details,
    commErrorRate: payload?.commErrorRate ?? DEFAULT_COMM_ERROR_RATE,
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
