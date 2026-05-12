const sharp = require('sharp')
const path = require('path')
const fs = require('fs')

const SOURCE = path.join(__dirname, '..', 'public', 'logo.png')
const OUT_DIR = path.join(__dirname, '..', 'public')

async function main() {
  if (!fs.existsSync(SOURCE)) {
    console.error('Source logo not found at', SOURCE)
    process.exit(1)
  }

  const meta = await sharp(SOURCE).metadata()
  console.log(`Source: ${meta.width}x${meta.height}, ${meta.format}`)

  const sizes = [
    { name: 'icon-192.png', size: 192, padding: 0.1 },
    { name: 'icon-512.png', size: 512, padding: 0.1 },
    { name: 'apple-touch-icon.png', size: 180, padding: 0.1 },
    { name: 'favicon.png', size: 32, padding: 0.05 },
  ]

  for (const { name, size, padding } of sizes) {
    const innerSize = Math.round(size * (1 - padding * 2))
    const offset = Math.round((size - innerSize) / 2)

    const resized = await sharp(SOURCE)
      .resize(innerSize, innerSize, { fit: 'contain', background: { r: 18, g: 20, b: 18, alpha: 1 } })
      .png()
      .toBuffer()

    const output = await sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { r: 18, g: 20, b: 18, alpha: 1 },
      },
    })
      .composite([{ input: resized, left: offset, top: offset }])
      .png()
      .toFile(path.join(OUT_DIR, name))

    console.log(`  ✓ ${name} (${size}x${size})`)
  }

  // Copy favicon.png as favicon.ico (browsers accept PNG)
  fs.copyFileSync(
    path.join(OUT_DIR, 'favicon.png'),
    path.join(OUT_DIR, 'favicon.ico'),
  )
  console.log('  ✓ favicon.ico (copied from favicon.png)')

  console.log('\nAll icons generated!')
}

main().catch(console.error)
