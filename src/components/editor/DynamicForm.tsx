import * as React from 'react'
import { Barcode, Dices, Link2, Trash2, Upload } from 'lucide-react'
import { Button } from 'splatoon-ui/button'
import { Input } from 'splatoon-ui/input'
import { Label } from 'splatoon-ui/label'
import { resolveActiveFieldFont, type FontOverrideSelection } from '@/engine/font-glyphs'
import { formatDateString, generateRandomPattern } from '@/engine/text-layout'
import type { BundledCardFont } from '@/fonts'
import { useI18n } from '@/i18n'
import {
  getLocalizedText,
  type CardFieldValues,
  type DocumentTemplateConfig,
  type PhotoFieldConfig,
  type TemplateField,
  type TemplateSide,
} from '@/templates/schema'
import { DateEraField } from './DateEraField'
import { FontGlyphWarning } from './FontGlyphWarning'
import { MultiPartTextField } from './MultiPartTextField'
import { PhotoCropModal } from './PhotoCropModal'
import { QuickInsertBar } from './QuickInsertBar'
import { SelectOrCustomField } from './SelectOrCustomField'
import { SplashtagPicker } from './SplashtagPicker'

interface DynamicFormProps {
  template: DocumentTemplateConfig
  side: TemplateSide
  values: CardFieldValues
  onChange: (fieldId: string, nextValue: string) => void
  selectedFont?: FontOverrideSelection | null
  extraFonts?: readonly BundledCardFont[]
}

/**
 * Generates an accessible form automatically from a template side's `fields` array.
 * Adding a new field in `config.json` automatically renders its matching editor control here.
 */
