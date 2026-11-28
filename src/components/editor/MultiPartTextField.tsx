import * as React from 'react'
import { Dices } from 'lucide-react'
import { Button } from 'splatoon-ui/button'
import { Input } from 'splatoon-ui/input'
import {
  formatMultiPartValue,
  generateRandomPattern,
  getDefaultMultiPartPattern,
  parseMultiPartValue,
} from '@/engine/text-layout'
import { useI18n } from '@/i18n'
import { getLocalizedText, type TextFieldConfig } from '@/templates/schema'

interface MultiPartTextFieldProps {
  field: TextFieldConfig
  value: string
  onChange: (nextValue: string) => void
}

/**
 * Multi-part text input (2–3 sub-fields combined via a template pattern such as
 * `"{1}　{2}"` or `"{1} / {2} / {3}"`), with a Custom Text fallback toggle.
 */
export function MultiPartTextField({ field, value, onChange }: MultiPartTextFieldProps) {
  const { locale, t } = useI18n()
  const partsConfig = field.parts ?? []
  const partCount = Math.max(2, Math.min(3, partsConfig.length))
  const pattern = field.partPattern?.trim()
    ? field.partPattern
    : getDefaultMultiPartPattern(partCount)

  const [mode, setMode] = React.useState<'split' | 'custom'>(() => {
    if (!value) return 'split'
    return parseMultiPartValue(value, pattern, partCount) ? 'split' : 'custom'
  })
  const [partValues, setPartValues] = React.useState<string[]>(() => {
    const parsed = parseMultiPartValue(value, pattern, partCount)
    return parsed ?? Array.from({ length: partCount }, () => '')
  })
  const lastEmittedRef = React.useRef<string>(value)

  // Keep sub-inputs in sync when `value` changes externally (Fill Sample, Clear All, template switch)
  React.useEffect(() => {
    if (value === lastEmittedRef.current) return
    lastEmittedRef.current = value

    if (!value) {
      setPartValues(Array.from({ length: partCount }, () => ''))
      return
    }
    const parsed = parseMultiPartValue(value, pattern, partCount)
    if (parsed) {
      setPartValues(parsed)
    } else {
      setMode('custom')
    }
  }, [value, pattern, partCount])

  const sampleParts = React.useMemo(
    () => (field.sampleValue ? parseMultiPartValue(field.sampleValue, pattern, partCount) : null),
    [field.sampleValue, pattern, partCount]
  )

  const handlePartChange = (index: number, nextPart: string) => {
    const nextParts = Array.from({ length: partCount }, (_, i) =>
      i === index ? nextPart : (partValues[i] ?? '')
    )
    setPartValues(nextParts)
    const combined = formatMultiPartValue(nextParts, pattern)
    lastEmittedRef.current = combined
    onChange(combined)
  }

  const handleSwitchMode = (nextMode: 'split' | 'custom') => {
    if (nextMode === 'split') {
      const parsed = parseMultiPartValue(value, pattern, partCount)
      if (parsed) {
        setPartValues(parsed)
      }
    }
    setMode(nextMode)
  }

  return (
    <div className="space-y-2.5 rounded-lg border-2 border-chaos-black/15 bg-white/80 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSwitchMode('split')}
            className={`cursor-pointer rounded px-2.5 py-1 text-xs font-bold transition-colors ${
              mode === 'split'
                ? 'bg-chaos-black text-yellow'
                : 'bg-chaos-black/10 text-chaos-black hover:bg-chaos-black/20'
            }`}
          >
            {t('multiPart.splitMode')}
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('custom')}
            className={`cursor-pointer rounded px-2.5 py-1 text-xs font-bold transition-colors ${
              mode === 'custom'
                ? 'bg-chaos-black text-yellow'
                : 'bg-chaos-black/10 text-chaos-black hover:bg-chaos-black/20'
            }`}
          >
            {t('multiPart.customMode')}
          </button>
        </div>

        {field.randomPattern && (
          <Button
            type="button"
            size="sm"
            variant="yellow"
            leftIcon={<Dices className="h-4 w-4" />}
            onClick={() => onChange(generateRandomPattern(field.randomPattern!))}
          >
            {t('editor.randomize')}
          </Button>
        )}
      </div>

      {mode === 'custom' ? (
        <Input
          id={`field-${field.id}`}
          type="text"
          value={value}
          placeholder={getLocalizedText(field.placeholder, locale) || field.sampleValue || ''}
          onChange={(e) => {
            lastEmittedRef.current = e.target.value
            onChange(e.target.value)
          }}
          className="w-full"
        />
      ) : (
        <div
          className={`grid grid-cols-1 gap-2.5 ${
            partCount === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
          }`}
        >
          {Array.from({ length: partCount }, (_, idx) => {
            const cfg = partsConfig[idx]
            const subLabel =
              getLocalizedText(cfg?.label, locale) ||
              t('multiPart.partDefaultLabel', { index: idx + 1 })
            const subPlaceholder =
              getLocalizedText(cfg?.placeholder, locale) || sampleParts?.[idx] || ''
            return (
              <label key={idx} className="space-y-1 text-xs font-bold text-chaos-black/75">
                <span>{subLabel}</span>
                <Input
                  id={idx === 0 ? `field-${field.id}` : `field-${field.id}-part-${idx + 1}`}
                  type="text"
                  value={partValues[idx] ?? ''}
                  placeholder={subPlaceholder}
                  onChange={(e) => handlePartChange(idx, e.target.value)}
                  className="w-full"
                />
              </label>
            )
          })}
        </div>
      )}

      {mode === 'split' && value && (
        <div className="rounded bg-chaos-black/5 px-2.5 py-1.5 text-xs font-bold text-chaos-black">
          {t('multiPart.cardOutput', { value })}
        </div>
      )}
    </div>
  )
}
