// Table (string[][]) -> normalised transactions.
// Handles HDFC, SBI, ICICI, Axis, Kotak, Yes, IDFC, PNB, BoB and generic layouts.
import { ImportError, excelSerialToDate } from './readers.js'
import { detectPaymentMethod, extractAnyRef, describe, directionFromText } from './narration.js'

// Defence in depth: no markup, control characters or spreadsheet formulas in stored text
export const safeText = (s, max = 300) =>
  String(s || '')
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/^[\s=+\-@]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9/]+/g, ' ').replace(/\s+/g, ' ').trim()

// Column header synonyms (normalised)
const COLS = {
  date: [/^(txn|tran|transaction|trans|posting|post|book|booking)? ?date$/, /^date$/, /^txn dt$/, /^tran dt$/, /^transaction date and time$/, /^date time$/],
  valueDate: [/^value (date|dt)$/],
  description: [/^(narration|description|particulars|details|remarks|transaction remarks|transaction details|transaction description|transaction particulars|narrative|txn description)$/, /narration|particular|description|remark/],
  debit: [/^(debit|debits|dr|withdrawal|withdrawals|withdrawal amt|withdrawal amount|withdrawal amount inr|withdrawal dr|debit amount|debit amt|debit inr|debit rs|paid out|money out|dr amount|amount dr|withdrawals inr)$/, /^withdrawal/, /^debit/],
  credit: [/^(credit|credits|cr|deposit|deposits|deposit amt|deposit amount|deposit amount inr|deposit cr|credit amount|credit amt|credit inr|credit rs|paid in|money in|cr amount|amount cr|deposits inr)$/, /^deposit/, /^credit/],
  amount: [/^(amount|txn amount|transaction amount|amount inr|amount rs|amt|amount in rs|transaction amount inr)$/],
  drcr: [/^(dr ?\/ ?cr|cr ?\/ ?dr|dr cr|cr dr|type|txn type|transaction type|debit ?\/ ?credit)$/],
  ref: [/^(chq ?\/ ?ref ?no|chq ref no|ref no ?\/ ?cheque no|ref no cheque no|cheque no|chq no|ref no|reference|reference no|ref|utr|utr no|transaction id|txn id|tran id|cheque number|instrument id|ref number)$/, /ref|chq|cheque|utr/],
  balance: [/balance/],
}

function matchCol(header) {
  const h = norm(header).replace(/ ?\( ?inr ?\)| ?\( ?rs ?\)| ?\(₹\)| ?inr$/g, '').trim()
  if (!h) return null
  for (const key of ['valueDate', 'date', 'drcr', 'debit', 'credit', 'amount', 'balance', 'ref', 'description']) {
    if (COLS[key].some((re) => re.test(h))) return key
  }
  return null
}

/** Find the header row and map columns */
export function findHeader(rows) {
  let best = null
  const limit = Math.min(rows.length, 80)
  for (let i = 0; i < limit; i++) {
    const map = {}
    rows[i].forEach((cell, idx) => {
      const key = matchCol(cell)
      if (key && map[key] === undefined) map[key] = idx
    })
    const hasMoney = map.debit !== undefined || map.credit !== undefined || map.amount !== undefined
    const score = (map.date !== undefined ? 3 : 0) + (hasMoney ? 3 : 0) + (map.description !== undefined ? 2 : 0) +
      (map.ref !== undefined ? 1 : 0) + (map.balance !== undefined ? 1 : 0) + (map.valueDate !== undefined ? 1 : 0)
    if ((map.date !== undefined || map.valueDate !== undefined) && hasMoney && score > (best?.score || 0)) best = { index: i, map, score }
  }
  if (!best) {
    throw new ImportError(
      "Couldn't find the transaction table. Make sure the statement has columns like Date, Narration/Description and Debit/Credit (or Amount)."
    )
  }
  if (best.map.date === undefined) best.map.date = best.map.valueDate
  return best
}

/* ---------------- dates ---------------- */
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 }

const fullYear = (y) => {
  const n = Number(y)
  return y.length <= 2 ? (n > 70 ? 1900 + n : 2000 + n) : n
}

