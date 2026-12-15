#!/usr/bin/env node
/**
 * Convert the release-pack README.md to README.pdf using a system Chrome/Edge
 * (no Chromium download). Markdown is rendered with the small `marked` package.
 *
 * Usage: node scripts/pack-readme-pdf.js <pack-dir>
 */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const packDirArg = process.argv[2]
if (!packDirArg) {
  console.error('Usage: node scripts/pack-readme-pdf.js <pack-dir>')
  process.exit(1)
}

const packDir = path.resolve(packDirArg)
const readmePath = path.join(packDir, 'README.md')
const pdfPath = path.join(packDir, 'README.pdf')
const htmlPath = path.join(packDir, '.readme-pdf-temp.html')
const stylesheet = path.join(__dirname, 'readme-pdf.css')

if (!fs.existsSync(readmePath)) {
  console.error(`README.md not found: ${readmePath}`)
  process.exit(1)
}
if (!fs.existsSync(stylesheet)) {
  console.error(`stylesheet not found: ${stylesheet}`)
  process.exit(1)
}

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.EDGE_PATH,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    // Windows
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    // macOS
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    // Linux
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
    '/snap/bin/chromium',
  ].filter(Boolean)

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate
    }
  }

  for (const name of ['google-chrome-stable', 'google-chrome', 'chromium-browser', 'chromium', 'msedge', 'chrome']) {
    const which =
      process.platform === 'win32'
        ? spawnSync('where', [name], { encoding: 'utf8', shell: false, windowsHide: true })
        : spawnSync('sh', ['-c', `command -v ${name}`], { encoding: 'utf8', shell: false })
    const line = (which.stdout || '').split(/\r?\n/).map((s) => s.trim()).find(Boolean)
    if (which.status === 0 && line && fs.existsSync(line)) {
      return line
    }
  }
  return null
}

function run(command, args, opts = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    env: process.env,
    windowsHide: true,
    ...opts,
  })
  if (result.error) {
    throw result.error
  }
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim()
    throw new Error(`${command} ${args.join(' ')} failed (exit ${result.status})${detail ? `: ${detail}` : ''}`)
  }
  return result
}

function markdownToHTML(markdown) {
  // marked is tiny; avoid md-to-pdf / puppeteer Chromium download.
  // On Windows, .cmd shims require shell:true.
  const viaStdin = spawnSync('npx', ['--yes', 'marked@15.0.12'], {
    input: markdown,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    windowsHide: true,
    env: process.env,
  })
  if (viaStdin.error) {
    throw viaStdin.error
  }
  if (viaStdin.status !== 0) {
    const detail = (viaStdin.stderr || viaStdin.stdout || '').trim()
    throw new Error(`marked failed (exit ${viaStdin.status})${detail ? `: ${detail}` : ''}`)
  }
  return viaStdin.stdout
}

const browser = findBrowser()
if (!browser) {
  console.error('No Chrome/Edge/Chromium found for PDF export.')
  console.error('Install Google Chrome or Microsoft Edge, or set CHROME_PATH / EDGE_PATH.')
  process.exit(1)
}

const markdown = fs.readFileSync(readmePath, 'utf8')
const css = fs.readFileSync(stylesheet, 'utf8')
let bodyHTML
try {
  bodyHTML = markdownToHTML(markdown)
} catch (err) {
  console.error(err.message || err)
  process.exit(1)
}

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Orange TV 发布包说明</title>
<style>
${css}
</style>
</head>
<body>
${bodyHTML}
</body>
</html>
`

fs.writeFileSync(htmlPath, html, 'utf8')

const fileURL = pathToFileURL(htmlPath)
// --no-sandbox: required on GitHub Actions / locked-down Linux (no usable Chrome sandbox).
// --disable-dev-shm-usage: avoid /dev/shm size limits in containers.
const chromeArgs = [
  '--disable-gpu',
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',
  '--no-pdf-header-footer',
  `--print-to-pdf=${pdfPath}`,
  fileURL,
]
try {
  // Do not use shell:true — Windows paths with spaces (Program Files) would break.
  run(browser, ['--headless=new', ...chromeArgs], { shell: false })
} catch (err) {
  // Older Chromium may not support --headless=new
  try {
    run(browser, ['--headless', ...chromeArgs], { shell: false })
  } catch (err2) {
    cleanupTemp()
    console.error(err2.message || err2)
    process.exit(1)
  }
}

cleanupTemp()

if (!fs.existsSync(pdfPath) || fs.statSync(pdfPath).size === 0) {
  console.error(`PDF was not created: ${pdfPath}`)
  process.exit(1)
}

console.log(`  browser: ${browser}`)
console.log(`  README.pdf -> ${pdfPath}`)

function cleanupTemp() {
  try {
    fs.unlinkSync(htmlPath)
  } catch {
    // ignore
  }
}

function pathToFileURL(filePath) {
  let resolved = path.resolve(filePath).replace(/\\/g, '/')
  if (!resolved.startsWith('/')) {
    resolved = `/${resolved}`
  }
  // Encode spaces and non-ASCII for file URLs
  return encodeURI(`file://${resolved}`)
}
