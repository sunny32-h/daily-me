// Vẽ icon app từ Bông SVG: node scripts/make-icon.mjs (rồi chạy npm run icons)
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '')
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', configFile: false })
const { BongSvg } = await server.ssrLoadModule('/src/components/Bong.tsx')
let svg = renderToStaticMarkup(React.createElement(BongSvg, { pose: 'hello' }))
svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ class="[^"]*"/, '').replace(/ role="img"| aria-label="[^"]*"/g, '')
// icon: thêm nền hồng tròn
svg = svg.replace(/viewBox="0 0 200 200"([^>]*)>/, 'viewBox="-10 -14 220 220" width="512" height="512"$1><rect x="-10" y="-14" width="220" height="220" rx="48" fill="#FFE4EE"/>')
writeFileSync(root + '/public/bong-icon.svg', svg)
await server.close()
console.log(svg.length)
