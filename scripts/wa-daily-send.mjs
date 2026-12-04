// Resmi WhatsApp Cloud API ile günlük otomatik gönderim (Meta onaylı şablon).
// Gerekli secret'lar: WA_TOKEN, WA_PHONE_NUMBER_ID, WA_TEMPLATE_NAME (opsiyonel WA_TEMPLATE_LANG, WA_DAILY_LIMIT)
// Şablon: 1 değişken {{1}} = işletme adı.
import fs from 'node:fs'

const { WA_TOKEN, WA_PHONE_NUMBER_ID, WA_TEMPLATE_NAME } = process.env
const LANG = process.env.WA_TEMPLATE_LANG || 'tr'
const LIMIT = Number(process.env.WA_DAILY_LIMIT || 10)
const DRY = process.env.DRY_RUN === '1'
if (!DRY && (!WA_TOKEN || !WA_PHONE_NUMBER_ID || !WA_TEMPLATE_NAME)) {
  console.error('WA_TOKEN, WA_PHONE_NUMBER_ID, WA_TEMPLATE_NAME secret eksik.')
  process.exit(1)
}

const leadsPath = 'public/antalya-live-leads.json'
const statePath = 'data/wa-sent.json'
const leads = JSON.parse(fs.readFileSync(leadsPath, 'utf8'))
const sent = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {}
const optOut = fs.existsSync('data/wa-optout.json') ? JSON.parse(fs.readFileSync('data/wa-optout.json', 'utf8')) : []

const norm = (p) => {
  let d = String(p || '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('0')) d = '90' + d.slice(1)
  if (d.length === 10) d = '90' + d
  return /^905\d{9}$/.test(d) ? d : null
}

const queue = leads
  .map((l) => ({ l, phone: norm(l.phone) }))
  .filter((x) => x.phone && !sent[x.phone] && !optOut.includes(x.phone))
  .sort((a, b) => (b.l.totalScore || 0) * Math.log10((b.l.reviewsCount || 0) + 10) - (a.l.totalScore || 0) * Math.log10((a.l.reviewsCount || 0) + 10))
  .slice(0, LIMIT)

console.log(`Bugün gönderilecek: ${queue.length}`)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const { l, phone } of queue) {
  if (DRY) { console.log('[DRY]', l.title, phone); continue }
  const res = await fetch(`https://graph.facebook.com/v21.0/${WA_PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WA_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: phone,
      type: 'template',
      template: {
        name: WA_TEMPLATE_NAME,
        language: { code: LANG },
        components: [{ type: 'body', parameters: [{ type: 'text', text: l.title }] }],
      },
    }),
  })
  const json = await res.json()
  if (res.ok) {
    sent[phone] = { title: l.title, at: new Date().toISOString(), id: json.messages?.[0]?.id }
    console.log('OK', l.title)
  } else {
    console.error('HATA', l.title, JSON.stringify(json.error || json))
  }
  await sleep(45000 + Math.random() * 30000)
}

fs.mkdirSync('data', { recursive: true })
fs.writeFileSync(statePath, JSON.stringify(sent, null, 2))
