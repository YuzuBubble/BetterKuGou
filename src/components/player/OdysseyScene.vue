<template>
  <ArtworkCover v-if="image && usesCover" image-only loading="eager" class="sky-art" :src="image" label="" />
  <img v-else-if="image" :src="image" alt="" class="sky-art sky-custom" />
  <canvas ref="glow" class="sky-glow"></canvas>
  <canvas ref="field" class="sky-field"></canvas>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import ArtworkCover from '../common/ArtworkCover.vue'

const props = defineProps({
  time: Number,
  preview: Number,
  playing: Boolean,
  readTime: Function,
  readBeat: Function,
  trail: Object,
  alignment: String,
  fontSize: Number,
  image: String,
  usesCover: Boolean
})
const glow = ref(null)
const field = ref(null)
const palette = ['#205eac', '#712953', '#056977', '#643795']
const stars = Array.from({ length: 620 }, (_, index) => ({
  x: (index * 0.754877666) % 1,
  y: (index * 0.569840296) % 1,
  phase: index * 0.253,
  size: 0.35 + (index * 0.317 % 1) ** 4 * 1.6
}))
let motion
let frame
let sky
let sea
let width = 0
let height = 0
let dust = []

/** 只在换句时采样一次字形。限制纹理尺寸，避免长句或异常歌词分配过大的画布。 */
function sampleText() {
  dust = []
  const text = props.trail?.text
  if (!text || text.length > 48 || motion.matches || !width) return
  const mask = document.createElement('canvas')
  const ctx = mask.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  const font = '40px "Noto Serif SC", "Songti SC", "STSong", "SimSun", serif'
  ctx.font = font
  ctx.letterSpacing = '3px'
  const span = Math.ceil(ctx.measureText(text).width)
  const scale = props.fontSize / 40
  if (!span || span * scale > width * 0.82) return
  mask.width = span
  mask.height = 54
  ctx.font = font
  ctx.letterSpacing = '3px'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 0, 27)
  const data = ctx.getImageData(0, 0, span, 54).data
  const edge = (width * 0.79 - span * scale) / 2
  const offset = props.alignment === 'left' ? -edge : props.alignment === 'right' ? edge : 0
  for (let y = 0; y < 54; y += 2) {
    for (let x = 0; x < span; x += 2) {
      if (data[(y * span + x) * 4 + 3] < 85) continue
      const seed = (x * 0.7245 + y * 0.3163) % 1
      dust.push({ x: offset + (x - span / 2) * scale, y: (y - 27) * scale,
        vx: Math.sin(seed * 57) * width * 0.19, vy: (0.08 + 0.37 * seed) * height, seed })
    }
  }
}

function paintDust(time) {
  if (!props.trail || !dust.length) return
  const age = (time - props.trail.start) / 1.55
  if (age <= 0 || age >= 1) return
  const lift = age * (2 - age)
  sea.fillStyle = '#ffedc7'
  for (const point of dust) {
    const x = width / 2 + point.x * (1 - 0.3 * lift) + point.vx * age ** 1.6
    const y = height * 0.53 + point.y - point.vy * lift
    const size = 0.75 + point.seed
    sea.globalAlpha = Math.min(1, age * 12) * (1 - age) ** 2 * (0.55 + 0.4 * Math.cos(point.seed * 84 + age * 18))
    sea.fillRect(x, y, size, size)
  }
}

/** 光团在低分辨率画布上混色，封面经模糊后直接参与合成，不读取跨域像素。 */
function paintGlow(time, energy) {
  const { width: w, height: h } = sky.canvas
  sky.clearRect(0, 0, w, h)
  sky.globalCompositeOperation = 'lighter'
  palette.forEach((color, i) => {
    const k = time * (0.08 + i * 0.03)
    const x = w * (0.5 + 0.45 * Math.sin(k + i * 1.7))
    const y = h * (0.58 + 0.33 * Math.cos(k * 1.3 + i))
    const radius = Math.max(w, h) * (0.4 + 0.08 * energy)
    const light = sky.createRadialGradient(x, y, 0, x, y, radius)
    light.addColorStop(0, color)
    light.addColorStop(1, 'transparent')
    sky.fillStyle = light
    sky.fillRect(0, 0, w, h)
  })
}

