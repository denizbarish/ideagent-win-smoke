import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await chromium.connectOverCDP('http://127.0.0.1:9222')
const main = () => b.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes('/renderer/index.html') && !p.url().includes('#'))
let page
for (let i = 0; i < 30 && !(page = main()); i++) await sleep(1000)
await page.evaluate(() => window.ideagent.app.completeOnboarding())
await page.reload(); await sleep(5000)
const st = () => page.evaluate(() => window.ideagent.voice.status())
let s = await st()
console.log('ses once', JSON.stringify({ pack: s.pack, enabled: s.enabled, mic: s.mic, style: s.style }))
if (s.pack !== 'installed') await page.evaluate(() => window.ideagent.voice.pack('install'))
for (let i = 0; i < 600 && s.pack !== 'installed'; i++) {
  await sleep(2000); s = await st()
  if (i % 15 === 0) console.log('paket', s.pack, s.progress ? Math.round((100 * s.progress.received) / s.progress.total) + '%' : '', s.error ?? '')
  if (s.error) { console.log('PAKET HATASI', s.error); process.exit(1) }
}
console.log('ses sonra', JSON.stringify({ pack: s.pack, version: s.version, enabled: s.enabled, mic: s.mic, engine: s.engine }))
await page.reload(); await sleep(5000)
await page.evaluate(() => { window.__ev = []; window.ideagent.voice.onEvent((e) => window.__ev.push(e)) })
const box = page.locator('[aria-label="Mesaj"]').first()
const rounds = Number(process.env.ROUNDS || 1)
let ok = true
for (let r = 1; r <= rounds; r++) {
  await box.fill('')
  await box.click()
  await page.evaluate(() => (window.__ev = []))
  const t0 = Date.now()
  await page.keyboard.down('Control'); await page.keyboard.down('Alt'); await page.keyboard.down('Space')
  // Sanal ses kartı: wav varsayılan çıkışa (CABLE Input) çalınır, uygulama CABLE Output'tan yakalar
  if (process.env.PLAY_WAV) spawn('powershell', ['-NoProfile', '-Command', `(New-Object Media.SoundPlayer '${process.env.PLAY_WAV}').PlaySync()`], { stdio: 'ignore' })
  await sleep(1500)
  await page.screenshot({ path: `ekran-dinliyor-${r}.png` })
  await sleep(Number(process.env.HOLD_MS || 5000) - 1500)
  await page.keyboard.up('Space'); await page.keyboard.up('Alt'); await page.keyboard.up('Control')
  const t1 = Date.now()
  let ev = []
  for (let i = 0; i < 150; i++) { await sleep(2000); ev = await page.evaluate(() => window.__ev); if (ev.some((e) => e.type === 'final' || e.type === 'error')) break }
  await sleep(1500)
  const parts = ev.filter((e) => e.type === 'partial').length
  console.log(`dikte ${r}: birakistan sonra ${Math.round((Date.now() - t1) / 1000)} sn, ara sonuc ${parts}, olaylar`, JSON.stringify(ev.filter((e) => e.type !== 'partial')).slice(0, 400))
  const val = await box.inputValue().catch(async () => box.innerText())
  console.log(`dikte ${r} kutudaki metin:`, JSON.stringify(val))
  await page.screenshot({ path: `ekran-dikte-${r}.png` })
  if (!/test/i.test(val)) ok = false
}
process.exit(ok ? 0 : 1)