// Indian statements are day-first. Returns a Date at 12:00 IST-ish (noon UTC+5:30 avoids day shifts) or null.
export function parseDate(value) {
  const s = String(value || '').trim()
  if (!s) return null
  const mk = (y, m, d) => {
    if (m < 0 || m > 11 || d < 1 || d > 31 || y < 1990 || y > 2100) return null
    const date = new Date(Date.UTC(y, m, d, 6, 30)) // 12:00 IST
    return date.getUTCDate() === d ? date : null
  }
  let m
  // 2026-11-30 / 2026/11/30 (optionally with time)
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/))) return mk(+m[1], +m[2] - 1, +m[3])
  // 30/11/2026, 30-11-26, 30.11.2026 (optionally with time)
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:\s.*)?$/))) {
    let d = +m[1], mo = +m[2]
    if (mo > 12 && d <= 12) [d, mo] = [mo, d] // clearly month-first
    return mk(fullYear(m[3]), mo - 1, d)
  }
  // 30-Nov-2026, 30 Nov 26, 30-NOV-2026 10:15
  if ((m = s.match(/^(\d{1,2})[-/ .]?([A-Za-z]{3,9})[-/ .,]*(\d{2,4})(?:\s.*)?$/))) {
    const mo = MONTHS[m[2].toLowerCase().slice(0, m[2].toLowerCase().startsWith('sept') ? 4 : 3)]
    return mo === undefined ? null : mk(fullYear(m[3]), mo, +m[1])
  }
  // Nov 30, 2026
  if ((m = s.match(/^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})$/))) {
    const mo = MONTHS[m[1].toLowerCase().slice(0, 3)]
    return mo === undefined ? null : mk(+m[3], mo, +m[2])
  }
  // Excel serial number left as a number
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = excelSerialToDate(Number(s))
    return d ? mk(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) : null
  }
  return null
}

/* ---------------- amounts ---------------- */
// "1,25,000.00", "₹ 2,450.50 Dr", "(500.00)", "-180", "1,000.00CR", "INR 899"
export function parseAmount(value) {
  let s = String(value ?? '').trim()
  if (!s || /^[-–—]+$/.test(s)) return null
  let sign = 1
  let marker = null
  const tail = s.match(/\b(cr|dr)\.?$/i) || s.match(/^(cr|dr)\b/i)
  if (tail) { marker = tail[1].toLowerCase(); s = s.replace(/\b(cr|dr)\.?$/i, '').replace(/^(cr|dr)\b/i, '') }
  if (/^\(.*\)$/.test(s)) { sign = -1; s = s.slice(1, -1) }
  s = s.replace(/₹|inr|rs\.?|\s/gi, '').replace(/,/g, '')
  if (s.endsWith('-')) { sign = -1; s = s.slice(0, -1) }
  if (s.startsWith('-')) { sign = -1; s = s.slice(1) }
  if (s.startsWith('+')) s = s.slice(1)
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const n = Math.round(Number(s) * 100) / 100
  return { value: n * sign, marker }
}

/* ---------------- bank detection ---------------- */
const BANKS = [
  ['HDFC Bank', /hdfc ?bank|withdrawal amt\.?|deposit amt\.?|chq\.\/ref\.no/i],
  ['State Bank of India', /state bank of india|\bsbi\b|ref no\.?\s*\/\s*cheque no/i],
  ['ICICI Bank', /icici|transaction remarks|withdrawal amount ?\(inr ?\)/i],
  ['Axis Bank', /axis ?bank|tran date.*particulars|\bpart(iculars)?\b.*\binit\.? ?br\b/i],
  ['Kotak Mahindra Bank', /kotak|withdrawal ?\(dr\)|deposit ?\(cr\)/i],
  ['Yes Bank', /yes ?bank/i],
  ['IDFC FIRST Bank', /idfc/i],
  ['Punjab National Bank', /punjab national|\bpnb\b/i],
  ['Bank of Baroda', /bank of baroda|\bbob\b/i],
  ['Canara Bank', /canara/i],
  ['Union Bank of India', /union bank/i],
  ['IndusInd Bank', /indusind/i],
]
export function detectBank(rows, headerIndex) {
  const text = rows.slice(0, Math.min(rows.length, headerIndex + 3)).map((r) => r.join(' ')).join(' ')
  return (BANKS.find(([, re]) => re.test(text)) || ['Unknown bank'])[0]
}