/** 以播放时间直接求投影，跳转、循环与暂停都不需要重放粒子历史。 */
function paintField(time, energy) {
  sea.clearRect(0, 0, width, height)
  sea.globalCompositeOperation = 'lighter'
  sea.fillStyle = '#d9ecff'
  for (const star of stars) {
    const x = (star.x + time * 0.0015 * star.size) % 1 * width
    const y = star.y * height
    sea.globalAlpha = 0.36 + 0.29 * Math.cos(time * 1.5 + star.phase)
    sea.fillRect(x, y, star.size, star.size)
    if (star.size > 1.83) {
      sea.globalAlpha *= 0.54
      sea.fillRect(x + 0.5, y - 3, 0.8, 8)
      sea.fillRect(x - 3, y + 0.5, 8, 0.8)
    }
  }
  // 折叠的光带沿两侧升起，中心留出歌词阅读区。远处点密，前景点疏。
  const tint = sea.createLinearGradient(0, 0, width, 0)
  tint.addColorStop(0, '#4bd5ff')
  tint.addColorStop(0.32, '#858bff')
  tint.addColorStop(0.61, '#f4b4ec')
  tint.addColorStop(1, '#ff884d')
  sea.strokeStyle = tint
  sea.fillStyle = tint
  const columns = Math.min(155, Math.ceil(width / 7))
  for (let row = 0; row < 42; row++) {
    const depth = row / 41
    const z = depth * depth
    const phase = depth * 3 + time * 0.46
    const size = 0.8 + z * 1.4
    sea.beginPath()
    for (let j = 0; j <= columns; j++) {
      const u = j / columns
      const x = u * width
      const edge = (2 * u - 1) ** 2
      const a = Math.sin(6.8 * u + phase) + 0.56 * Math.sin(13 * u - 0.67 * phase)
      const b = Math.sin(10 * u + z * 4.6 - time * 0.37)
      const wave = a * (0.038 + 0.085 * edge) + 0.035 * b
      const y = height * (0.81 - 0.17 * edge + z * 0.33 + wave * (1 + energy * 0.19))
      sea.lineTo(x, y)
      if (j % 2 === 0 && row % 2 === 0) {
        sea.globalAlpha = (0.23 + 0.32 * edge + 0.12 * energy) * (1 - 0.6 * depth)
        sea.fillRect(x, y, size, size)
      }
    }
    sea.globalAlpha = 0.12 - depth * 0.09
    sea.lineWidth = 0.8
    sea.stroke()
  }
}

/** 暂停、后台、减少动态均不维持循环。时间或尺寸变化时仍可按需更新单帧。 */
function draw() {
  frame = null
  if (!sky || !sea || document.hidden) return
  const moving = props.playing && !motion.matches
  const sample = props.preview ?? props.readTime?.() ?? props.time
  const time = motion.matches || !Number.isFinite(sample) ? 0 : sample
  const energy = moving ? props.readBeat?.() ?? 0.24 * Math.sin(time * 1.6) ** 8 : 0
  paintGlow(time, energy)
  paintField(time, energy)
  if (!motion.matches) paintDust(time)
  if (moving) requestDraw()
}

function requestDraw() {
  if (frame == null && sea && !document.hidden) frame = requestAnimationFrame(draw)
}

function resize() {
  width = field.value.clientWidth
  height = field.value.clientHeight
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  field.value.width = Math.round(width * ratio)
  field.value.height = Math.round(height * ratio)
  sea?.setTransform(ratio, 0, 0, ratio, 0, 0)
  glow.value.width = Math.max(1, Math.round(width / 8))
  glow.value.height = Math.max(1, Math.round(height / 8))
  sampleText()
  requestDraw()
}

watch(() => [props.trail, props.fontSize, props.alignment], () => {
  sampleText()
  requestDraw()
})
watch(() => [props.playing, props.preview, props.time], () => {
  if (!motion?.matches) requestDraw()
})
onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  sky = glow.value.getContext('2d')
  sea = field.value.getContext('2d')
  resize()
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', requestDraw)
  motion.addEventListener('change', requestDraw)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  document.removeEventListener('visibilitychange', requestDraw)
  motion.removeEventListener('change', requestDraw)
  if (frame != null) cancelAnimationFrame(frame)
  sky = sea = null
})
</script>

<style scoped>
.sky-art, .sky-glow, .sky-field { position: absolute; inset: 0; width: 100%; height: 100%; }
.sky-art { object-fit: cover; opacity: .29; filter: blur(48px) saturate(1.8); transform: scale(1.25); }
.sky-custom { opacity: .24; filter: none; transform: none; }
.sky-glow { opacity: .55; mix-blend-mode: screen; }
.sky-field { mix-blend-mode: screen; }
</style>
