// Turns an uploaded statement (CSV / TXT / XLSX / HTML-style XLS / PDF) into a table: string[][]
// Files are identified by their CONTENT (magic bytes), never by the file name alone.
import JSZip from 'jszip'

export const MAX_FILE_BYTES = 5 * 1024 * 1024 // 5 MB
const MAX_ROWS = 5000
const MAX_COLS = 60
const MAX_UNZIPPED_BYTES = 40 * 1024 * 1024 // zip-bomb guard
const MAX_PDF_PAGES = 60

export class ImportError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'ImportError'
    this.status = status
  }
}

/* ------------------------------------------------------------------ */
/* File type detection                                                 */
/* ------------------------------------------------------------------ */

const startsWith = (buf, bytes) => bytes.every((b, i) => buf[i] === b)

export function detectFileType(buf, fileName = '') {
  if (!buf || !buf.length) throw new ImportError('The file is empty')
  if (buf.length > MAX_FILE_BYTES) throw new ImportError('File is larger than 5 MB', 413)

  const ext = (fileName.split('.').pop() || '').toLowerCase()

  if (startsWith(buf, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'pdf' // %PDF-
  if (startsWith(buf, [0x50, 0x4b, 0x03, 0x04])) return 'xlsx' // ZIP container (checked further later)
  if (startsWith(buf, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    throw new ImportError('This is an old binary .xls file. Open it in Excel and "Save As" .xlsx or .csv, then upload again.')
  }

  // Reject other known binary formats (executables, images, archives…)
  const BINARY_SIGNATURES = [
    [0x4d, 0x5a], // EXE/DLL
    [0x7f, 0x45, 0x4c, 0x46], // ELF
    [0x89, 0x50, 0x4e, 0x47], // PNG
    [0xff, 0xd8, 0xff], // JPEG
    [0x47, 0x49, 0x46, 0x38], // GIF
    [0x1f, 0x8b], // GZIP
    [0x52, 0x61, 0x72, 0x21], // RAR
    [0x37, 0x7a, 0xbc, 0xaf], // 7z
  ]
  if (BINARY_SIGNATURES.some((sig) => startsWith(buf, sig))) {
    throw new ImportError('Unsupported file. Upload a bank statement in CSV, Excel (.xlsx) or PDF format.', 415)
  }

  // Text-based: CSV/TXT or an HTML table saved with a .xls extension (common for Indian banks)
  const text = decodeText(buf)
  const head = text.slice(0, 2000).toLowerCase()
  if (/<(html|table|tr|td)[\s>]/.test(head) || (/<table[\s>]/.test(text.slice(0, 200000).toLowerCase()) && ext.startsWith('xls'))) return 'html'
  if (/^\s*<\?xml/.test(head) && head.includes('urn:schemas-microsoft-com:office:spreadsheet')) {
    throw new ImportError('This is an "XML Spreadsheet 2003" file. Save it as .xlsx or .csv and upload again.')
  }
  return 'csv'
}

/** Decode text, handling UTF-8/UTF-16 BOMs and Windows-1252 exports; rejects binary content */
export function decodeText(buf) {
  let text
  if (startsWith(buf, [0xff, 0xfe])) text = new TextDecoder('utf-16le').decode(buf.subarray(2))
  else if (startsWith(buf, [0xfe, 0xff])) text = new TextDecoder('utf-16be').decode(buf.subarray(2))
  else {
    const sample = buf.subarray(0, Math.min(buf.length, 8192))
    let nul = 0, ctrl = 0
    for (const b of sample) {
      if (b === 0) nul++
      else if (b < 9 || (b > 13 && b < 32)) ctrl++
    }
    if (nul > 0 || ctrl / sample.length > 0.02) {
      throw new ImportError('Unsupported file. Upload a bank statement in CSV, Excel (.xlsx) or PDF format.', 415)
    }
    text = new TextDecoder('utf-8').decode(buf)
    if (text.includes('�')) text = new TextDecoder('windows-1252').decode(buf)
  }
  return text.replace(/^﻿/, '')
}

/* ------------------------------------------------------------------ */
/* CSV / TXT                                                           */
/* ------------------------------------------------------------------ */

function detectDelimiter(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 40)
  let best = ',', bestScore = -1
  for (const d of [',', ';', '\t', '|']) {
    const counts = lines.map((l) => l.split(d).length - 1)
    const many = counts.filter((c) => c >= 2)
    // prefer the delimiter that appears consistently in many lines
    const score = many.length * 10 + Math.max(0, ...counts)
    if (score > bestScore) { best = d; bestScore = score }
  }
  return best
}

export function parseCsv(text) {
  const delim = detectDelimiter(text)
  const rows = []
  let row = [], field = '', inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ } else inQuotes = false
      } else field += c
    } else if (c === '"' && field.trim() === '') { field = ''; inQuotes = true }
    else if (c === delim) { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some((f) => f.trim() !== '')) rows.push(row.slice(0, MAX_COLS))
      row = []
      if (rows.length > MAX_ROWS) throw new ImportError(`Statement has more than ${MAX_ROWS} rows. Split it into smaller periods.`)
    } else field += c
  }
  row.push(field)
  if (row.some((f) => f.trim() !== '')) rows.push(row.slice(0, MAX_COLS))
  return rows.map((r) => r.map((f) => f.trim()))
}

