import { ease, inscriptionRows, randomAt, unit } from './timeline.js'
import { oval } from './figures.js'

const red = '#a42d1b'
const ink = '#1c241f'
export const brush = '"STXingkai", "华文行楷", "STKaiti", "KaiTi", "Kaiti SC", "Noto Serif SC", serif'
const song = '"STKaiti", "KaiTi", "Noto Serif SC", "SimSun", serif'

function letter(c, text, x, y, size, color, face = brush) {
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = size + 'px ' + face
  c.fillText(text, x, y)
}

/** 朱文小印的边缘按固定种子缺刻，连续帧保持同一印面。 */
export function seal(c, x, y, side, title) {
  const letters = Array.from(title.replace(/\s/g, '')).slice(0, 4)
  c.save()
  c.translate(x, y)
  c.rotate(-.046)
  c.scale(side / 100, side / 100)
  c.fillStyle = red
  c.beginPath()
  c.roundRect(-50, -50, 100, 100, 8)
  c.fill()
  c.strokeStyle = '#ffe3af'
  c.lineWidth = 2
  c.strokeRect(-44, -44, 88, 88)
  const two = letters.length <= 2
  letters.forEach((text, i) => {
    const cx = two ? 0 : i < 2 ? 21 : -21
    const cy = letters.length === 1 ? 0 : i % 2 ? 22 : -19
    letter(c, text, cx, cy, letters.length === 1 ? 70 : 43, '#fff1c9', '"STLiti", "STKaiti", "KaiTi", serif')
  })
  c.globalAlpha *= .65
  for (let i = 0; i < 86; i++) {
    oval(c, 99 * randomAt(30 + i) - 49, 99 * randomAt(i * 2) - 49, randomAt(5 * i) * 1.7, .86, '#ffe0ad')
  }
  c.restore()
}

/** 每个字按自身的 KRC 拍长扫出不规则墨锋。长音停留时，湿墨边缘逐渐收干。 */
function paintCharacter(c, glyph, x, y, size, position, color, time, accent, reading) {
  const reveal = reading ? unit((time - glyph.from) / Math.max(.04, glyph.to - glyph.from)) : 1
  c.save()
  c.translate(x, y)
  c.rotate((randomAt(position + 56) - .5) * .088)
  const activeInk = accent ? red : color
  if (reveal < 1) {
    c.save()
    c.globalAlpha *= .23
    letter(c, glyph.text, 0, 0, size, color)
    c.restore()
  }
  if (reveal > 0) {
    if (reveal < 1) {
      const edge = (ease(reveal * 1.08) * 1.42 - .73) * size
      c.beginPath()
      c.moveTo(-size, -size)
      for (let j = 0; j <= 38; j++) {
        const u = j / 38 - .5
        c.lineTo(1.5 * u * size, edge - u * size * .31 + size * .053 * randomAt(j + position))
      }
      c.lineTo(size, -size)
      c.closePath()
      c.clip()
      c.shadowColor = activeInk
      c.shadowBlur = size * .026 * (1 - reveal)
    }
    letter(c, glyph.text, 0, 0, size, activeInk)
  }
  c.restore()
}