export function DynamicForm({
  template,
  side,
  values,
  onChange,
  selectedFont,
  extraFonts,
}: DynamicFormProps) {
  const { locale, t } = useI18n()
  const formContainerRef = React.useRef<HTMLDivElement | null>(null)

  const [cropTarget, setCropTarget] = React.useState<{
    field: PhotoFieldConfig
    rawSrc: string
  } | null>(null)

  const hasTextInputs = React.useMemo(
    () => side.fields.some((f) => f.type !== 'photo' && !f.sourceFieldId),
    [side.fields]
  )

  const allFieldsMap = React.useMemo(() => {
    const map = new Map<string, { field: TemplateField; side: TemplateSide }>()
    for (const s of template.sides) {
      for (const f of s.fields) map.set(f.id, { field: f, side: s })
    }
    return map
  }, [template])

  const handlePhotoSelect = (field: PhotoFieldConfig, file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCropTarget({ field, rawSrc: reader.result })
      }
    }
    reader.readAsDataURL(file)
  }

  return (
    <div ref={formContainerRef} className="space-y-5">
      {hasTextInputs && <QuickInsertBar containerRef={formContainerRef} />}

      {side.fields.map((field) => {
        const label = getLocalizedText(field.label, locale) || field.id
        const placeholder = getLocalizedText(field.placeholder, locale) || field.sampleValue || ''
        const helpText = getLocalizedText(field.helpText, locale)
        const value = values[field.id] ?? ''

        // Linked fields automatically mirror another field (e.g. Back ID & Barcode mirroring Front ID)
        if (field.sourceFieldId) {
          const sourceEntry = allFieldsMap.get(field.sourceFieldId)
          const rawSourceLabel = sourceEntry
            ? getLocalizedText(sourceEntry.field.label, locale) || sourceEntry.field.id
            : field.sourceFieldId
          const sourceLabel =
            sourceEntry && sourceEntry.side.id !== side.id
              ? `${getLocalizedText(sourceEntry.side.label, locale)} · ${rawSourceLabel}`
              : rawSourceLabel

          return (
            <div
              key={field.id}
              className="flex items-center gap-2 rounded-lg border border-dashed border-chaos-black/25 bg-white/60 px-3 py-2 text-xs font-semibold text-chaos-black/70"
            >
              {field.type === 'barcode' ? (
                <Barcode className="h-4 w-4 shrink-0 text-blue" />
              ) : (
                <Link2 className="h-4 w-4 shrink-0 text-blue" />
              )}
              <span>
                {label}:{' '}
                {t(field.type === 'barcode' ? 'editor.barcodeAutoLinked' : 'editor.fieldAutoLinked', {
                  field: sourceLabel,
                })}
              </span>
            </div>
          )
        }

        const activeFieldFont =
          field.type !== 'photo' && field.type !== 'barcode'
            ? resolveActiveFieldFont(template, field, selectedFont, extraFonts)
            : undefined
        const glyphCheckText =
          field.type === 'date'
            ? formatDateString(value, field.format, { fullWidth: field.fullWidth })
            : value
        const canConvertField =
          field.type !== 'date' || !/^\d{4}-\d{1,2}-\d{1,2}$/.test(value.trim())

        return (
          <div key={field.id} className="space-y-1.5">
            <Label htmlFor={`field-${field.id}`} className="text-chaos-black">
              {label}
            </Label>

            {field.type === 'photo' && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border-2 border-chaos-black/15 bg-white/80 p-3">
                {value && (
                  <img
                    src={value}
                    alt={label}
                    className="h-16 w-14 rounded border-2 border-chaos-black object-cover"
                  />
                )}

                <label className="cursor-pointer">
                  <input
                    id={`field-${field.id}`}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      handlePhotoSelect(field, e.target.files?.[0])
                      e.target.value = ''
                    }}
                  />
                  <span className="inline-flex items-center gap-2 rounded-md border-2 border-chaos-black bg-yellow px-3 py-2 text-xs font-extrabold text-chaos-black shadow-[2px_2px_0px_#0d0d0d] transition-transform hover:-translate-y-0.5">
                    <Upload className="h-4 w-4" />
                    {value ? t('editor.changePhoto') : t('editor.uploadPhoto')}
                  </span>
                </label>

                {value && (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => onChange(field.id, '')}
                  >
                    {t('editor.removePhoto')}
                  </Button>
                )}
              </div>
            )}

            {field.type === 'text' &&
              (field.parts && field.parts.length >= 2 ? (
                <MultiPartTextField
                  field={field}
                  value={value}
                  onChange={(next) => onChange(field.id, next)}
                />
              ) : (
                <div className="flex items-center gap-2">
                  <Input
                    id={`field-${field.id}`}
                    type="text"
                    value={value}
                    placeholder={placeholder}
                    onChange={(e) => onChange(field.id, e.target.value)}
                    className="w-full"
                  />
                  {field.randomPattern && (
                    <Button
                      type="button"
                      size="sm"
                      variant="yellow"
                      leftIcon={<Dices className="h-4 w-4" />}
                      onClick={() =>
                        onChange(field.id, generateRandomPattern(field.randomPattern!))
                      }
                    >
                      {t('editor.randomize')}
                    </Button>
                  )}
                </div>
              ))}

            {field.type === 'barcode' && !field.sourceFieldId && (
              <div className="flex items-center gap-2">
                <Input
                  id={`field-${field.id}`}
                  type="text"
                  value={value}
                  placeholder={placeholder}
                  onChange={(e) => onChange(field.id, e.target.value)}
                  className="w-full"
                />
                {field.randomPattern && (
                  <Button
                    type="button"
                    size="sm"
                    variant="yellow"
                    leftIcon={<Dices className="h-4 w-4" />}
                    onClick={() => onChange(field.id, generateRandomPattern(field.randomPattern!))}
                  >
                    {t('editor.randomize')}
                  </Button>
                )}
              </div>
            )}

            {field.type === 'date' && (
              <DateEraField
                field={field}
                value={value}
                onChange={(next) => onChange(field.id, next)}
              />
            )}

            {field.type === 'select-or-custom' && (
              <SelectOrCustomField
                field={field}
                value={value}
                onChange={(next) => onChange(field.id, next)}
              />
            )}

            {field.type === 'splashtag-title' && (
              <SplashtagPicker
                field={field}
                value={value}
                onChange={(next) => onChange(field.id, next)}
              />
            )}

            {field.type !== 'photo' && field.type !== 'barcode' && value && (
              <FontGlyphWarning
                text={glyphCheckText}
                rawValue={value}
                font={activeFieldFont}
                canConvert={canConvertField}
                onApplyConverted={(next) => onChange(field.id, next)}
              />
            )}

            {helpText && <p className="text-xs text-chaos-black/60">{helpText}</p>}
          </div>
        )
      })}

      <PhotoCropModal
        open={Boolean(cropTarget)}
        imageSrc={cropTarget?.rawSrc ?? null}
        aspect={cropTarget ? cropTarget.field.width / cropTarget.field.height : 4 / 5}
        targetWidth={cropTarget?.field.width ?? 300}
        targetHeight={cropTarget?.field.height ?? 375}
        onCancel={() => setCropTarget(null)}
        onApply={(croppedDataUrl) => {
          if (cropTarget) {
            onChange(cropTarget.field.id, croppedDataUrl)
          }
          setCropTarget(null)
        }}
      />
    </div>
  )
}