const SKIP_ROW = /^(opening balance|closing balance|balance b\/?f|balance c\/?f|brought forward|carried forward|total|totals|grand total|page total|statement summary|\*+|end of statement)/i

/**
 * Convert the table into transactions.
 * @returns {{bank:string, rows:Array, skipped:number, warnings:string[]}}
 */
export function extractTransactions(table) {
  const { index, map } = findHeader(table)
  const bank = detectBank(table, index)
  const out = []
  const warnings = []
  let skipped = 0
  let last = null

  const cell = (row, key) => (map[key] !== undefined ? String(row[map[key]] ?? '').trim() : '')

  for (let i = index + 1; i < table.length; i++) {
    const row = table[i]
    if (!row || !row.some((c) => String(c).trim())) continue

    // Repeated header on a new PDF page
    if (findHeaderLike(row)) continue

    const dateText = cell(row, 'date') || cell(row, 'valueDate')
    const date = parseDate(dateText)
    const desc = cell(row, 'description')

    if (!date) {
      // Narration that wrapped onto the next line belongs to the previous transaction
      const others = row.filter((_, idx) => idx !== map.description && String(row[idx]).trim())
      if (last && desc && others.length === 0 && !SKIP_ROW.test(desc)) {
        last.raw = `${last.raw} ${desc}`.trim()
      } else if (row.join(' ').trim() && !SKIP_ROW.test(row.join(' ').trim())) {
        skipped++
      }
      continue
    }
    if (SKIP_ROW.test(desc)) continue

    // Work out amount + direction
    let amount = null
    let type = null
    const debit = parseAmount(cell(row, 'debit'))
    const credit = parseAmount(cell(row, 'credit'))
    if (debit && Math.abs(debit.value) > 0) { amount = Math.abs(debit.value); type = 'expense' }
    else if (credit && Math.abs(credit.value) > 0) { amount = Math.abs(credit.value); type = 'income' }
    else if (map.amount !== undefined) {
      const a = parseAmount(cell(row, 'amount'))
      if (a && a.value !== 0) {
        amount = Math.abs(a.value)
        const drcr = norm(cell(row, 'drcr'))
        if (/^(cr|credit|c|deposit)/.test(drcr)) type = 'income'
        else if (/^(dr|debit|d|withdrawal)/.test(drcr)) type = 'expense'
        else if (a.marker) type = a.marker === 'cr' ? 'income' : 'expense'
        else if (a.value < 0) type = 'expense'
        else type = directionFromText(desc) || 'expense'
      }
    }
    if (!amount) { skipped++; continue }
    if (amount > 1e9) { skipped++; warnings.push(`Row ${i + 1}: amount too large, skipped`); continue }

    const refCell = cell(row, 'ref').replace(/^0+$/, '').replace(/^0+(?=\d{6,}$)/, '')
    last = {
      line: i + 1,
      date,
      amount,
      type,
      raw: desc,
      refCell: refCell && !/^(na|n\/a|-)$/i.test(refCell) ? refCell : '',
    }
    out.push(last)
  }

  if (!out.length) throw new ImportError('No transactions found in this statement.')

  // Final per-row enrichment (after wrapped narrations were merged)
  const rows = out.map((t, n) => {
    const raw = safeText(t.raw, 300)
    const paymentMethod = detectPaymentMethod(raw)
    const referenceId = (t.refCell || extractAnyRef(raw) || '').replace(/[^A-Za-z0-9/_.-]/g, '').slice(0, 64) || null
    return {
      rowId: n,
      line: t.line,
      date: t.date,
      amount: t.amount,
      type: t.type,
      rawDescription: raw,
      description: safeText(describe(raw, paymentMethod), 200) || 'Bank transaction',
      paymentMethod,
      referenceId,
    }
  })

  return { bank, rows, skipped, warnings }
}

function findHeaderLike(row) {
  let hits = 0
  for (const c of row) if (matchCol(c)) hits++
  return hits >= 3
}
