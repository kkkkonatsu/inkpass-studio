import * as React from 'react'
import { Download, FileText, RotateCcw, Type } from 'lucide-react'
import { Button } from 'splatoon-ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from 'splatoon-ui/select'
import { computeBleedGeometry } from '@/engine/bleed'
import { renderSideToCanvas } from '@/engine/canvas-renderer'
import {
  canvasToPngBlob,
  canvasToPngBytes,
  computeExportResolution,
  createCardPdfBytes,
  downloadBlob,
  EXPORT_MAX_PPI,
  EXPORT_MIN_PPI,
  EXPORT_PRESS_PPI,
  EXPORT_WEB_PPI,
  type ExportPresetId,
  type ExportResolutionSpec,
  type PdfLayoutMode,
} from '@/engine/exporter'
import { registerUploadedFont } from '@/engine/font-loader'
import {
  findBundledFont,
  loadBundledFont,
  mergeCardFonts,
  type BundledCardFont,
} from '@/fonts'
import { useI18n } from '@/i18n'
import {
  getLocalizedText,
  type CardFieldValues,
  type DocumentTemplateConfig,
  type TemplateSide,
} from '@/templates/schema'

const TEMPLATE_DEFAULT_FONT_KEY = '__template_default__'
const UPLOADED_FONT_KEY = '__uploaded_font__'

export interface SelectedCardFont {
  source: 'bundled' | 'uploaded'
  id?: string
  name: string
  family: string
}

interface ExportPanelProps {
  template: DocumentTemplateConfig
  activeSide: TemplateSide
  values: CardFieldValues
  exportMode: 'filled' | 'blank'
  onExportModeChange: (next: 'filled' | 'blank') => void
  exportBleedMm: number
  onExportBleedMmChange: (next: number) => void
  selectedFont: SelectedCardFont | null
  onSelectedFontChange: (next: SelectedCardFont | null) => void
  assetOverrides?: Record<string, string>
  extraFonts?: readonly BundledCardFont[]
}

