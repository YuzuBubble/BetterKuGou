import { ease, randomAt } from './timeline.js'

const { sin, cos, PI } = Math
const ink = '#1d2826'
const cinnabar = '#b5361e'

function path(c, d, fill, stroke, width = 1) {
  const shape = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(shape)
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke(shape)
  }
}

export function oval(c, x, y, rx, ry, color, angle = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, angle, 0, PI * 2)
  c.fill()
}

/** 丹顶鹤的内翼先起，腕与羽端依次滞后。远翼缩短，白羽与黑色次级飞羽单独投影。 */
function wing(c, phase, far) {
  const extension = far ? 0.77 : 1
  const direction = far ? 1 : -1
  const wristY = -47 * (sin(phase) + 0.36) * extension
  const wristX = direction * (18 + 12 * cos(phase))
  const tipX = wristX + 28 + direction * 21
  const tipY = wristY - 54 * sin(phase - 0.73) * extension
  const white = far ? '#d4ceb8' : '#fffbee'
  const black = far ? '#283439' : '#111c23'
  const root = far ? 4 : 2
  path(c, `M-14 ${root} Q-20 ${wristY / 2} ${wristX} ${wristY}
    Q${tipX - 5} ${tipY} ${tipX + 21} ${tipY + 11}
    Q${wristX + 40} ${wristY + 12} 24 6Z`, white, '#5b5646', .8)
  for (let i = 0; i < 10; i++) {
    const f = i / 9
    const base = wristX + f * 29
    const by = wristY + f * (6 - wristY) * 0.3
    const ex = tipX - 7 + f * 42
    const ey = tipY + (wristY - tipY) * f * f * .72 + 8 * f
    const y = by + (ey - by) * 0.52
    path(c, `M${base - 4} ${by} Q${base - 1} ${y} ${ex} ${ey}
      Q${ex - 1} ${y} ${base + 7} ${by + 4}Z`, i < 3 ? white : black, i < 3 ? '#a8a292' : '#384141', .45)
  }
  path(c, `M-13 2 Q-17 ${wristY * .62} ${wristX} ${wristY}
    Q${wristX + 18} ${wristY - 4} ${wristX + 23} ${wristY + 9}
    Q${wristX + 37} ${wristY * .34} 21 6Z`, white)
}

export function crane(c, x, y, scale, phase, angle) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(scale, scale)
  c.lineCap = 'round'
  wing(c, phase + .19, true)
  path(c, 'M16 3L76 11L84 10M24 2L71 7L78 5', null, ink, 1.48)
  path(c, 'M13 0Q27 -6 43 9L27 8L37 12L8 7Z', ink)
  path(c, 'M-65 -6 C-43 -6 -30 -2 -14 -5 C-5 -11 13 -8 30 6 Q10 13 -14 2 Q-46 -5 -65 -2Z', '#fff9e7', '#665e4d', .65)
  path(c, 'M-69 -5 Q-55 -1 -20 -1 Q-27 3 -65 -1Z', ink)
  oval(c, -65, -5, 7.4, 4.2, ink)
  oval(c, -64, -7.8, 5.8, 2.55, cinnabar)
  oval(c, -68.8, -5, .86, .85, '#ebbb5e')
  path(c, 'M-71 -6L-95 -3L-70 -3Z', '#584634')
  wing(c, phase, false)
  c.restore()
}

/** 环绕纸面远近交错的鹤群，各自拥有独立的翼拍周期。 */
export function flock(c, w, h, t, progress, amount) {
  const base = Math.min(w / 1280, h / 720)
  for (let i = 0; i < 25; i++) {
    const k = randomAt(i + 53)
    const phase = t * (3.9 + k) + k * 53
    const x = w * (1.15 - ((t * (0.035 + k * .042) + i * .3753) % 1.48))
    const y = h * (.33 + randomAt(i + 377) * .28 + sin(t * .51 + i) * .038)
    c.save()
    c.globalAlpha *= (.19 + .74 * amount) * (i < 6 ? .92 : amount)
    if (c.globalAlpha > .01) crane(c, x, y, base * (.08 + .15 * k), phase, .1 * sin(i))
    c.restore()
  }
  const swoop = (progress - 0.659) / 0.202
  if (swoop > 0 && swoop < 1 && amount > 0) {
    for (let i = 3; i >= 0; i--) {
      const p = swoop * 1.45 - .13 * i
      const x = w * (1.21 - 1.54 * p)
      const y = h * (.49 + .10 * Math.sin(PI * p * 1.65) + (i % 2 ? .072 : -.028) - i * .025)
      const scale = base * (i === 0 ? 1.82 : .91 / Math.sqrt(i)) * (.5 + .58 * ease(p * 2.3))
      crane(c, x, y, scale, t * (i ? 4.5 : 3.66) + i * 1.15, -.19 * cos(p * 5))
    }
  }
}