/** 少数字的题眼单独放大，竖排按从右至左的阅读方向。长句和外语改用横排自适应。 */
export function paintVerse(c, w, h, line, index, options) {
  const { time, moon, progress, scale, karaoke, reduced, annotation, overview, departure = 0 } = options
  const glyphs = line.glyphs
  if (!glyphs.length) return
  const count = glyphs.length
  const aspect = w / h
  const chinese = /^[\u3400-\u9fff\u3000-\u303f，。！？、\s]+$/u.test(line.text)
  const vertical = chinese && count <= 10 && (aspect < .83 || [2, 3, 6, 7].includes(index % 12))
  const quiet = index % 12 === 7
  const impact = index % 12 === 8
  const reading = karaoke && !reduced
  const entrance = reduced ? 1 : ease((time - line.time) / .36)
  const exit = reduced ? 1 : 1 - ease(departure)
  const color = moon > .48 ? '#fff0cb' : ink
  const family = chinese ? brush : '"Noto Serif SC", Georgia, serif'
  const natural = Math.min(w * .115, h * (impact ? .206 : .152)) * scale
  const cx = w * (aspect < .83 || count > 11 ? .5 : .38 + .24 * ease((progress - .14) / .6))
  const cy = h * (vertical ? .385 : .254)
  c.save()
  const drift = ease(departure)
  c.globalAlpha *= entrance * exit * (1 - ease(overview * 2))
  c.translate(cx + drift * w * .11, cy + (1 - entrance) * h * .03 + drift * h * .26)
  c.scale(1 - drift * .91, 1 - drift * .91)
  if (vertical) {
    const split = count >= 4 ? Math.ceil(count / 2) : count
    const size = Math.min(h * .46 / split, natural, w * .235)
    const offset = count > split ? size * .62 : 0
    for (let i = 0; i < count; i++) {
      const left = i >= split
      const x = left ? -offset : offset
      const y = ((i % split) - (split - 1) * .5 + (left ? .37 : -.37)) * size
      paintCharacter(c, glyphs[i], x, y, size * (i === count - 1 ? 1.13 : 1), i, color, time,
        quiet && left && moon < .4, reading)
    }
    if (annotation) letter(c, annotation, 0, size * (split * .5 + .64), Math.min(size * .28, w * 1.26 / annotation.length), color, song)
  } else {
    const maxWidth = Math.min(w * .68, h * 1.45)
    const special = chinese && count < 11
    const widths = glyphs.map((item, i) => {
      if (special) return i === count - 1 ? 1.32 : i === 0 ? 1.08 : .89 + randomAt(i + index) * .13
      c.font = '40px ' + family
      return Math.max(.2, c.measureText(item.text).width / 40 + .045)
    })
    const rows = []
    const limit = Math.max(9, maxWidth / Math.min(w * .049, h * .068))
    let start = 0
    while (start < count) {
      let end = start
      let span = 0
      let lastSpace = -1
      while (end < count && (special || span + widths[end] <= limit)) {
        if (/\s/.test(glyphs[end].text)) lastSpace = end
        span += widths[end++]
      }
      if (end < count && lastSpace > start) end = lastSpace + 1
      end = Math.max(start + 1, end)
      rows.push({ start, end, span: widths.slice(start, end).reduce((a, b) => a + b, 0) })
      start = end
    }
    const size = Math.min(natural, maxWidth / rows.reduce((max, row) => Math.max(max, row.span), 0), h * .34 / rows.length)
    let row = 0
    let x = 0
    glyphs.forEach((glyph, i) => {
      if (i === rows[row].end) row++
      if (i === rows[row].start) x = -rows[row].span * size / 2
      const width = widths[i] * size
      const y = special ? size * (.11 * Math.sin(i * 1.28 + index) - .048 * (i - count / 2))
        : size * 1.23 * (row - (rows.length - 1) / 2)
      if (chinese) {
        paintCharacter(c, glyph, x + width / 2, y, special ? width * 1.08 : size, i, color, time,
          special && moon < .4 && ((impact && i < 2) || (index % 12 === 11 && i === count - 1)), reading)
      } else {
        c.save()
        if (reading && glyph.from > time) c.globalAlpha *= .36
        letter(c, glyph.text, x + width / 2, y, size, color, family)
        c.restore()
      }
      x += width
    })
    if (annotation) letter(c, annotation, 0, size * (.91 + .615 * (rows.length - 1)), Math.min(h * .038, w * 1.23 / annotation.length), color, song)
  }
  c.restore()
}

/** 在整幅画上题诗。长歌分组均匀选句，预留画面中的山峰与落款空间。 */
export function colophon(c, w, h, score, title, amount = 1) {
  c.save()
  c.globalAlpha *= amount
  for (const { chars, x, y, size } of inscriptionRows(score)) {
    chars.forEach((glyph, k) => letter(c, glyph.text, x * w, (y + k * size) * h, size * h, ink))
  }
  const name = Array.from(title).slice(0, 8)
  const size = Math.min(h * .076, .325 * h / Math.max(1, name.length))
  name.forEach((char, i) => letter(c, char, w * .755, h * .076 + size * i, size, ink))
  c.restore()
}