export function ExportPanel({
  template,
  activeSide,
  values,
  exportMode,
  onExportModeChange,
  exportBleedMm,
  onExportBleedMmChange,
  selectedFont,
  onSelectedFontChange,
  assetOverrides,
  extraFonts,
}: ExportPanelProps) {
  const { locale, t } = useI18n()
  const [exportPreset, setExportPreset] = React.useState<ExportPresetId>('web')
  const [resolutionSpec, setResolutionSpec] = React.useState<ExportResolutionSpec>({
    kind: 'ppi',
    ppi: EXPORT_WEB_PPI,
  })
  const [ppiDraft, setPpiDraft] = React.useState<string>(String(EXPORT_WEB_PPI))
  const [pdfLayout, setPdfLayout] = React.useState<PdfLayoutMode>('card')
  const [pngPickerOpen, setPngPickerOpen] = React.useState(false)
  const [exportingSideId, setExportingSideId] = React.useState<string | null>(null)
  const [isExporting, setIsExporting] = React.useState(false)
  const [fontError, setFontError] = React.useState<string | null>(null)

  const availableFonts = React.useMemo(() => mergeCardFonts(extraFonts), [extraFonts])
  const maxBleedMm = Math.max(0, template.bleedMm ?? 0)
  const bleedInfo = React.useMemo(
    () =>
      computeBleedGeometry(
        template.canvasSize,
        template.physicalSizeMm,
        maxBleedMm,
        exportBleedMm
      ),
    [template.canvasSize, template.physicalSizeMm, maxBleedMm, exportBleedMm]
  )
  const resolutionMetrics = React.useMemo(
    () => computeExportResolution(bleedInfo, resolutionSpec),
    [bleedInfo, resolutionSpec]
  )

  React.useEffect(() => {
    setExportPreset('web')
    setResolutionSpec({ kind: 'ppi', ppi: EXPORT_WEB_PPI })
    setPpiDraft(String(EXPORT_WEB_PPI))
    setPdfLayout('card')
    setPngPickerOpen(false)
  }, [template.id])

  const handleSelectPreset = (next: ExportPresetId) => {
    setExportPreset(next)
    if (next === 'web') {
      setResolutionSpec({ kind: 'ppi', ppi: EXPORT_WEB_PPI })
      setPpiDraft(String(EXPORT_WEB_PPI))
      setPdfLayout('card')
      onExportBleedMmChange(0)
    } else if (next === 'press') {
      setResolutionSpec({ kind: 'ppi', ppi: EXPORT_PRESS_PPI })
      setPpiDraft(String(EXPORT_PRESS_PPI))
      onExportBleedMmChange(maxBleedMm)
    } else {
      setPpiDraft(String(resolutionMetrics.effectivePpi))
    }
  }

  const handleSelectQuickResolution = (spec: ExportResolutionSpec) => {
    setResolutionSpec(spec)
    const nextMetrics = computeExportResolution(bleedInfo, spec)
    setPpiDraft(String(nextMetrics.effectivePpi))
  }

  const commitPpiDraft = () => {
    const parsed = Number(ppiDraft)
    const clamped = Number.isFinite(parsed)
      ? Math.max(EXPORT_MIN_PPI, Math.min(EXPORT_MAX_PPI, Math.round(parsed)))
      : EXPORT_WEB_PPI
    setResolutionSpec({ kind: 'ppi', ppi: clamped })
    setPpiDraft(String(clamped))
  }

  const templateDefaultBundledFont = findBundledFont(template.defaultFontId, extraFonts)
  const templateDefaultLabel = templateDefaultBundledFont
    ? t('editor.fontDefaultNamed', { name: templateDefaultBundledFont.label })
    : t('editor.fontDefaultLabel')

  const handleSelectFontValue = async (nextValue: string | null) => {
    if (!nextValue) return
    setFontError(null)

    if (nextValue === TEMPLATE_DEFAULT_FONT_KEY) {
      onSelectedFontChange(null)
      return
    }

    if (nextValue === UPLOADED_FONT_KEY) {
      return
    }

    const bundled = findBundledFont(nextValue, extraFonts)
    if (bundled) {
      await loadBundledFont(bundled)
      onSelectedFontChange({
        source: 'bundled',
        id: bundled.id,
        name: bundled.label,
        family: bundled.family,
      })
    }
  }

  const handleFontUpload = async (file: File | undefined) => {
    if (!file) return
    setFontError(null)
    try {
      const family = await registerUploadedFont(file)
      onSelectedFontChange({ source: 'uploaded', name: file.name, family })
    } catch {
      setFontError(t('editor.fontLoadError'))
    }
  }

  const handleDownloadPng = async (targetSide: TemplateSide) => {
    setIsExporting(true)
    setExportingSideId(targetSide.id)
    try {
      const canvas = await renderSideToCanvas(template, targetSide, values, {
        mode: exportMode,
        scale: resolutionMetrics.scale,
        exportBleedMm: bleedInfo.exportBleedMm,
        fontFamilyOverride: selectedFont?.family,
        assetOverrides,
        extraFonts,
      })
      const blob = await canvasToPngBlob(canvas)
      const suffix = exportMode === 'blank' ? '-blank' : ''
      const sidePart = template.sides.length > 1 ? `-${targetSide.id}` : ''
      downloadBlob(blob, `${template.id}${sidePart}${suffix}.png`)
    } finally {
      setIsExporting(false)
      setExportingSideId(null)
    }
  }

  const handleDownloadPdf = async () => {
    setIsExporting(true)
    try {
      const sidePngBuffers: Uint8Array[] = []
      for (const side of template.sides) {
        const canvas = await renderSideToCanvas(template, side, values, {
          mode: exportMode,
          scale: resolutionMetrics.scale,
          exportBleedMm: bleedInfo.exportBleedMm,
          fontFamilyOverride: selectedFont?.family,
          assetOverrides,
          extraFonts,
        })
        sidePngBuffers.push(await canvasToPngBytes(canvas))
      }

      const pdfBytes = await createCardPdfBytes(sidePngBuffers, template.physicalSizeMm, {
        layout: pdfLayout,
        cropMarks: true,
        exportBleedMm: bleedInfo.exportBleedMm,
      })
      const blob = new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
      const suffix = exportMode === 'blank' ? '-blank' : ''
      const layoutPart = pdfLayout === 'a4-sheet' ? '-a4' : ''
      downloadBlob(blob, `${template.id}${layoutPart}${suffix}.pdf`)
    } finally {
      setIsExporting(false)
    }
  }

  const selectValue =
    selectedFont?.source === 'bundled' && selectedFont.id
      ? selectedFont.id
      : selectedFont?.source === 'uploaded'
        ? UPLOADED_FONT_KEY
        : TEMPLATE_DEFAULT_FONT_KEY

  const triggerLabel =
    selectedFont?.source === 'bundled'
      ? selectedFont.name
      : selectedFont?.source === 'uploaded'
        ? t('editor.fontCustomActive', { name: selectedFont.name })
        : templateDefaultLabel

  return (
    <div className="space-y-5 rounded-xl border-3 border-chaos-black bg-[#f5f0e8] p-5 text-chaos-black shadow-[4px_4px_0px_#0d0d0d]">
      {/* Card font selector (bundled project fonts + user upload) */}
      <div className="space-y-2.5 border-b-2 border-chaos-black/15 pb-4">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Type className="h-4 w-4 text-blue" />
          <span>{t('editor.fontSectionTitle')}</span>
        </div>

        {availableFonts.length > 0 ? (
          <Select value={selectValue} onValueChange={handleSelectFontValue}>
            <SelectTrigger className="w-full" aria-label={t('editor.fontSectionTitle')}>
              <SelectValue>{triggerLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TEMPLATE_DEFAULT_FONT_KEY}>{templateDefaultLabel}</SelectItem>
              {availableFonts.map((font) => (
                <SelectItem key={font.id} value={font.id}>
                  {font.label}
                </SelectItem>
              ))}
              {selectedFont?.source === 'uploaded' && (
                <SelectItem value={UPLOADED_FONT_KEY}>
                  {t('editor.fontCustomActive', { name: selectedFont.name })}
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        ) : (
          <p className="text-xs font-semibold text-chaos-black/70">{triggerLabel}</p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer">
            <input
              type="file"
              accept=".ttf,.otf,.woff,.woff2"
              className="sr-only"
              onChange={(e) => {
                handleFontUpload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <span className="inline-flex items-center gap-1.5 rounded-md border-2 border-chaos-black bg-white px-3 py-1.5 text-xs font-bold text-chaos-black transition-colors hover:bg-yellow">
              {t('editor.uploadFont')}
            </span>
          </label>

          {selectedFont && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => onSelectedFontChange(null)}
            >
              {t('editor.resetFont')}
            </Button>
          )}
        </div>

        {fontError && <p className="text-xs font-semibold text-red">{fontError}</p>}
      </div>

      {/* Export mode (Filled vs Blank Template) */}
      <div className="space-y-2">
        <div className="text-xs font-extrabold tracking-wide text-chaos-black/70 uppercase">
          {t('export.modeLabel')}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onExportModeChange('filled')}
            className={`rounded-md border-2 border-chaos-black px-3 py-2 text-xs font-extrabold transition-colors ${
              exportMode === 'filled'
                ? 'bg-chaos-black text-yellow'
                : 'bg-white text-chaos-black hover:bg-yellow/40'
            }`}
          >
            {t('export.modeFilled')}
          </button>
          <button
            type="button"
            onClick={() => onExportModeChange('blank')}
            className={`rounded-md border-2 border-chaos-black px-3 py-2 text-xs font-extrabold transition-colors ${
              exportMode === 'blank'
                ? 'bg-chaos-black text-yellow'
                : 'bg-white text-chaos-black hover:bg-yellow/40'
            }`}
          >
            {t('export.modeBlank')}
          </button>
        </div>
      </div>

      {/* Export Preset (InDesign-style Web / Press Quality / Custom) */}
      <div className="space-y-2.5">
        <div className="text-xs font-extrabold tracking-wide text-chaos-black/70 uppercase">
          {t('export.presetLabel')}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'web', labelKey: 'export.presetWeb' },
              { id: 'press', labelKey: 'export.presetPress' },
              { id: 'custom', labelKey: 'export.presetCustom' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPreset(item.id)}
              className={`cursor-pointer rounded-md border-2 border-chaos-black px-2 py-2 text-xs font-extrabold transition-colors ${
                exportPreset === item.id
                  ? 'bg-chaos-black text-yellow'
                  : 'bg-white text-chaos-black hover:bg-yellow/40'
              }`}
            >
              {t(item.labelKey)}
            </button>
          ))}
        </div>

        {/* Live output spec summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-chaos-black/15 bg-white/75 px-2.5 py-1.5 font-mono text-[11px] font-bold text-chaos-black/75">
          <span>
            {resolutionMetrics.widthPx} × {resolutionMetrics.heightPx} px ·{' '}
            {resolutionMetrics.effectivePpi} ppi
          </span>
          <span className={bleedInfo.exportBleedMm > 0 ? 'text-blue' : 'text-chaos-black/55'}>
            {bleedInfo.exportBleedMm > 0
              ? t('export.bleedSummaryMm', { mm: bleedInfo.exportBleedMm })
              : t('export.bleedSummaryNone')}
          </span>
        </div>
      </div>

      {/* Custom resolution (PPI) controls */}
      {exportPreset === 'custom' && (
        <div className="space-y-2 rounded-lg border-2 border-chaos-black/15 bg-white/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-wide text-chaos-black/75 uppercase">
              {t('export.resolutionLabel')}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={EXPORT_MIN_PPI}
                max={EXPORT_MAX_PPI}
                step={1}
                aria-label={t('export.resolutionLabel')}
                value={ppiDraft}
                onChange={(e) => {
                  const raw = e.target.value
                  setPpiDraft(raw)
                  const parsed = Number(raw)
                  if (
                    raw.trim() !== '' &&
                    Number.isFinite(parsed) &&
                    parsed >= EXPORT_MIN_PPI &&
                    parsed <= EXPORT_MAX_PPI
                  ) {
                    setResolutionSpec({ kind: 'ppi', ppi: Math.round(parsed) })
                  }
                }}
                onBlur={commitPpiDraft}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitPpiDraft()
                    e.currentTarget.blur()
                  }
                }}
                className="w-20 rounded border-2 border-chaos-black/25 bg-white px-2 py-1 text-right font-mono text-xs font-bold"
              />
              <span className="font-mono text-[11px] font-bold text-chaos-black/65">ppi</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectQuickResolution({ kind: 'ppi', ppi: EXPORT_WEB_PPI })}
              className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] font-bold transition-colors ${
                resolutionSpec.kind === 'ppi' && resolutionSpec.ppi === EXPORT_WEB_PPI
                  ? 'border-chaos-black bg-chaos-black text-yellow'
                  : 'border-chaos-black/25 bg-white text-chaos-black hover:bg-yellow'
              }`}
            >
              300 ppi
            </button>
            <button
              type="button"
              onClick={() => handleSelectQuickResolution({ kind: 'ppi', ppi: EXPORT_PRESS_PPI })}
              className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] font-bold transition-colors ${
                resolutionSpec.kind === 'ppi' && resolutionSpec.ppi === EXPORT_PRESS_PPI
                  ? 'border-chaos-black bg-chaos-black text-yellow'
                  : 'border-chaos-black/25 bg-white text-chaos-black hover:bg-yellow'
              }`}
            >
              600 ppi
            </button>
            <button
              type="button"
              onClick={() => handleSelectQuickResolution({ kind: 'native' })}
              className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] font-bold transition-colors ${
                resolutionSpec.kind === 'native'
                  ? 'border-chaos-black bg-chaos-black text-yellow'
                  : 'border-chaos-black/25 bg-white text-chaos-black hover:bg-yellow'
              }`}
            >
              {t('export.resolutionNative', { ppi: resolutionMetrics.nativePpi })}
            </button>
          </div>
        </div>
      )}

      {/* Bleed selector (shown in Custom mode when template defines bleedMm > 0) */}
      {exportPreset === 'custom' && maxBleedMm > 0 && (
        <div className="space-y-2 rounded-lg border-2 border-chaos-black/15 bg-white/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-wide text-chaos-black/75 uppercase">
              {t('export.bleedLabel')}
            </span>
            <span className="font-mono text-xs font-bold text-blue">
              {bleedInfo.exportBleedMm} mm ({bleedInfo.exportSizeMm.width} ×{' '}
              {bleedInfo.exportSizeMm.height} mm)
            </span>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={maxBleedMm}
              step={0.5}
              value={bleedInfo.exportBleedMm}
              onChange={(e) => onExportBleedMmChange(Number(e.target.value))}
              className="flex-1 accent-blue"
            />
            <input
              type="number"
              min={0}
              max={maxBleedMm}
              step={0.5}
              value={bleedInfo.exportBleedMm}
              onChange={(e) => {
                const parsed = Number(e.target.value)
                const clamped = Number.isFinite(parsed)
                  ? Math.max(0, Math.min(maxBleedMm, parsed))
                  : 0
                onExportBleedMmChange(clamped)
              }}
              className="w-16 rounded border-2 border-chaos-black/25 bg-white px-2 py-1 text-right font-mono text-xs font-bold"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-chaos-black/60">
            <span>{t('export.bleedHint', { max: maxBleedMm })}</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onExportBleedMmChange(0)}
                className="cursor-pointer rounded border border-chaos-black/25 bg-white px-2 py-0.5 text-[11px] font-bold hover:bg-yellow"
              >
                0 mm
              </button>
              <button
                type="button"
                onClick={() => onExportBleedMmChange(maxBleedMm)}
                className="cursor-pointer rounded border border-chaos-black/25 bg-white px-2 py-0.5 text-[11px] font-bold hover:bg-yellow"
              >
                {maxBleedMm} mm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PDF layout mode (shown for Press Quality and Custom) */}
      {exportPreset !== 'web' && (
        <div className="space-y-2">
          <div className="text-xs font-extrabold tracking-wide text-chaos-black/70 uppercase">
            {t('export.pdfLayoutLabel')}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPdfLayout('card')}
              className={`cursor-pointer rounded-md border-2 border-chaos-black px-3 py-2 text-xs font-extrabold transition-colors ${
                pdfLayout === 'card'
                  ? 'bg-blue text-white'
                  : 'bg-white text-chaos-black hover:bg-blue/10'
              }`}
            >
              {t('export.layoutCard', {
                w: bleedInfo.exportSizeMm.width,
                h: bleedInfo.exportSizeMm.height,
              })}
            </button>
            <button
              type="button"
              onClick={() => setPdfLayout('a4-sheet')}
              className={`cursor-pointer rounded-md border-2 border-chaos-black px-3 py-2 text-xs font-extrabold transition-colors ${
                pdfLayout === 'a4-sheet'
                  ? 'bg-blue text-white'
                  : 'bg-white text-chaos-black hover:bg-blue/10'
              }`}
            >
              {t('export.layoutA4')}
            </button>
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex flex-col gap-2.5 pt-1">
        <Button
          type="button"
          size="sm"
          variant="yellow"
          hasChevron={false}
          className="w-full"
          leftIcon={<Download className="h-4 w-4" />}
          disabled={isExporting}
          aria-expanded={template.sides.length > 1 ? pngPickerOpen : undefined}
          onClick={() => {
            if (template.sides.length > 1) {
              setPngPickerOpen((prev) => !prev)
            } else {
              void handleDownloadPng(activeSide)
            }
          }}
        >
          {isExporting && exportingSideId === null
            ? t('export.exporting')
            : t('export.downloadPng')}
        </Button>

        {pngPickerOpen && template.sides.length > 1 && (
          <div className="space-y-2 rounded-lg border-2 border-chaos-black bg-white p-2.5">
            <div className="text-[11px] font-extrabold tracking-wide text-chaos-black/65 uppercase">
              {t('export.choosePngSide')}
            </div>
            <div
              className={`grid gap-2 ${
                template.sides.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {template.sides.map((side) => (
                <button
                  key={side.id}
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleDownloadPng(side)}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border-2 border-chaos-black bg-yellow px-3 py-2 text-xs font-extrabold text-chaos-black shadow-[2px_2px_0px_#0d0d0d] transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {exportingSideId === side.id
                      ? t('export.exporting')
                      : getLocalizedText(side.label, locale)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <Button
          type="button"
          size="sm"
          variant="blue"
          hasChevron={false}
          className="w-full"
          leftIcon={<FileText className="h-4 w-4" />}
          disabled={isExporting}
          onClick={handleDownloadPdf}
        >
          {isExporting && exportingSideId === null ? t('export.exporting') : t('export.downloadPdf')}
        </Button>
      </div>

      {template.sides.length > 1 && (
        <p className="text-xs text-chaos-black/65">{t('export.multiSidePngHint')}</p>
      )}
    </div>
  )
}
