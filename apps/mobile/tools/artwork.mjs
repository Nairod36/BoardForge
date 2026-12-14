// Render the project's existing vector mark at the native store resolutions.
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { fileURLToPath } from 'node:url'
const dir = fileURLToPath(new URL('../build/art/', import.meta.url))
mkdirSync(dir, { recursive: true })
const mark = readFileSync(new URL('../../web/src/Logo.tsx', import.meta.url), 'utf8').match(
  /<svg[\s\S]+?<\/svg>/,
)[0]
const font = readFileSync(
  new URL(
    '../../web/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
    import.meta.url,
  ),
).toString('base64')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const page = await browser.newPage()
  for (const [file, width, height] of [
    ['icon', 1024, 1024],
    ['play-icon', 512, 512],
    ['feature', 1024, 500],
    ['launcher', 192, 192],
    ['foreground', 432, 432],
  ]) {
    const banner = width !== height,
      clear = file === 'foreground'
    await page.setViewportSize({ width, height })
    await page.setContent(`<!doctype html><style>
 @font-face{font-family:Inter;src:url(data:font/woff2;base64,${font})}*{box-sizing:border-box}
 body{margin:0;height:100vh;overflow:hidden;background:${clear ? 'transparent' : 'radial-gradient(ellipse at 32% 7%,#443078 0%,#241b45 48%,#100f21 100%)'};display:flex;justify-content:center;align-items:center;gap:4vw}
 svg{position:relative;width:auto;height:${banner ? 43 : clear ? 54 : 70}vh;filter:drop-shadow(0 3vh 4vh #09051777)}
 b{color:white;font:810 9.7vw Inter;letter-spacing:-.06em}
 i{position:absolute;width:28vw;aspect-ratio:1;border-radius:18%;border:2px solid #ae9cff38;transform:rotate(38deg)}
 i:nth-child(odd){border-color:#aa83ff65}
 </style>${banner ? Array.from({ length: 18 }, (_, i) => '<i style="left:' + ((i % 9) * 20 - 40) + '%;top:' + (i < 9 ? -49 : 88) + '%"></i>').join('') : ''}${mark.replace('width="32" height="34"', '')}${banner ? '<b>BoardForge</b>' : ''}`)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: dir + file + '.png', omitBackground: clear })
  }
} finally {
  await browser.close()
}
