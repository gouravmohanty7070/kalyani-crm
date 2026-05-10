import { execSync } from 'child_process'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs'
import { join } from 'path'

const ICONS_DIR = join(process.cwd(), 'public', 'icons')
const SVG_PATH = join(ICONS_DIR, 'icon.svg')

const sizes = [192, 512] as const

function generateSvg(size: number): string {
  const rx = Math.round(size * 96 / 512)
  const fontSize = Math.round(size * 220 / 512)
  const textY = Math.round(size * 300 / 512)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rx}" fill="#1E3A5F"/>
  <text x="${size / 2}" y="${textY}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="${fontSize}" fill="white">KC</text>
</svg>`
}

mkdirSync(ICONS_DIR, { recursive: true })

let hasSharp = false
try {
  require.resolve('sharp')
  hasSharp = true
} catch {
  // sharp not available
}

if (hasSharp) {
  // Use sharp for high-quality PNG conversion
  const sharp = require('sharp')
  for (const size of sizes) {
    const svg = generateSvg(size)
    const outPath = join(ICONS_DIR, `icon-${size}.png`)
    sharp(Buffer.from(svg))
      .resize(size, size)
      .png()
      .toFile(outPath)
      .then(() => console.log(`✓ Generated ${outPath}`))
      .catch((err: Error) => console.error(`✗ Failed ${size}: ${err.message}`))
  }
} else {
  // Fallback: save sized SVGs and attempt rsvg-convert or resvg
  let converter: string | null = null
  try {
    execSync('which rsvg-convert', { stdio: 'ignore' })
    converter = 'rsvg-convert'
  } catch {
    try {
      execSync('which convert', { stdio: 'ignore' })
      converter = 'convert'
    } catch {
      // No converter available
    }
  }

  for (const size of sizes) {
    const svg = generateSvg(size)
    const svgTmpPath = join(ICONS_DIR, `icon-${size}.svg`)
    const outPath = join(ICONS_DIR, `icon-${size}.png`)

    writeFileSync(svgTmpPath, svg)

    if (converter === 'rsvg-convert') {
      try {
        execSync(`rsvg-convert -w ${size} -h ${size} "${svgTmpPath}" -o "${outPath}"`)
        console.log(`✓ Generated ${outPath} (via rsvg-convert)`)
      } catch (err) {
        console.error(`✗ rsvg-convert failed for ${size}. SVG saved at ${svgTmpPath}`)
      }
    } else if (converter === 'convert') {
      try {
        execSync(`convert -background none -resize ${size}x${size} "${svgTmpPath}" "${outPath}"`)
        console.log(`✓ Generated ${outPath} (via ImageMagick)`)
      } catch (err) {
        console.error(`✗ ImageMagick convert failed for ${size}. SVG saved at ${svgTmpPath}`)
      }
    } else {
      console.log(`⚠ No PNG converter found. SVG saved at ${svgTmpPath}`)
      console.log(`  Install sharp (npm i -D sharp) or rsvg-convert, then re-run.`)
    }
  }
}
