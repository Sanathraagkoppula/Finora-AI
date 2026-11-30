// Automatic categorisation: user's own learned rules first, then built-in Indian merchant keywords.

export const CATEGORIES = [
  'Food', 'Shopping', 'Transport', 'Education', 'Entertainment',
  'Bills', 'Salary', 'Freelancing', 'Business', 'Other'
]

// [category, applies to ('expense' | 'income' | 'any'), keywords]
// Keywords are matched as whole words (or word prefixes for multi-word entries) on the narration.
const RULES = [
  ['Salary', 'income', ['salary', 'sal for', 'sal cr', 'payroll', 'wages', 'stipend', 'bonus', 'incentive']],
  ['Freelancing', 'income', ['upwork', 'fiverr', 'freelancer', 'toptal', 'payoneer', 'deel', 'remote com', 'consulting fee', 'consultancy', 'professional fee', 'invoice']],
  ['Business', 'income', ['razorpay', 'cashfree', 'payu', 'settlement', 'merchant settlement', 'ccavenue', 'instamojo', 'stripe', 'paypal', 'sales', 'gst refund', 'vendor payment', 'client payment']],
  ['Business', 'expense', ['gst', 'gstn', 'tds', 'advance tax', 'vendor', 'supplier', 'wholesale', 'inventory', 'office rent', 'google ads', 'facebook ads', 'meta ads', 'aws', 'amazon web services', 'godaddy', 'hostinger', 'zoho']],

  ['Food', 'expense', ['swiggy', 'zomato', 'eatsure', 'dominos', 'domino', 'pizza hut', 'mcdonald', 'mcdonalds', 'kfc', 'burger king', 'subway', 'starbucks', 'chaayos', 'chai point', 'third wave', 'blue tokai', 'cafe', 'coffee', 'restaurant', 'hotel', 'dhaba', 'bakery', 'sweets', 'haldiram', 'barbeque', 'biryani', 'kitchen', 'food', 'eats', 'blinkit', 'zepto', 'instamart', 'bigbasket', 'big basket', 'jiomart', 'grofers', 'dunzo', 'milkbasket', 'country delight', 'licious', 'freshtohome', 'grocery', 'kirana', 'supermarket', 'more retail', 'spencers', 'ratnadeep', 'nature basket']],
  ['Shopping', 'expense', ['amazon', 'amzn', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'tata cliq', 'tatacliq', 'snapdeal', 'shopsy', 'firstcry', 'lenskart', 'croma', 'reliance digital', 'vijay sales', 'dmart', 'd mart', 'avenue supermarts', 'reliance retail', 'trends', 'lifestyle', 'westside', 'pantaloons', 'max fashion', 'shoppers stop', 'decathlon', 'ikea', 'pepperfry', 'urban ladder', 'apple', 'samsung', 'mi store', 'boat', 'mall', 'store', 'mart', 'fashion', 'jewellers', 'tanishq']],
  ['Transport', 'expense', ['uber', 'ola', 'olacabs', 'rapido', 'blusmart', 'namma yatri', 'irctc', 'redbus', 'abhibus', 'metro', 'dmrc', 'bmrcl', 'mmrda', 'fastag', 'toll', 'nhai', 'parking', 'petrol', 'diesel', 'fuel', 'indian oil', 'iocl', 'hpcl', 'bpcl', 'bharat petroleum', 'hindustan petroleum', 'shell', 'nayara', 'indigo', 'interglobe', 'air india', 'vistara', 'spicejet', 'akasa', 'makemytrip', 'goibibo', 'ixigo', 'cleartrip', 'yatra', 'easemytrip', 'yulu', 'bounce', 'zoomcar', 'railway', 'travels', 'cab', 'taxi', 'auto']],
  ['Education', 'expense', ['school', 'college', 'university', 'institute', 'academy', 'tuition', 'coaching', 'fees', 'fee', 'exam', 'admission', 'byju', 'byjus', 'unacademy', 'vedantu', 'physicswallah', 'physics wallah', 'upgrad', 'simplilearn', 'great learning', 'coursera', 'udemy', 'edx', 'skillshare', 'linkedin learning', 'scaler', 'books', 'stationery', 'library']],
  ['Entertainment', 'expense', ['netflix', 'hotstar', 'disney', 'jiocinema', 'jio cinema', 'sonyliv', 'zee5', 'prime video', 'amazon prime', 'spotify', 'gaana', 'wynk', 'jiosaavn', 'youtube', 'apple music', 'audible', 'bookmyshow', 'pvr', 'inox', 'cinepolis', 'cinema', 'movie', 'steam', 'playstation', 'xbox', 'nintendo', 'dream11', 'mpl', 'gaming', 'concert', 'event', 'club', 'pub', 'bar', 'wonderla', 'imagica']],
  ['Bills', 'expense', ['electricity', 'bescom', 'tneb', 'tangedco', 'msedcl', 'mahadiscom', 'bses', 'tata power', 'adani electricity', 'cesc', 'tsspdcl', 'apspdcl', 'kseb', 'uppcl', 'wbsedcl', 'torrent power', 'water', 'jal', 'gas', 'indane', 'hp gas', 'bharat gas', 'mahanagar gas', 'igl', 'broadband', 'fiber', 'act fibernet', 'hathway', 'airtel', 'jio', 'vodafone', 'vi', 'bsnl', 'recharge', 'postpaid', 'prepaid', 'dth', 'tata play', 'tatasky', 'dish tv', 'sun direct', 'insurance', 'lic', 'premium', 'policy', 'emi', 'loan', 'credit card bill', 'cc payment', 'card payment', 'bbps', 'billpay', 'bill', 'rent', 'maintenance', 'society', 'municipal', 'property tax', 'nach', 'ach d', 'mutual fund', 'sip', 'groww', 'zerodha', 'upstox', 'pharmacy', 'apollo', 'medplus', 'pharmeasy', '1mg', 'netmeds', 'hospital', 'clinic']],
]

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const COMPILED = RULES.map(([category, applies, words]) => ({
  category,
  applies,
  words,
  re: new RegExp(`(?:^|[^a-z0-9])(${words.map(escape).join('|')})(?=$|[^a-z0-9])`, 'i'),
}))