/* ------------------------------------------------------------------ */
/* HTML tables (many Indian banks export these with a .xls extension)  */
/* ------------------------------------------------------------------ */

const decodeEntities = (s) =>
  s.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => { const c = Number(n); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : '' })
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => { const c = parseInt(n, 16); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : '' })

export function parseHtmlTable(text) {
  const body = text.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '')
  const rows = []
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
  let tr
  while ((tr = trRe.exec(body))) {
    const cells = []
    const tdRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi
    let td
    while ((td = tdRe.exec(tr[1])) && cells.length < MAX_COLS) {
      cells.push(decodeEntities(td[1].replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim())
    }
    if (cells.some(Boolean)) rows.push(cells)
    if (rows.length > MAX_ROWS) throw new ImportError(`Statement has more than ${MAX_ROWS} rows. Split it into smaller periods.`)
  }
  if (!rows.length) throw new ImportError('No table found in this file')
  return rows
}

/* ------------------------------------------------------------------ */
/* XLSX (Office Open XML) – read with JSZip, parse sheet XML ourselves  */
/* ------------------------------------------------------------------ */

const colIndex = (ref) => {
  const letters = ref.replace(/\d+/g, '')
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}
const xmlText = (s) => decodeEntities(s.replace(/<[^>]+>/g, ''))

// Excel serial date -> ISO date (Excel's 1900 leap-year bug included)
export const excelSerialToDate = (n) => {
  const ms = Math.round((n - 25569) * 86400 * 1000)
  const d = new Date(ms)
  return isNaN(d) ? null : d
}

