// 把 `vite build --mode artifact` 的 index.html 轉成 artifact 頁面格式:
// artifact 發布時會自動包上 <!doctype><html><head><body> 外殼,所以只留 title、style 與資源標籤。
import { readFileSync, writeFileSync } from 'node:fs'

const dir = process.argv[2] ?? 'dist-artifact'
const html = readFileSync(`${dir}/index.html`, 'utf8')
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1]
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1]

const keep = [...head.matchAll(/<(script|link)\b[^>]*>(<\/script>)?/g)]
  .map((m) => m[0])
  .filter((t) => !/rel="(icon|manifest)"/.test(t))

const page = `<title>TripPlanner</title>
<meta name="theme-color" content="#0d9488">
<style>html,body{background:var(--background,#fff)}</style>
${keep.join('\n')}
${body.trim()}
`
writeFileSync(`${dir}/page.html`, page)
console.log(`wrote ${dir}/page.html`)