/**
 * @param {string} text        raw narration + description
 * @param {'income'|'expense'} type
 * @param {Array<{pattern:string, category:string}>} userRules  learned from the user's own edits
 * @returns {{category:string, confidence:'high'|'medium'|'low', source:'user-rule'|'keyword'|'default', matched?:string}}
 */
export function categorize(text, type, userRules = []) {
  const hay = ` ${String(text || '').toLowerCase().replace(/[_/\\|\-:@.]+/g, ' ')} `

  // 1. The user's own corrections always win (longest matching pattern first)
  const learned = [...userRules]
    .filter((r) => r.pattern && r.pattern.length >= 3)
    .sort((a, b) => b.pattern.length - a.pattern.length)
    .find((r) => hay.includes(` ${r.pattern} `))
  if (learned) return { category: learned.category, confidence: 'high', source: 'user-rule', matched: learned.pattern }

  // 2. Built-in keyword rules for this direction. The most specific (longest) keyword wins,
  //    so "amazon prime" -> Entertainment beats "amazon" -> Shopping.
  let best = null
  for (const rule of COMPILED) {
    if (rule.applies !== 'any' && rule.applies !== type) continue
    const m = hay.match(rule.re)
    if (m && (!best || m[1].length > best.word.length)) best = { category: rule.category, word: m[1].toLowerCase() }
  }
  if (best) {
    // Very generic words give lower confidence
    const generic = ['store', 'mart', 'bill', 'fee', 'fees', 'food', 'auto', 'bar', 'club', 'event', 'gas', 'water', 'vi', 'sales', 'invoice', 'hotel', 'kitchen', 'mall', 'books'].includes(best.word)
    return { category: best.category, confidence: generic ? 'medium' : 'high', source: 'keyword', matched: best.word }
  }

  // 3. Sensible fallbacks
  if (type === 'income') {
    if (/refund|reversal|cashback|reward/.test(hay)) return { category: 'Other', confidence: 'medium', source: 'keyword', matched: 'refund' }
    if (/neft|imps|rtgs/.test(hay)) return { category: 'Other', confidence: 'low', source: 'default' }
  }
  return { category: 'Other', confidence: 'low', source: 'default' }
}
