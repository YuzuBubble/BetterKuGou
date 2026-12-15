import { ease, landscapeAt, lineAt, randomAt, unit } from './timeline.js'
import { brush, colophon, paintVerse, seal } from './inscriptions.js'
import { blossomBough, crane, flock, oval, skiff } from './figures.js'
import { light, openInk, ripple, veil, weather } from './weather.js'

const paper = '#ffebc4'

/** 绫裱、丝织底面、木轴和金属包边。仅在拉远至全卷时进入镜头。 */
function mount(c, w, h, width, height, x, y) {
  const ground = c.createRadialGradient(w * .48, h * .38, 0, w / 2, h / 2, w * .76)
  ground.addColorStop(0, '#24524e')
  ground.addColorStop(.55, '#103230')
  ground.addColorStop(1, '#061d21')
  c.fillStyle = ground
  c.fillRect(0, 0, w, h)
  c.strokeStyle = '#c2a77519'
  c.lineWidth = .8
  const size = 28
  c.beginPath()
  for (let j = 0; j < h / size * 2 + 2; j++) {
    for (let i = 0; i < w / size / 2 + 2; i++) {
      const dx = (2 * i - (j % 2)) * size
      for (let r = 1; r <= 3; r++) {
        const radius = r * size / 3
        c.moveTo(dx - radius, j * size / 2)
        c.arc(dx, j * size / 2, radius, Math.PI, Math.PI * 2)
      }
    }
  }
  c.stroke()
  c.save()
  const trim = height * .042
  c.translate(x, y)
  c.shadowBlur = 25
  c.shadowOffsetY = 16
  c.shadowColor = '#020400cc'
  c.fillStyle = '#b09a63'
  c.fillRect(-trim, -trim, width + 2 * trim, height + 2 * trim)
  c.shadowColor = 'transparent'
  c.strokeStyle = '#684220'
  c.lineWidth = trim * .19
  c.strokeRect(-trim * .27, -trim * .31, width + .54 * trim, height + .62 * trim)
  for (const start of [-2 * trim, width]) {
    const roll = c.createLinearGradient(start, 0, start + trim * 2, 0)
    for (const [u, tint] of [[0,'#493223'],[.13,'#ab8753'],[.3,'#fcecb4'],[.54,'#caac71'],[1,'#604528']]) {
      roll.addColorStop(u, tint)
    }
    c.fillStyle = '#432415'
    c.fillRect(start + .38 * trim, -2.2 * trim, 1.26 * trim, height + 4.4 * trim)
    c.fillStyle = roll
    c.fillRect(start, -trim, trim * 2, height + trim * 2)
    for (const y of [-1.88 * trim, height + 1.55 * trim]) c.fillRect(start + .23 * trim, y, trim * 1.54, trim * .33)
  }
  c.restore()
}

