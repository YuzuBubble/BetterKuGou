import { ease, randomAt, unit } from './timeline.js'
import { oval } from './figures.js'

const { PI, sin, cos } = Math

export function veil(c, x, y, w, h, color, opacity = 1) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  gradient.addColorStop(0, color)
  gradient.addColorStop(.41, color + 'b5')
  gradient.addColorStop(1, color + '00')
  c.globalAlpha *= opacity
  c.fillStyle = gradient
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

/** 用多尺度的极坐标边缘裁出墨晕，边界分叉保持在纸面坐标中。 */
function stain(c, x, y, radius, seed) {
  for (let i = 0; i <= 220; i++) {
    const a = i * PI / 110
    const r = radius * (1 + .09 * sin(5 * a + seed) + .064 * cos(9 * a + seed)
      + .047 * sin(17 * a) + .08 * randomAt(seed + i))
    if (!i) c.moveTo(x + r, y)
    else c.lineTo(x + cos(a) * r, y + sin(a) * r)
  }
  c.closePath()
}

export function openInk(c, w, h, stage) {
  const size = Math.max(w, h)
  const x = w * .55
  const y = h * .59
  if (stage < .115) {
    const f = unit(stage / .115)
    oval(c, x, (f * f * .65 - .05) * h, .013 * h, .03 * h, '#142822')
  }
  const radius = Math.max(0, stage - .115) ** 1.55 * size * 1.4
  for (let i = 0; i < 4; i++) {
    c.beginPath()
    stain(c, x, y, radius * (1.26 - .08 * i), 78 + i * 813)
    c.fillStyle = ['#3b433b19', '#3450463a', '#132e2978', '#111e20aa'][i]
    c.fill()
  }
  c.beginPath()
  stain(c, x, y, radius, 78)
  for (let i = 0; i < 75; i++) {
    const angle = i * 2.41
    const distance = (.055 + randomAt(i + 41) * .34) * size
    const r = Math.min(radius * .3, (.001 + .016 * randomAt(i + 11) ** 4) * size + Math.max(0, radius - distance * .76) * .58)
    const reach = distance * ease((stage - .115) * 5)
    const dx = x + cos(angle) * reach
    const dy = y + sin(angle) * reach
    c.moveTo(dx + r, dy)
    c.arc(dx, dy, r, 0, 2 * PI)
  }
  c.clip()
}

/** 太阳、月亮和水面倒光共享同一条垂线。 */
export function light(c, w, h, t, p, moon, seed) {
  const x = w * (.815 - .646 * ease((p - .355) / .125))
  const y = h * (.215 - .028 * sin(t * .7 + seed))
  const r = Math.min(w * .084, h * .081) * (1 + moon * .21)
  c.save()
  if (moon > 0) {
    const wash = c.createLinearGradient(0, 0, 0, h)
    wash.addColorStop(0, '#132741')
    wash.addColorStop(.5, '#37709c')
    wash.addColorStop(1, '#24465e')
    c.globalCompositeOperation = 'multiply'
    c.globalAlpha *= moon
    c.fillStyle = wash
    c.fillRect(0, 0, w, h)
    c.globalCompositeOperation = 'source-over'
    veil(c, x, y, 3.1 * r, 3.1 * r, '#ffedac', .62)
    for (let j = 0; j < 112; j++) {
      oval(c, randomAt(354 + j) * w, randomAt(j * 5) * h * .4, 1.3, 1.1, '#fff8beae')
    }
    c.restore()
    c.save()
  }
  const behindClouds = ease((p - .314) / .05) * (1 - ease((p - .476) / .046))
  c.globalAlpha *= (1 - behindClouds) * (1 - ease((p - .85) / .074))
  const disk = c.createLinearGradient(x, y - r, x, y + r)
  disk.addColorStop(0, '#bd391f')
  disk.addColorStop(1, '#d76236ce')
  oval(c, x, y, r, r, disk)
  c.save()
  c.globalAlpha *= moon
  oval(c, x, y, r, r, '#ffefbc')
  c.restore()
  for (let i = 0; i < 45; i++) {
    const a = sin(i * 568 + t * 1.9)
    oval(c, x + r * a * .61, h * (.835 + .158 * randomAt(i)), r * (.05 + .24 * randomAt(i + 90)),
      .8, moon > .4 ? '#ffda85b3' : '#bc4b263c')
  }
  c.restore()
}

export function ripple(c, x, y, r, intensity, night) {
  c.save()
  c.globalAlpha *= intensity
  c.strokeStyle = night ? '#fff3bc' : '#463b2a'
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    c.ellipse(x, y, r * (1 - i * .18), r * (.16 - i * .032), 0, .3 * i, 6.1)
    c.lineWidth = i === 0 ? 1.15 : .5
    c.stroke()
  }
  c.restore()
}

export function weather(c, w, h, t, scene, seed) {
  const { rain, moon, bloom, snow, fog } = scene
  for (let i = 0; i < 8; i++) {
    const x = ((i * .374 + t * .012) % 1.52 - .26) * w
    const y = h * (.33 + .42 * randomAt(i + seed))
    veil(c, x, y, w * .42, h * (.06 + fog * .18), moon > .5 ? '#83add3' : '#fff6dc', .24 + .59 * fog)
  }
  if (rain > 0) {
    c.save()
    c.globalAlpha *= rain * .61
    c.lineWidth = .95
    c.strokeStyle = moon > .45 ? '#effaff92' : '#334c5f77'
    c.beginPath()
    for (let i = 0; i < 350; i++) {
      const f = randomAt(i + 15)
      const y = (randomAt(i) + t * (1 + f * .68)) % 1 * h
      const x = (randomAt(i + seed) * 1.3 - y / h * .26) * w
      const length = 10 + f * 38
      c.moveTo(x, y)
      c.lineTo(x - length * .31, y + length)
    }
    c.stroke()
    for (let i = 0; i < 48; i++) {
      const u = (t * 1.93 + randomAt(i + 162)) % 1
      ripple(c, randomAt(i + 502) * w, (.845 + randomAt(i + 842) * .148) * h, 31 * u, 1 - u, moon > .5)
    }
    c.restore()
  }
  c.save()
  const intensity = Math.max(snow, bloom)
  c.globalAlpha *= Math.min(1, intensity * 1.65)
  if (intensity > .01) {
    for (let i = 0; i < 105; i++) {
      const f = randomAt(i + 26)
      const y = (randomAt(i) + t * (.085 + .16 * f)) % 1
      const swing = t * 1.75 + f * 85
      const x = (randomAt(i + 92) * 1.53 - .42 * y + sin(swing) * .068) * w
      const r = (1.6 + f ** 3 * 8) * h / 720
      const color = snow > bloom ? '#fffdf4' : ['#bc3927', '#e06b57', '#ec9278', '#ffe3b8'][i % 4]
      oval(c, x, y * h, r, r * (.16 + .5 * Math.abs(cos(swing * 1.7))), color, swing)
    }
  }
  c.restore()
}
