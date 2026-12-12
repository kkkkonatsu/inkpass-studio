import * as React from 'react'
import { Check, Copy, ExternalLink, Nfc } from 'lucide-react'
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
import type { DocumentTemplateConfig } from '@/templates/schema'
import { buildNfcTapUrl, estimateNdefUrlBytes, getNfcChipFit } from './tap-pass'

interface NfcTapLinkButtonProps {
  template: DocumentTemplateConfig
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
 * a live Preview Tap UI button, and direct Web NFC writing on supported Android Chrome.
 */
export function NfcTapLinkButton({ template, isBuiltIn = true }: NfcTapLinkButtonProps) {
  const { t } = useI18n()
  const [open, setOpen] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const [nfcStatus, setNfcStatus] = React.useState<'idle' | 'writing' | 'written' | 'error'>('idle')
  const copyTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  if (!isBuiltIn) return null

  const tapUrl = buildNfcTapUrl(template.id)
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
        onClick={() => {
          setNfcStatus('idle')
          setOpen(true)
        }}
        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-bold text-chaos-black/65 underline-offset-4 transition-colors hover:text-blue hover:underline"
      >
        <Nfc className="h-4 w-4" />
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
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-chaos-black/65">
                <span>{t('nfcTap.urlLabel')}</span>
                <span className="rounded bg-chaos-black/8 px-2 py-0.5 font-mono text-[10px] font-extrabold text-chaos-black/80">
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
                href={buildHashPath({ page: 'tap', templateId: template.id })}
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
                  disabled={nfcStatus === 'writing'}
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
