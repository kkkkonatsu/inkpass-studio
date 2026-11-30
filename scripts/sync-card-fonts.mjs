import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const FONT_EXTENSIONS = new Set(['.woff2', '.woff', '.ttf', '.otf'])
const SFNT_VERSIONS = new Set([0x00010000, 0x4f54544f, 0x74727565]) // TTF, OTTO (OTF), true

function mergeAndEncodeRanges(ranges) {
  if (ranges.length === 0) return ''
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const merged = []
  for (const [start, end] of ranges) {
    if (start > end) continue
    const last = merged[merged.length - 1]
    if (last && start <= last[1] + 1) {
      if (end > last[1]) last[1] = end
    } else {
      merged.push([start, end])
    }
  }
  return merged
    .map(([start, end]) =>
      start === end ? start.toString(16) : `${start.toString(16)}-${end.toString(16)}`
    )
    .join(',')
}

function parseCmapFormat12(buf, offset) {
  if (offset + 16 > buf.length) return []
  const numGroups = buf.readUInt32BE(offset + 12)
  const ranges = []
  for (let i = 0; i < numGroups; i += 1) {
    const pos = offset + 16 + i * 12
    if (pos + 12 > buf.length) break
    const start = buf.readUInt32BE(pos)
    const end = buf.readUInt32BE(pos + 4)
    const startGlyphId = buf.readUInt32BE(pos + 8)
    if (start === end && startGlyphId === 0) continue
    if (start <= 0x10ffff) {
      ranges.push([start, Math.min(end, 0x10ffff)])
    }
  }
  return ranges
}

function parseCmapFormat4(buf, offset) {
  if (offset + 14 > buf.length) return []
  const segCountX2 = buf.readUInt16BE(offset + 6)
  const segCount = segCountX2 >> 1
  const endCodesStart = offset + 14
  const startCodesStart = endCodesStart + segCountX2 + 2
  const idDeltasStart = startCodesStart + segCountX2
  const idRangeOffsetsStart = idDeltasStart + segCountX2
  if (idRangeOffsetsStart + segCountX2 > buf.length) return []

  const ranges = []
  for (let i = 0; i < segCount; i += 1) {
    const endCode = buf.readUInt16BE(endCodesStart + i * 2)
    const startCode = buf.readUInt16BE(startCodesStart + i * 2)
    if (startCode === 0xffff && endCode === 0xffff) continue

    const idDelta = buf.readInt16BE(idDeltasStart + i * 2)
    const rangeOffsetPos = idRangeOffsetsStart + i * 2
    const idRangeOffset = buf.readUInt16BE(rangeOffsetPos)

    if (idRangeOffset === 0) {
      let runStart = -1
      for (let cp = startCode; cp <= endCode; cp += 1) {
        const glyphId = (cp + idDelta) & 0xffff
        if (glyphId !== 0) {
          if (runStart < 0) runStart = cp
        } else if (runStart >= 0) {
          ranges.push([runStart, cp - 1])
          runStart = -1
        }
      }
      if (runStart >= 0) ranges.push([runStart, endCode])
    } else {
      let runStart = -1
      for (let cp = startCode; cp <= endCode; cp += 1) {
        const glyphPos = rangeOffsetPos + idRangeOffset + (cp - startCode) * 2
        if (glyphPos + 2 > buf.length) break
        let glyphId = buf.readUInt16BE(glyphPos)
        if (glyphId !== 0) {
          glyphId = (glyphId + idDelta) & 0xffff
        }
        if (glyphId !== 0) {
          if (runStart < 0) runStart = cp
        } else if (runStart >= 0) {
          ranges.push([runStart, cp - 1])
          runStart = -1
        }
      }
      if (runStart >= 0) ranges.push([runStart, endCode])
    }
  }
  return ranges
}

/**
 * Extracts a compact hex-encoded Unicode coverage string (e.g. `"20-7e,3000-303f"`)
 * from an OpenType/TrueType (`cmap` Format 12 or Format 4) binary buffer.
 * Returns `undefined` for non-SFNT files (e.g. `.woff2` or dummy test files).
 */
export function extractSfntGlyphRanges(buf) {
  if (!buf || buf.length < 12) return undefined
  const version = buf.readUInt32BE(0)
  if (!SFNT_VERSIONS.has(version)) return undefined

  const numTables = buf.readUInt16BE(4)
  let cmapOffset = -1
  for (let i = 0; i < numTables; i += 1) {
    const entryOffset = 12 + i * 16
    if (entryOffset + 16 > buf.length) break
    const tag = buf.toString('ascii', entryOffset, entryOffset + 4)
    if (tag === 'cmap') {
      cmapOffset = buf.readUInt32BE(entryOffset + 8)
      break
    }
  }
  if (cmapOffset < 0 || cmapOffset + 4 > buf.length) return undefined

  const numSubtables = buf.readUInt16BE(cmapOffset + 2)
  let bestFormat12 = -1
  let bestFormat4 = -1

  for (let i = 0; i < numSubtables; i += 1) {
    const recOffset = cmapOffset + 4 + i * 8
    if (recOffset + 8 > buf.length) break
    const platformId = buf.readUInt16BE(recOffset)
    const encodingId = buf.readUInt16BE(recOffset + 2)
    const subtableOffset = cmapOffset + buf.readUInt32BE(recOffset + 4)
    if (subtableOffset + 2 > buf.length) continue

    const format = buf.readUInt16BE(subtableOffset)
    const isUnicodePlatform = platformId === 0 || (platformId === 3 && (encodingId === 1 || encodingId === 10))
    if (!isUnicodePlatform) continue

    if (format === 12 && (bestFormat12 < 0 || (platformId === 3 && encodingId === 10))) {
      bestFormat12 = subtableOffset
    } else if (format === 4 && (bestFormat4 < 0 || (platformId === 3 && encodingId === 1))) {
      bestFormat4 = subtableOffset
    }
  }

  const rawRanges =
    bestFormat12 >= 0
      ? parseCmapFormat12(buf, bestFormat12)
      : bestFormat4 >= 0
        ? parseCmapFormat4(buf, bestFormat4)
        : []

  const encoded = mergeAndEncodeRanges(rawRanges)
  return encoded || undefined
}