/** 船身、篷、蓑衣、撑篙与飘带在同一局部坐标下运动。 */
function hull(c, time, night) {
  path(c, 'M-113 -17 Q-92 -6 81 -12 L107 -17 Q95 -3 82 0 Q0 5 -86 0Z', '#382b21', ink, 1.5)
  path(c, 'M-106 -14 Q-3 -4 103 -15 M-94 -7 Q5 1 89 -8', null, '#e1ac60', 1)
  path(c, 'M-51 -11 L-46 -14 H64 L71 -11Z', '#221e1a')
  path(c, 'M-22 -12 Q-19 -43 -4 -43 L40 -43 Q56 -42 60 -12Z', '#977147', '#332925', 1.5)
  for (let i = 0; i < 10; i++) {
    const x = -2 + i * 4.6
    path(c, `M${x} -42 Q${x + 14} -39 ${x + 17} -13`, null, i % 3 ? '#433327' : '#e4b570', i % 3 ? .7 : 1.15)
  }
  path(c, 'M-22 -12 Q-20 -43 -5 -43 Q11 -42 12 -12Z', '#211e18', '#d0a466', 2)
  path(c, 'M-12 -13L-10 -29L4 -30L3 -13Z', '#67513a')
  path(c, 'M-9 -29L-8 -13M-4 -30L-4 -14M0 -30L1 -14M-10 -23L1 -23', null, '#f9bf69', 1)
  path(c, 'M-58 -11L-52 -39L-46 -13 M-52 -28 L-40 -12', null, ink, 3.7)
  oval(c, -53, -47, 4.4, 6, ink)
  path(c, 'M-53 -44Q-58 -42 -59 -30L-65 -20Q-54 -23 -43 -17L-47 -34L-50 -44Z', '#bb301a', '#682818', 1)
  path(c, 'M-48 -41 L-36 -29 L-53 -32Z', '#832511')
  path(c, 'M-66 -49L-51 -56L-41 -46Q-53 -43 -66 -49Z', '#b68445', '#4e3923', 1)
  const wave = 4 * sin(time * 4)
  path(c, `M-51 -43Q-38 ${wave - 49} -29 -46T-7 ${wave - 54}Q-22 -44 -30 ${wave - 42}L-51 -40Z`, '#b3301d')
  const tip = -117 + 36 * sin(time * 1.7)
  path(c, `M${tip} 10L-40 -52`, null, '#332f25', 1.7)
  path(c, 'M-52 -40L-66 -31L-58 -29L-49 -34Z', cinnabar)
  path(c, 'M69 -12L71 -53L86 -56M79 -55L79 -43', null, ink, 1.4)
  oval(c, 79, -39, 4, 6, '#d5301b')
  if (night) {
    c.save()
    c.shadowBlur = 12
    c.shadowColor = '#ff6119'
    oval(c, 79, -39, 3.4, 5.4, '#ffcb64')
    c.restore()
  }
}

export function skiff(c, x, y, size, time, night) {
  c.save()
  c.translate(x, y + sin(time * 1.6) * size * 1.35)
  c.scale(size, size)
  c.rotate(sin(time * 1.28) * .016)
  c.save()
  c.globalAlpha *= .19
  c.beginPath()
  for (let i = 0; i < 22; i++) c.rect(-114, i * 2, 220, 1.3)
  c.clip()
  c.scale(1, -.64)
  hull(c, time, false)
  c.restore()
  hull(c, time, night)
  for (let i = 0; i < 26; i++) {
    const a = i * 413.15
    const length = 5 + 24 * randomAt(i + 45)
    const px = 38 + 132 * cos(a) + 12 * sin(time + a)
    oval(c, px, 4 + i * .75, length, .45, night ? '#f9d48488' : '#704e2c66')
  }
  c.restore()
}

/** 桃枝从纸边探入。细枝和每一瓣都绕自己的生长点转动。 */
export function blossomBough(c, w, h, t, amount) {
  if (amount < .01) return
  c.save()
  const scale = Math.min(w / 1080, h / 640)
  c.globalAlpha *= ease(amount * 2)
  c.translate(w + (1 - amount) * 410 * scale, -12 * scale)
  c.scale(-scale, scale)
  c.rotate(.018 * sin(.82 * t))
  path(c, 'M-5 115Q79 116 127 88L184 72L272 55L198 80Q154 85 111 119Q22 159 -4 156Z', '#322e26')
  path(c, 'M91 119Q166 103 218 115Q273 122 344 91Q264 114 211 107Q153 97 91 104Z', '#433328')
  for (let i = 0; i < 15; i++) {
    const x = 52 + 16 * i
    const y = i % 2 ? 116 - i * 4 : 110
    const b = i % 3 ? 1 : -1
    const dy = (17 + 62 * randomAt(i)) * b
    path(c, `M${x} ${y} q23 ${dy * .32} 36 ${dy * .35}t64 ${dy * .65}`, null, '#513527', 1.6)
    for (let j = 0; j < 9; j++) {
      const f = randomAt(i * 38 + j)
      const cx = x + 98 * f + 8 * cos(j * 42)
      const cy = y + dy * f * f + 9 * sin(j * 14)
      const radius = 2 + 4 * randomAt(i * 27 + j)
      const tint = ['#a73b31', '#c45547', '#da7967', '#f5ae8e', '#ffe0be'][(i + j) % 5]
      for (let k = 0; k < 5; k++) {
        const a = k * PI * 2 / 5 + j
        oval(c, cx + radius * cos(a), cy + radius * sin(a), radius * .86, radius * .59, tint, a)
      }
      oval(c, cx, cy, 1.8, 1.8, '#a7492a')
      oval(c, cx + 1, cy - .4, 1, .8, '#ffdf84')
    }
  }
  c.restore()
}
