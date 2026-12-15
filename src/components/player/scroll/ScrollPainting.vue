<template>
  <canvas ref="surface" class="scroll-surface" aria-hidden="true"></canvas>
  <div v-if="overview && interactive && score.length" class="inscriptions" @click.stop>
    <button v-for="(row, i) in inscriptionRows(score)" :key="i" type="button"
            :aria-label="'回听 ' + row.line.text" :title="row.line.text"
            :style="{ left: row.x * 100 + '%', width: row.spacing * 100 + '%' }"
            @click="$emit('replay', row.line.time)"></button>
    <span>点选题字，回听这一句</span>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import paintingUrl from '../../../assets/river-scroll.png'
import { paintScroll } from './painting.js'
import { inscriptionRows, lineAt, seedOf } from './timeline.js'

defineEmits(['replay'])
const props = defineProps({
  interactive: Boolean,
  score: { type: Array, required: true },
  title: { type: String, required: true },
  playing: Boolean, overview: Boolean, browsing: Boolean, karaoke: Boolean, translate: Boolean,
  inBridge: Boolean, romanization: Map, fontSize: Number, duration: Number, time: Number,
  readTime: Function, readBeat: Function, preview: Number
})
const surface = ref(null)
const art = new Image()
const pointers = []
let ctx
let motion
let frame
let resizeObserver
let width = 0
let height = 0
let lastPoint = 0

function options(time, exporting = false) {
  return {
    time, duration: props.duration, title: props.title, seed: seedOf(props.title),
    scale: Math.max(.64, Math.min(1.5, (props.fontSize || 32) / 36)),
    karaoke: props.karaoke, translate: props.translate, romanization: props.romanization,
    reduced: motion.matches, overview: exporting || props.overview, inBridge: props.inBridge,
    browsing: props.browsing, pointers, exporting,
    beat: !exporting && !motion.matches && props.playing ? props.readBeat?.() || 0 : 0
  }
}

/** 声音时钟驱动全部画面。暂停、静态全卷和后台页都让出渲染循环。 */
function draw() {
  frame = null
  if (!ctx || document.hidden || !width || !height) return
  const now = performance.now()
  for (let i = pointers.length - 1; i >= 0; i--) {
    pointers[i].age = (now - pointers[i].start) / 920
    if (pointers[i].age >= 1) pointers.splice(i, 1)
  }
  const time = props.preview ?? props.readTime?.() ?? props.time
  paintScroll(ctx, width, height, art, props.score, options(time))
  if (!motion.matches && !props.overview && (props.playing || pointers.length)) schedule()
}

function schedule() {
  if (frame == null && ctx && !document.hidden) frame = requestAnimationFrame(draw)
}

function resize() {
  const element = surface.value
  width = element.clientWidth
  height = element.clientHeight
  const ratio = Math.min(2, window.devicePixelRatio || 1, 3200 / Math.max(1, width))
  element.width = Math.round(width * ratio)
  element.height = Math.round(height * ratio)
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0)
  schedule()
}

function water(x, y) {
  if (motion.matches || props.overview || props.browsing || y < .72 || performance.now() - lastPoint < 140) return
  lastPoint = performance.now()
  pointers.push({ x, y, start: lastPoint, age: 0 })
  schedule()
}

/** 原画和题跋按同一画幅重新绘制，排除界面控件、指针及屏幕缩放。 */
async function createPrint() {
  await art.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 4320
  canvas.height = 1440
  paintScroll(canvas.getContext('2d'), canvas.width, canvas.height, art, props.score, options(props.duration, true))
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob)
    else reject(new Error('画卷编码失败'))
  }, 'image/png'))
}

defineExpose({ water, createPrint })
watch(() => props.preview ?? props.time, (time, previous) => {
  if (props.overview) return
  if (!props.playing || (motion?.matches && lineAt(props.score, time) !== lineAt(props.score, previous))) schedule()
})
watch(() => [props.playing, props.overview, props.browsing, props.inBridge, props.score,
  props.title, props.fontSize, props.translate, props.romanization, props.karaoke, props.duration], schedule)

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', schedule)
  ctx = surface.value.getContext('2d', { alpha: false })
  art.onload = schedule
  art.src = paintingUrl
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(surface.value)
  document.addEventListener('visibilitychange', schedule)
  resize()
})
onBeforeUnmount(() => {
  motion.removeEventListener('change', schedule)
  document.removeEventListener('visibilitychange', schedule)
  resizeObserver.disconnect()
  art.onload = null
  if (frame != null) cancelAnimationFrame(frame)
  ctx = null
})
</script>

<style scoped>
.scroll-surface { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.inscriptions {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: min(86.5vw, 225vh);
  aspect-ratio: 3;
  z-index: 15;
  pointer-events: none;
}
.inscriptions button {
  position: absolute;
  top: 1%;
  height: 39%;
  pointer-events: auto;
  transform: translateX(-50%);
  background: transparent;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.inscriptions button:hover, .inscriptions button:focus-visible {
  outline: 1px solid #aa3c22;
  background: #d831101f;
}
.inscriptions span {
  position: absolute;
  top: 109%;
  width: 100%;
  text-align: center;
  color: #e8c592;
  font: 16px 'STKaiti', 'KaiTi', serif;
  letter-spacing: .18em;
}
.is-idle .inscriptions span { opacity: 0; }
</style>
