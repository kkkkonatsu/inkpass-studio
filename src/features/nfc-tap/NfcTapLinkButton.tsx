import * as React from 'react'
import { Check, ChevronDown, Copy, ExternalLink, Nfc } from 'lucide-react'
import { Button } from 'splatoon-ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from 'splatoon-ui/dialog'
import { useI18n } from '@/i18n'
import { buildHashPath } from '@/router'
import {
  getLocalizedText,
  type CardFieldValues,
  type DocumentTemplateConfig,
} from '@/templates/schema'
import {
  buildNfcTapUrl,
  DEFAULT_COMM_ERROR_RATE,
  encodeTapTextData,
  estimateNdefUrlBytes,
  getNfcChipFit,
  getTapShareableFields,
} from './tap-pass'

interface NfcTapLinkButtonProps {
  template: DocumentTemplateConfig
  /** Current card values from the Editor (optional; encoded only when the user opts in). */
  values?: CardFieldValues
  /** NFC tap links only resolve for built-in templates hosted on the site (not browser-only drafts). */
  isBuiltIn?: boolean
}

interface WebNfcReaderLike {
  write: (message: { records: Array<{ recordType: string; data: string }> }) => Promise<void>
}

function getWebNfcConstructor(): (new () => WebNfcReaderLike) | null {
  if (typeof window === 'undefined') return null
  const ctor = (window as unknown as { NDEFReader?: new () => WebNfcReaderLike }).NDEFReader
  return typeof ctor === 'function' ? ctor : null
}

/**
 * Self-contained "NFC Card Link" button + modal dropped into the Editor header.
 * Gives users a short NTAG213/215/216-compatible URL for their printed NFC card,
 * an optional toggle to embed selected text fields into the URL, a live Preview Tap UI button,
 * and direct Web NFC writing on supported Android Chrome.
 */