export async function parseXlsx(buf) {
  let zip
  try {
    zip = await JSZip.loadAsync(buf, { checkCRC32: false })
  } catch {
    throw new ImportError('This Excel file is damaged or not a real .xlsx file')
  }

  // Zip-bomb / junk protection
  const files = Object.values(zip.files)
  if (files.length > 500) throw new ImportError('This Excel file has too many parts')
  const total = files.reduce((s, f) => s + (f._data?.uncompressedSize || 0), 0)
  if (total > MAX_UNZIPPED_BYTES) throw new ImportError('This Excel file is too large when unpacked')
  if (!zip.file('xl/workbook.xml')) throw new ImportError('This is a ZIP file, not an Excel workbook')
  if (zip.file('EncryptedPackage') || zip.file('EncryptionInfo')) throw new ImportError('This Excel file is password-protected. Remove the password and upload again.')

  // Shared strings
  const sst = []
  const sstXml = await zip.file('xl/sharedStrings.xml')?.async('string')
  if (sstXml) {
    const siRe = /<si>([\s\S]*?)<\/si>/g
    let si
    while ((si = siRe.exec(sstXml))) {
      const parts = [...si[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeEntities(m[1]))
      sst.push(parts.join(''))
    }
  }

  // Date-formatted styles -> so numeric cells in date columns become dates
  const dateStyles = new Set()
  const stylesXml = await zip.file('xl/styles.xml')?.async('string')
  if (stylesXml) {
    const customDateFmts = new Set(
      [...stylesXml.matchAll(/<numFmt[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)]
        .filter(([, , code]) => /[dmy]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]/g, '')) && !/^[#0.,% ]+$/.test(code))
        .map(([, id]) => Number(id))
    )
    const cellXfs = stylesXml.match(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/)
    if (cellXfs) {
      ;[...cellXfs[1].matchAll(/<xf\b[^>]*?numFmtId="(\d+)"/g)].forEach((m, i) => {
        const id = Number(m[1])
        if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || customDateFmts.has(id)) dateStyles.add(i)
      })
    }
  }

  // First visible worksheet
  const wb = await zip.file('xl/workbook.xml').async('string')
  const rels = (await zip.file('xl/_rels/workbook.xml.rels')?.async('string')) || ''
  const firstSheet = wb.match(/<sheet\b[^>]*r:id="([^"]+)"/)
  let sheetPath = 'xl/worksheets/sheet1.xml'
  if (firstSheet) {
    const rel = rels.match(new RegExp(`<Relationship[^>]*Id="${firstSheet[1]}"[^>]*Target="([^"]+)"`)) ||
      rels.match(new RegExp(`<Relationship[^>]*Target="([^"]+)"[^>]*Id="${firstSheet[1]}"`))
    if (rel) sheetPath = 'xl/' + rel[1].replace(/^\/?xl\//, '').replace(/^\//, '')
  }
  const sheetXml = await zip.file(sheetPath)?.async('string')
  if (!sheetXml) throw new ImportError('Could not find a worksheet in this Excel file')

  const rows = []
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g
  let r
  while ((r = rowRe.exec(sheetXml))) {
    const cells = []
    const cRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g
    let c
    while ((c = cRe.exec(r[1]))) {
      const attrs = c[1]
      const inner = c[2] || ''
      const ref = (attrs.match(/\br="([A-Z]+\d+)"/) || [])[1]
      const idx = ref ? colIndex(ref) : cells.length
      if (idx >= MAX_COLS) continue
      const t = (attrs.match(/\bt="([^"]+)"/) || [])[1]
      const s = Number((attrs.match(/\bs="(\d+)"/) || [])[1])
      const v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1]
      let value = ''
      if (t === 's') value = sst[Number(v)] ?? ''
      else if (t === 'inlineStr') value = xmlText((inner.match(/<is>([\s\S]*?)<\/is>/) || [])[1] || '')
      else if (t === 'str' || t === 'e') value = v ? decodeEntities(v) : ''
      else if (t === 'b') value = v === '1' ? 'TRUE' : 'FALSE'
      else if (v !== undefined) {
        const num = Number(v)
        if (dateStyles.has(s) && num > 1 && num < 2958466) {
          const d = excelSerialToDate(num)
          value = d ? d.toISOString().slice(0, 10) : v
        } else value = v
      }
      cells[idx] = String(value).trim()
    }
    for (let i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = ''
    if (cells.some(Boolean)) rows.push(cells)
    if (rows.length > MAX_ROWS) throw new ImportError(`Statement has more than ${MAX_ROWS} rows. Split it into smaller periods.`)
  }
  return rows
}

/* ------------------------------------------------------------------ */
/* PDF – text positions -> lines -> columns                            */
/* ------------------------------------------------------------------ */

let pdfjsPromise = null
const loadPdfjs = () => (pdfjsPromise ||= import('pdfjs-dist/legacy/build/pdf.mjs'))

