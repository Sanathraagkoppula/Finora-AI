// Understands Indian bank "narration" text: payment method, UPI reference (UTR),
// counterparty/merchant name and a clean human-readable description.
// Shared by statement import (Feature 1) and UPI detection (Feature 2).

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()

const titleCase = (s) =>
  clean(s).toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase())

// Common Indian bank/PSP handles and noise tokens that are not merchant names
const NOISE = new Set([
  'upi', 'cr', 'dr', 'p2a', 'p2m', 'p2p', 'pay', 'payment', 'paid', 'to', 'from', 'via', 'ref', 'no', 'txn',
  'sent', 'received', 'collect', 'request', 'transfer', 'mob', 'imps', 'neft', 'rtgs', 'ib', 'mb', 'na', 'null',
  'payment from phone', 'paytm', 'phonepe', 'gpay', 'google pay', 'bhim', 'upi intent', 'other', 'others'
])

const BANK_CODES = /\b(SBIN|HDFC|ICIC|UTIB|KKBK|PUNB|BARB|CNRB|UBIN|IDIB|YESB|INDB|IDFB|FDRL|AUBL|PYTM|AIRP|JIOP|ESFB|CIUB|KVBL|SIBL|IBKL|BKID|MAHB|CBIN|IOBA|UCBA)[A-Z0-9]{0,7}\b/gi

/** Payment method that matches the Transaction model enum */
export function detectPaymentMethod(text) {
  const t = String(text || '').toUpperCase()
  if (/\bUPI\b|UPI[/\-:]|@(OK|YBL|PAYTM|APL|IBL|AXL|UPI|SBI|HDFC|ICICI|AXIS|KOTAK|FBL|JUPITERAXIS|SLICEAXIS|WAAXIS|WAHDFCBANK)\b|\bVPA\b/.test(t)) return 'UPI'
  if (/\b(ATM|ATW|NWD|CASH\s*(WDL|WITHDRAWAL|DEP|DEPOSIT)|CSH|CDM|BY CASH|TO CASH)\b/.test(t)) return 'Cash'
  if (/\bCREDIT\s*CARD\b|\bCC\s*(PAYMENT|BILL)\b|\bCCBILL\b/.test(t)) return 'Credit Card'
  if (/\b(POS|VPS|IPS|PCD|PCI|ECOM|DEBIT\s*CARD|DC\s*INTL|VISA|MASTERCARD|RUPAY|MAESTRO|CARD\s*\d{2,})\b/.test(t)) return 'Debit Card'
  if (/\b(NEFT|RTGS|IMPS|NACH|ECS|ACH|MMT|FT|TRF|TRANSFER|INB\s*TRF|BY\s*TRANSFER|TO\s*TRANSFER|INWARD|INW|REMIT|REMITTANCE|SWIFT)\b/.test(t)) return 'Bank Transfer'
  if (/\b(NETBANKING|NET\s*BANKING|INB|BILLPAY|BIL\/|BBPS|ONLINE\s*PAYMENT|IB\s*BILLPAY)\b/.test(t)) return 'Net Banking'
  if (/\bCHQ|CHEQUE|CLG|CLEARING\b/.test(t)) return 'Bank Transfer'
  return 'Other'
}

/** 12-digit UPI reference (UTR / RRN) found in a narration */
export function extractUpiRef(text) {
  const m = String(text || '').match(/(?:^|[^\d])(\d{12})(?!\d)/)
  return m ? m[1] : null
}

/** Generic reference: IMPS/NEFT/RTGS UTRs like HDFCN52024120112345678 or 12-16 digit numbers */
export function extractAnyRef(text) {
  const s = String(text || '')
  const upi = detectPaymentMethod(s) === 'UPI' ? extractUpiRef(s) : null
  if (upi) return upi
  const utr = s.match(/\b([A-Z]{4}[A-Z0-9]?\d{10,18})\b/)
  if (utr) return utr[1]
  return null
}

/** Did money come in or go out, when the narration itself says so */
export function directionFromText(text) {
  const t = String(text || '').toUpperCase()
  if (/UPI\/CR\/|\bCREDITED\b|\bRECEIVED\b|\bREFUND\b|\bREVERSAL\b|\bCASHBACK\b|\bDEP(OSIT)?\b|\bBY\s/.test(t)) return 'income'
  if (/UPI\/DR\/|\bDEBITED\b|\bPAID\b|\bSENT\b|\bWDL\b|\bPURCHASE\b|\bTO\s/.test(t)) return 'expense'
  return null
}

/**
 * Pull the counterparty out of common UPI narration layouts, e.g.
 *  SBI/ICICI : UPI/DR/412345678901/SWIGGY/YESB/swiggy@ybl/Payment
 *  ICICI     : UPI/412345678901/Payment/zomato@hdfcbank/HDFC BANK
 *  HDFC      : UPI-SWIGGY LIMITED-SWIGGY.STORES@ICICI-ICIC0DC0099-412345678901-PAYMENT
 *  Axis      : UPI/P2M/412345678901/AMAZON PAY/Amazon Pay
 *  Kotak     : UPI/RAHUL KUMAR/412345678901/Dinner
 */