export function NfcTapLinkButton({
  template,
  values = {},
  isBuiltIn = true,
}: NfcTapLinkButtonProps) {
  const { locale, t } = useI18n()
  const [open, setOpen] = React.useState(false)
  const [includeCardInfo, setIncludeCardInfo] = React.useState(false)
  const [commErrorRate, setCommErrorRate] = React.useState(DEFAULT_COMM_ERROR_RATE)
  const [advancedOpen, setAdvancedOpen] = React.useState(false)
  const [excludedFieldIds, setExcludedFieldIds] = React.useState<Set<string>>(() => new Set())
  const [copied, setCopied] = React.useState(false)
  const [nfcStatus, setNfcStatus] = React.useState<'idle' | 'writing' | 'written' | 'error'>('idle')
  const copyTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    setExcludedFieldIds(new Set())
  }, [template.id])

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  const shareableFields = React.useMemo(() => getTapShareableFields(template), [template])
  const filledFields = React.useMemo(
    () => shareableFields.filter((field) => Boolean(values[field.id]?.trim())),
    [shareableFields, values]
  )

  const selectedFieldIds = React.useMemo(() => {
    const next = new Set<string>()
    for (const field of filledFields) {
      if (!excludedFieldIds.has(field.id)) {
        next.add(field.id)
      }
    }
    return next
  }, [filledFields, excludedFieldIds])

  const encodedQuery = React.useMemo(() => {
    const parts: string[] = []
    if (includeCardInfo && selectedFieldIds.size > 0) {
      const token = encodeTapTextData(template, values, selectedFieldIds)
      if (token) parts.push(`d=${token}`)
    }
    if (commErrorRate !== DEFAULT_COMM_ERROR_RATE) {
      parts.push(`e=${commErrorRate}`)
    }
    return parts.length > 0 ? parts.join('&') : undefined
  }, [includeCardInfo, commErrorRate, selectedFieldIds, template, values])

  if (!isBuiltIn) return null

  const tapUrl = buildNfcTapUrl(template.id, undefined, encodedQuery)
  const previewHash = buildHashPath({
    page: 'tap',
    templateId: template.id,
    ...(encodedQuery ? { query: encodedQuery } : {}),
  })
  const ndefBytes = estimateNdefUrlBytes(tapUrl)
  const chipFit = getNfcChipFit(ndefBytes)
  const supportsWebNfc = Boolean(getWebNfcConstructor())

  const chipLabel =
    chipFit === 'ntag213'
      ? 'NTAG213 / 215 / 216'
      : chipFit === 'ntag215'
        ? 'NTAG215 / 216'
        : chipFit === 'ntag216'
          ? 'NTAG216'
          : 'URL > 888 B'

  const toggleField = (fieldId: string) => {
    setCopied(false)
    setNfcStatus('idle')
    setExcludedFieldIds((prev) => {
      const next = new Set(prev)
      if (next.has(fieldId)) {
        next.delete(fieldId)
      } else {
        next.add(fieldId)
      }
      return next
    })
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(tapUrl)
      setCopied(true)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback: user can still copy directly from the readonly input
    }
  }

  const handleWriteWebNfc = async () => {
    const NdefCtor = getWebNfcConstructor()
    if (!NdefCtor) return
    setNfcStatus('writing')
    try {
      const writer = new NdefCtor()
      await writer.write({ records: [{ recordType: 'url', data: tapUrl }] })
      setNfcStatus('written')
    } catch {
      setNfcStatus('error')
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={t('nfcTap.openLinkModal')}
        title={t('nfcTap.openLinkModal')}
        onClick={() => {
          setNfcStatus('idle')
          setCopied(false)
          setOpen(true)
        }}
        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-bold text-chaos-black/65 underline-offset-4 transition-colors hover:text-blue hover:underline"
      >
        <Nfc className="h-4 w-4 shrink-0" />
        <span>{t('nfcTap.openLinkModal')}</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md !animate-none ![transform:translate(-50%,-50%)]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Nfc className="h-5 w-5 text-blue" />
              <span>{t('nfcTap.modalTitle')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              {t('nfcTap.modalDescription')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-1">
            {/* Optional toggle: include text fields from the editor in the NFC link */}
            <div className="space-y-2 rounded-lg border-2 border-chaos-black/15 bg-chaos-black/[0.03] p-3">
              <label className="flex cursor-pointer items-start gap-2.5 select-none">
                <input
                  type="checkbox"
                  checked={includeCardInfo}
                  onChange={(e) => {
                    setIncludeCardInfo(e.target.checked)
                    setCopied(false)
                    setNfcStatus('idle')
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-blue"
                />
                <span className="space-y-0.5">
                  <span className="block text-xs font-extrabold text-chaos-black">
                    {t('nfcTap.includeCardInfo')}
                  </span>
                  <span className="block text-[11px] leading-snug text-chaos-black/60">
                    {t('nfcTap.includeCardInfoHint')}
                  </span>
                </span>
              </label>

              {includeCardInfo &&
                (filledFields.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {filledFields.map((field) => {
                      const active = selectedFieldIds.has(field.id)
                      return (
                        <button
                          key={field.id}
                          type="button"
                          onClick={() => toggleField(field.id)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                            active
                              ? 'border-blue bg-blue text-white'
                              : 'border-chaos-black/20 bg-white text-chaos-black/55 hover:border-chaos-black/40'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                          <span>{getLocalizedText(field.label, locale)}</span>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="pt-0.5 text-[11px] font-semibold text-chaos-black/55">
                    {t('nfcTap.noCardTextYet')}
                  </p>
                ))}

              <div className="border-t border-chaos-black/10 pt-2">
                <button
                  type="button"
                  aria-expanded={advancedOpen}
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-chaos-black/60 transition-colors hover:text-chaos-black"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      advancedOpen ? 'rotate-180' : ''
                    }`}
                  />
                  <span>{t('nfcTap.advancedOptions')}</span>
                </button>

                {advancedOpen && (
                  <div className="mt-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="nfc-comm-error-rate"
                        className="text-xs font-extrabold text-chaos-black"
                      >
                        {t('nfcTap.commErrorChanceLabel')}
                      </label>
                      <span className="rounded bg-chaos-black/8 px-2 py-0.5 font-mono text-[10px] font-extrabold text-chaos-black/80">
                        {commErrorRate === 0
                          ? `0% · ${t('nfcTap.commErrorOff')}`
                          : commErrorRate === DEFAULT_COMM_ERROR_RATE
                            ? `${commErrorRate}% · ${t('nfcTap.commErrorDefault')}`
                            : `${commErrorRate}%`}
                      </span>
                    </div>

                    <input
                      id="nfc-comm-error-rate"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={commErrorRate}
                      onChange={(e) => {
                        setCommErrorRate(Number(e.target.value))
                        setCopied(false)
                        setNfcStatus('idle')
                      }}
                      className="w-full cursor-pointer accent-blue"
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[0, DEFAULT_COMM_ERROR_RATE, 50, 100].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setCommErrorRate(preset)
                            setCopied(false)
                            setNfcStatus('idle')
                          }}
                          className={`cursor-pointer rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold transition-colors ${
                            commErrorRate === preset
                              ? 'border-blue bg-blue text-white'
                              : 'border-chaos-black/20 bg-white text-chaos-black/65 hover:border-chaos-black/40'
                          }`}
                        >
                          {preset === 0
                            ? `0% (${t('nfcTap.commErrorOff')})`
                            : preset === DEFAULT_COMM_ERROR_RATE
                              ? `${preset}% (${t('nfcTap.commErrorDefault')})`
                              : `${preset}%`}
                        </button>
                      ))}
                    </div>

                    <p className="text-[11px] leading-snug text-chaos-black/60">
                      {t('nfcTap.commErrorChanceHint')}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-chaos-black/65">
                <span>{t('nfcTap.urlLabel')}</span>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                    chipFit === 'too-large'
                      ? 'bg-red/15 text-red'
                      : 'bg-chaos-black/8 text-chaos-black/80'
                  }`}
                >
                  ~{ndefBytes} B · {chipLabel}
                </span>
              </div>
              <input
                type="text"
                readOnly
                value={tapUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-lg border-2 border-chaos-black/25 bg-chaos-black/[0.04] px-3 py-2 font-mono text-xs font-semibold text-chaos-black focus:border-blue focus:outline-none"
              />
              {chipFit === 'too-large' && (
                <p className="text-[11px] font-bold text-red">{t('nfcTap.chipTooLargeWarning')}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="yellow"
                hasChevron={false}
                leftIcon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                onClick={() => void handleCopy()}
              >
                {copied ? t('nfcTap.copied') : t('nfcTap.copyLink')}
              </Button>

              <a
                href={previewHash}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border-2 border-chaos-black bg-white px-3 py-2 text-xs font-extrabold text-chaos-black transition-colors hover:bg-blue hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t('nfcTap.previewTapUi')}</span>
              </a>
            </div>

            {supportsWebNfc && (
              <div className="space-y-1.5 border-t border-chaos-black/15 pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="blue"
                  hasChevron={false}
                  className="w-full"
                  leftIcon={<Nfc className="h-4 w-4" />}
                  disabled={nfcStatus === 'writing' || chipFit === 'too-large'}
                  onClick={() => void handleWriteWebNfc()}
                >
                  {nfcStatus === 'writing'
                    ? t('nfcTap.webNfcWriting')
                    : t('nfcTap.webNfcWriteButton')}
                </Button>
                {nfcStatus === 'written' && (
                  <p className="text-xs font-bold text-emerald-700">{t('nfcTap.webNfcSuccess')}</p>
                )}
                {nfcStatus === 'error' && (
                  <p className="text-xs font-bold text-red">{t('nfcTap.webNfcError')}</p>
                )}
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-chaos-black/60">
              {t('nfcTap.modalTip')}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
