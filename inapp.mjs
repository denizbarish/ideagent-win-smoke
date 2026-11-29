import { chromium } from 'playwright-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await chromium.connectOverCDP('http://127.0.0.1:9222')
let page
for (let i = 0; i < 30 && !page; i++) { page = b.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes('/renderer/index.html') && !p.url().includes('#')); if (!page) await sleep(1000) }
console.log('sayfalar', b.contexts().flatMap((c) => c.pages()).map((p) => p.url().split('/').pop()).join(' '))
console.log('sayfa', page.url())
const app = async () => (await page.evaluate(() => window.ideagent.updates.get())).components.find((c) => c.component === 'app')
let s
for (let i = 0; i < 90; i++) { s = await app(); if (s.available || s.status !== 'idle') break; await sleep(2000) }
console.log('ilk durum', JSON.stringify({ current: s.current, mode: s.mode, available: s.available?.version, status: s.status, url: s.url }))
await page.screenshot({ path: 'ekran-once.png' })
if (!s.available) { console.log('GUNCELLEME GORUNMEDI'); process.exit(1) }
if (s.status === 'prompt' || s.status === 'idle') { console.log('install cagrildi'); await page.evaluate(() => window.ideagent.updates.install('app')) }
for (let i = 0; i < 300; i++) {
  try { s = await app() } catch (e) { console.log('baglanti koptu (uygulama kapandi, kurulum basladi):', String(e).slice(0, 80)); process.exit(0) }
  if (i % 5 === 0) console.log('durum', s.status, s.progress, s.error ?? '')
  if (s.status === 'error') { console.log('HATA', s.error); process.exit(1) }
  if (s.status === 'ready' || s.restart) { console.log('hazir, yeniden baslat'); await page.screenshot({ path: 'ekran-hazir.png' }); page.evaluate(() => window.ideagent.updates.restart()).catch(() => {}); await sleep(3000); process.exit(0) }
  await sleep(2000)
}
console.log('ZAMAN ASIMI'); process.exit(1)