// Bank-specific prefixes/codes that are never the merchant
const PREFIXES = new RegExp(
  '^(?:' + [
    'upi', 'pos', 'ecom', 'vps', 'ips', 'pcd', 'pci', 'atw', 'nwd', 'atm wdl', 'atm', 'bil', 'bpay', 'onl', 'inb', 'ib',
    'ach[ -]?d', 'ach[ -]?dr', 'ach[ -]?cr', 'ach', 'nach', 'ecs', 'neft[ -]?cr', 'neft[ -]?dr', 'neft', 'rtgs[ -]?cr', 'rtgs[ -]?dr', 'rtgs',
    'imps[ -]?p2a', 'imps', 'mmt', 'inw remit', 'inward remittance', 'inw', 'by transfer', 'to transfer', 'by clg', 'to clg',
    'cr', 'dr', 'p2a', 'p2m', 'p2p', 'mob', 'mb', 'billpay', 'bbps', 'ft', 'trf', 'transfer', 'payment', 'paid to', 'received from',
  ].join('|') + ')$', 'i'
)
const isJunk = (p) => {
  const low = p.toLowerCase()
  return NOISE.has(low) || PREFIXES.test(low) ||
    /^\d[\d.,]*$/.test(p) || // refs / amounts
    /^[A-Z]{4}0[A-Z0-9]{6}$/i.test(p) || // IFSC
    /\d{4,}x{3,}\d{2,}/i.test(p) || /x{4,}\d{3,}/i.test(p) || // masked card / account
    /^[A-Z]{4}[A-Z0-9]?\d{8,}$/i.test(p) || // UTR like CITIN52026110100001
    /^[A-Z]?\d{6,}$/i.test(p) || // mandate / biller ids like P400123456789
    /^(usd|inr|eur|gbp)\s?[\d.,]+$/i.test(p) || /^inv\b/i.test(p) ||
    (p.replace(/\D/g, '').length / p.replace(/\s/g, '').length > 0.3) || // mostly digits = a (possibly wrapped) reference
    /^(bank|hdfc bank|icici bank|sbi|axis bank|kotak|yes bank|state bank of india|netbank,? ?\w*)$/i.test(p) ||
    p.length < 3
}

export function extractCounterparty(text) {
  let raw = clean(text)
  if (!raw) return null
  // drop masked card numbers and trailing currency/amount/invoice noise
  raw = raw.replace(/\b\d{4,6}x{4,}\d{3,4}\b/gi, ' ').replace(/\b(usd|eur|gbp)\s?[\d.,]+.*$/i, ' ').replace(/\binv(oice)?\s*[\w-]*$/i, ' ')

  // Split on the separators banks use, then also strip leading prefixes inside a part ("POS AMAZON PAY" -> "AMAZON PAY")
  const parts = raw.split(/[/\-|:*]+/).map(clean).filter(Boolean).flatMap((p) => {
    let words = p.split(' ')
    for (;;) {
      if (words.length >= 2 && PREFIXES.test(words.slice(0, 2).join(' '))) words = words.slice(2)
      else if (words.length >= 1 && PREFIXES.test(words[0])) words = words.slice(1)
      else break
    }
    return [words.join(' ')]
  })
  const candidates = parts.filter((p) => !isJunk(p))
  BANK_CODES.lastIndex = 0
  if (!candidates.length) return null

  // A human/merchant name (letters, no @) beats a VPA
  const name = candidates.find((c) => !c.includes('@') && /[a-z]{3,}/i.test(c) && !/^(salary|sal|rent|payment|refund|emi|recharge|ride|ticket|dinner|nov|dec)\b/i.test(c))
  if (name) {
    const trimmed = name.replace(/\b(pvt|private|ltd|limited|llp|inc|global|india|technologies|systems|infocomm|services|solutions|salary|sal|priva\w*)\b\.?/gi, ' ').replace(/\s+/g, ' ').trim()
    return titleCase(trimmed || name).slice(0, 60)
  }
  const vpa = candidates.find((c) => c.includes('@'))
  if (vpa) return titleCase(vpa.split('@')[0].replace(/[._\d]+/g, ' ').trim() || vpa)
  return titleCase(candidates[0]).slice(0, 60)
}

/** Stable lowercase key for a merchant, used for learned category rules */
export function merchantKey(text) {
  const cp = extractCounterparty(text) || clean(text)
  return cp.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ').slice(0, 60)
}

/** Short readable description for the transaction list */
export function describe(text, paymentMethod) {
  const raw = clean(text)
  const cp = extractCounterparty(raw)
  const prefix = {
    UPI: 'UPI',
    'Bank Transfer': /\bNEFT\b/i.test(raw) ? 'NEFT' : /\bRTGS\b/i.test(raw) ? 'RTGS' : /\bIMPS\b/i.test(raw) ? 'IMPS' : 'Transfer',
    Cash: 'ATM',
    'Debit Card': 'Card',
    'Credit Card': 'Credit card',
    'Net Banking': 'Net banking',
  }[paymentMethod]

  if (/salary|\bsal\b|payroll/i.test(raw)) return `Salary${cp && !/salary/i.test(cp) ? ' · ' + cp : ''}`.slice(0, 200)
  if (paymentMethod === 'Cash') return /dep/i.test(raw) ? 'Cash deposit' : 'ATM cash withdrawal'
  if (/remit|inward|swift/i.test(raw)) return `International transfer${cp ? ' · ' + cp : ''}`.slice(0, 200)
  if (cp && prefix) return `${prefix} · ${cp}`.slice(0, 200)
  if (cp) return cp.slice(0, 200)
  return titleCase(raw).slice(0, 200) || 'Bank transaction'
}