export async function parsePdf(buf, { timeoutMs = 25000 } = {}) {
  const pdfjs = await loadPdfjs()
  let doc
  const task = pdfjs.getDocument({
    data: new Uint8Array(buf),
    isEvalSupported: false, // never run code from fonts (CVE-2024-4367 hardening)
    disableFontFace: true,
    useSystemFonts: false,
    stopAtErrors: false,
    verbosity: 0,
  })
  const timer = setTimeout(() => task.destroy(), timeoutMs)
  try {
    doc = await task.promise
  } catch (e) {
    clearTimeout(timer)
    if (e?.name === 'PasswordException') {
      throw new ImportError(
        'This PDF is password-protected. Open it on your computer, choose Print → "Save as PDF" to make an unlocked copy, and upload that. Finora never asks for your statement or bank passwords.'
      )
    }
    throw new ImportError('Could not read this PDF. It may be damaged or scanned as an image.')
  }

  try {
    if (doc.numPages > MAX_PDF_PAGES) throw new ImportError(`PDF has more than ${MAX_PDF_PAGES} pages. Download a shorter period.`)
    const rows = []
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p)
      const content = await page.getTextContent()
      const items = content.items
        .filter((it) => it.str && it.str.trim())
        .map((it) => ({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width || it.str.length * 4, h: Math.abs(it.transform[3]) || 8 }))

      // Group into lines by y (tolerance ~ half a line)
      items.sort((a, b) => b.y - a.y || a.x - b.x)
      const lines = []
      for (const it of items) {
        const line = lines.find((l) => Math.abs(l.y - it.y) <= Math.max(2, it.h * 0.45))
        if (line) line.items.push(it)
        else lines.push({ y: it.y, items: [it] })
      }
      for (const line of lines) {
        line.items.sort((a, b) => a.x - b.x)
        // Split into cells where there is a visible gap between text runs
        const cells = []
        let cur = null
        for (const it of line.items) {
          if (cur && it.x - (cur.x + cur.w) < Math.max(4, it.h * 0.9)) {
            cur.str += (it.x - (cur.x + cur.w) > 1 ? ' ' : '') + it.str
            cur.w = it.x + it.w - cur.x
          } else {
            if (cur) cells.push(cur)
            cur = { ...it }
          }
        }
        if (cur) cells.push(cur)
        rows.push({ cells: cells.map((c) => ({ text: c.str.trim(), x: c.x, right: c.x + c.w })), page: p })
      }
      page.cleanup()
      if (rows.length > MAX_ROWS * 3) throw new ImportError('PDF is too long. Download a shorter period.')
    }
    if (!rows.length) throw new ImportError('No text found in this PDF. Scanned/photographed statements are not supported; download the e-statement from your bank instead.')
    return pdfLinesToTable(rows)
  } finally {
    clearTimeout(timer)
    await task.destroy().catch(() => {})
  }
}

// Use the header line's column positions to place every text run in the right column
function pdfLinesToTable(lines) {
  const HEADER_WORDS = /^(date|txn date|tran date|transaction date|value date|value dt|narration|description|particulars|details|remarks|transaction remarks|debit|credit|withdrawal|deposit|withdrawals|deposits|amount|balance|chq|cheque|ref)/i
  const header = lines.find((l) => l.cells.filter((c) => HEADER_WORDS.test(c.text)).length >= 3)
  if (!header) return lines.map((l) => l.cells.map((c) => c.text))

  const cols = header.cells.map((c) => ({ x: c.x, right: c.right, center: (c.x + c.right) / 2 }))
  const table = []
  for (const line of lines) {
    if (line === header) { table.push(header.cells.map((c) => c.text)); continue }
    const row = new Array(cols.length).fill('')
    for (const cell of line.cells) {
      const center = (cell.x + cell.right) / 2
      // pick the header column this text overlaps most, else the nearest center
      let best = 0, bestScore = -Infinity
      cols.forEach((col, i) => {
        const overlap = Math.min(cell.right, col.right + 30) - Math.max(cell.x, col.x - 30)
        const score = overlap - Math.abs(center - col.center) * 0.5
        if (score > bestScore) { bestScore = score; best = i }
      })
      row[best] = row[best] ? `${row[best]} ${cell.text}` : cell.text
    }
    table.push(row)
  }
  return table
}

/* ------------------------------------------------------------------ */

export async function readStatement(buf, fileName) {
  const type = detectFileType(buf, fileName)
  let rows
  if (type === 'pdf') rows = await parsePdf(buf)
  else if (type === 'xlsx') rows = await parseXlsx(buf)
  else if (type === 'html') rows = parseHtmlTable(decodeText(buf))
  else rows = parseCsv(decodeText(buf))
  return { type, rows }
}