/** 远山、船和题跋共用同一套画卷坐标，导出的图没有播放器或离屏 DOM。 */
export function paintScroll(c, w, h, art, score, options) {
  const { time, duration, reduced, overview, title, seed, beat = 0, pointers = [], exporting = false } = options
  const index = lineAt(score, time)
  const line = score[index]
  const progress = duration > 0 ? unit(time / duration) : 0
  const seconds = reduced ? 9.5 : time
  const phase = reduced ? .44 : progress
  const lastTime = score.at(-1)?.glyphs.at(-1)?.to ?? 0
  const gap = duration - lastTime
  const tail = gap >= 1.4 && duration > 8 && !reduced && !options.browsing
    ? ease((time - lastTime) / Math.min(1.45, gap * .62)) : 0
  const whole = Math.max(tail, overview ? 1 : 0)
  const scene = landscapeAt(score, index, seconds, duration)
  if (reduced || whole === 1) Object.assign(scene, { moon: 0, fog: 0, rain: 0, flight: 0, bloom: 0, snow: 0 })
  const span = Math.max(w, 3 * h) * (1.038 + .038 * Math.sin(phase * 11))
  const fullWidth = exporting ? w : Math.min(w * .865, h * 2.25)
  const width = span + (fullWidth - span) * whole
  const height = width / 3
  const pan = .97 - .918 * (phase * .7 + .3 * ease(phase))
  const x = (w - width) * (pan + (.5 - pan) * whole)
  const y = (h - height) * (.56 - .06 * whole)
  const night = scene.moon
  const start = reduced || overview ? 1 : unit(seconds / 2.23)
  const burst = duration > 12 && !reduced && !overview && phase > .62 && phase < .75
  const vanish = burst ? ease((phase - .62) / .038) * (1 - ease((phase - .664) / .05)) : 0
  c.save()
  c.fillStyle = paper
  c.fillRect(0, 0, w, h)
  if (whole > 0 && !exporting) mount(c, w, h, width, height, x, y)
  c.save()
  c.beginPath()
  c.rect(x, y, width, height)
  c.clip()
  if (start < 1) openInk(c, w, h, start)
  if (art?.naturalWidth) c.drawImage(art, x, y, width, height)
  else {
    c.fillStyle = paper
    c.fillRect(x, y, width, height)
  }

  if (whole < 1) {
    c.save()
    c.globalAlpha = 1 - whole
    light(c, w, h, seconds, phase, night, seed)
    weather(c, w, h, seconds, scene, seed)
    if (!reduced) {
      for (const point of pointers) {
        ripple(c, w * point.x, h * point.y, h * point.age * .19, .72 * (1 - point.age), night > .4)
      }
    }
    blossomBough(c, w, h, seconds, scene.bloom)
    flock(c, w, h, seconds, phase, scene.flight)
    c.restore()
  }
  const travel = .33 + .18 * randomAt(seed + 67)
  const boatX = w * (.74 - travel * phase - .07 * Math.sin(phase * 4.35)) * (1 - whole) + (x + width * .47) * whole
  const boatY = y + height * (.885 + .007 * whole)
  const size = Math.min(w / 1000, h / 625) * (1 - whole) + height / 759 * whole
  skiff(c, boatX, boatY, size, overview ? 0 : tail > 0 ? lastTime : seconds, night > .4 && whole < .5)
  if (!reduced && !whole && beat > .05) {
    ripple(c, boatX - size * 78, boatY + 4, 19 + (1 - beat) * 52, beat * .56, night > .45)
  }
  if (whole > 0) {
    c.save()
    c.translate(x, y)
    c.globalAlpha = whole
    oval(c, width * .213, height * .21, height * .068, height * .068, '#be4022')
    for (let i = 0; i < 7; i++) {
      crane(c, width * .125 + i * height * .057, height * (.339 + .054 * Math.sin(i * .86)),
        height * (.00022 + .00011 * randomAt(seed + i)), i * 4, 0)
    }
    colophon(c, width, height, score, title, ease((whole - .57) / .43))
    const hit = overview ? 1 : ease((time - lastTime - Math.min(1.45, gap * .62)) / .26)
    if (hit > 0) {
      c.globalAlpha *= hit
      seal(c, width * .249, height * .437, height * (.084 + .14 * (1 - hit)), title)
    }
    c.restore()
  }
  c.restore()
  if (vanish > 0) {
    c.save()
    c.globalAlpha = vanish
    c.fillStyle = paper
    c.fillRect(0, 0, w, h)
    c.restore()
  }
  if (!overview && whole < 1 && !options.browsing) {
    const drawLine = line && time < line.end && !options.inBridge
    if (drawLine && line.glyphs.length) {
      if (!reduced && index > 0 && time - line.time < .47 && line.time - score[index - 1].time < 20) {
        paintVerse(c, w, h, score[index - 1], index - 1, { ...options, moon: night, progress: phase,
          overview: whole, departure: (time - line.time) / .47, annotation: '' })
      }
      const soft = night > .48 ? '#12233a' : '#fff1d6'
      veil(c, w * (.38 + .24 * phase), h * .234, w * .4, h * .27, soft, .43 * (1 - whole))
      paintVerse(c, w, h, line, index, { ...options, moon: night, progress: phase, overview: whole,
        annotation: [options.translate && line.translation, options.romanization?.get(line.time)].filter(Boolean).join('　') })
    } else if (seconds > 1 || reduced) {
      c.font = Math.min(w * .64 / Math.max(1, title.length), h * .115) + 'px ' + brush
      c.fillStyle = night > .48 ? paper : '#25302a'
      c.textAlign = 'center'
      c.fillText(title, w * .5, h * .277)
    }
  }
  c.restore()
}