function toSlug(raw) {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'card-font'
}

function toPrettyLabel(baseName) {
  return baseName.replace(/[-_]+/g, ' ').trim() || baseName
}

function toSafeFamily(baseName) {
  const cleaned = baseName.replace(/[^a-zA-Z0-9_-]/g, '_')
  return cleaned ? `CardFont_${cleaned}` : 'CardFont_Custom'
}

/**
 * Scans a font directory for `.woff2`, `.woff`, `.ttf`, and `.otf` files,
 * merging optional display-name / family metadata from `fonts.json` if present.
 */
export function scanCardFontsDir(fontsDir, urlBasePath = '/templates/_fonts', seenIds = new Set()) {
  if (!existsSync(fontsDir)) {
    return []
  }

  let overrides = {}
  const metaPath = path.join(fontsDir, 'fonts.json')
  if (existsSync(metaPath)) {
    try {
      const parsed = JSON.parse(readFileSync(metaPath, 'utf8'))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        overrides = parsed
      }
    } catch (error) {
      console.warn(`[sync-fonts] Could not parse ${metaPath}:`, error)
    }
  }

  const entries = readdirSync(fontsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((fileName) => FONT_EXTENSIONS.has(path.extname(fileName).toLowerCase()))
    .sort((a, b) => a.localeCompare(b))

  const normalizedBase = urlBasePath.replace(/\/+$/, '')

  return entries.map((fileName) => {
    const ext = path.extname(fileName)
    const baseName = path.basename(fileName, ext)
    const meta =
      overrides[fileName] && typeof overrides[fileName] === 'object' ? overrides[fileName] : {}

    let id = typeof meta.id === 'string' && meta.id.trim() ? meta.id.trim() : toSlug(baseName)
    let suffix = 2
    while (seenIds.has(id)) {
      id = `${toSlug(baseName)}-${suffix}`
      suffix += 1
    }
    seenIds.add(id)

    const family =
      typeof meta.family === 'string' && meta.family.trim()
        ? meta.family.trim()
        : toSafeFamily(baseName)
    const label =
      typeof meta.label === 'string' && meta.label.trim()
        ? meta.label.trim()
        : toPrettyLabel(baseName)

    const record = {
      id,
      family,
      label,
      url: `${normalizedBase}/${encodeURIComponent(fileName)}`,
    }

    if (typeof meta.weight === 'string' && meta.weight.trim()) {
      record.weight = meta.weight.trim()
    }
    if (typeof meta.style === 'string' && meta.style.trim()) {
      record.style = meta.style.trim()
    }

    const lowerExt = ext.toLowerCase()
    if (lowerExt === '.ttf' || lowerExt === '.otf') {
      try {
        const fontBytes = readFileSync(path.join(fontsDir, fileName))
        const glyphRanges = extractSfntGlyphRanges(fontBytes)
        if (glyphRanges) {
          record.glyphRanges = glyphRanges
        }
      } catch (error) {
        console.warn(`[sync-fonts] Could not extract glyph coverage for ${fileName}:`, error)
      }
    }

    return record
  })
}

/**
 * Indexes shared fonts from `public/templates/_fonts/` plus any optional
 * per-template fonts inside `public/templates/<id>/fonts/`.
 */
export function scanAllTemplateFonts(templatesRootDir) {
  const seenIds = new Set()
  const sharedDir = path.join(templatesRootDir, '_fonts')
  const discovered = [...scanCardFontsDir(sharedDir, '/templates/_fonts', seenIds)]

  if (existsSync(templatesRootDir)) {
    const subdirs = readdirSync(templatesRootDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('_'))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b))

    for (const templateDirName of subdirs) {
      const localFontsDir = path.join(templatesRootDir, templateDirName, 'fonts')
      if (existsSync(localFontsDir)) {
        const localFonts = scanCardFontsDir(
          localFontsDir,
          `/templates/${encodeURIComponent(templateDirName)}/fonts`,
          seenIds
        )
        discovered.push(...localFonts)
      }
    }
  }

  return discovered
}

const isCliEntry =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isCliEntry) {
  const __dirname = path.dirname(fileURLToPath(import.meta.url))
  const rootDir = path.resolve(__dirname, '..')
  const templatesDir = path.join(rootDir, 'public', 'templates')
  const sharedFontsDir = path.join(templatesDir, '_fonts')
  const outputPath = path.join(rootDir, 'src', 'fonts', 'card-fonts.json')

  mkdirSync(sharedFontsDir, { recursive: true })
  mkdirSync(path.dirname(outputPath), { recursive: true })

  const discovered = scanAllTemplateFonts(templatesDir)
  writeFileSync(outputPath, `${JSON.stringify(discovered, null, 2)}\n`, 'utf8')
  console.log(
    `[sync-fonts] Indexed ${discovered.length} bundled card font(s) from public/templates/.`
  )
}
