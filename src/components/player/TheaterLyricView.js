import base from './LyricView.js'
import OdysseyScene from './OdysseyScene.vue'
import ScrollPainting from './scroll/ScrollPainting.vue'
import { makeScore } from './scroll/timeline.js'

/**
 * 剧场模式：复用经典全屏歌词的时间轴、逐字、浏览与控件逻辑，
 * 只替换舞台呈现——歌词排布在一只向后旋转的 3D 歌词轮上，
 * 封面随指针倾斜，界面在静止播放时自动隐去。
 */
// 歌词轮上相邻两行的夹角（度）与可见范围（行）。
const DRUM_STEP = 14
const DRUM_REACH = 6
// 须与 LyricView.js 的当前行放大比例一致。
const CURRENT_LINE_SCALE = 1.125
const CHROME_IDLE_DELAY = 3200
const MAX_PROGRESS_TICKS = 240

// 计时器与指针帧不进入响应式状态。
const stageFrames = new WeakMap()
function getStageFrame(vm) {
  let frame = stageFrames.get(vm)
  if (!frame) {
    frame = { idleTimer: null, parallaxRaf: 0, x: 0, y: 0 }
    stageFrames.set(vm, frame)
  }
  return frame
}

export default {
  name: 'TheaterLyricView',
  extends: base,
  components: { OdysseyScene, ScrollPainting },
  // Vue 3 不会合并 extends 中的 setup，需显式沿用以获得 settingsStore。
  setup: base.setup,
  data() {
    return {
      chromeIdle: false,
      wholeScroll: false,
      printBusy: false,
      printError: ''
    }
  },
  computed: {
    isScroll() {
      return this.fullscreenPreferences.layout === 'scroll'
    },
    scrollScore() {
      return makeScore(this.lyrics && this.hasTimedLyrics ? this.parsedLyrics : [], this.duration, line => this.getLyricCharacters(line))
    },
    isOdyssey() {
      return this.fullscreenPreferences.layout === 'odyssey'
    },
    /** 拖动、间奏与空白时间不残留上句字形。 */
    trailingLine() {
      if (!this.lyrics || this.isBridgeActive || this.browsePosition != null || !this.currentLyricIndex) return null
      const line = this.parsedLyrics[this.currentLyricIndex]
      const previous = this.parsedLyrics[this.currentLyricIndex - 1]
      if (!line || !previous || line.time - previous.time > 20) return null
      return { text: previous.text, start: line.time }
    },
    ghostTitle() {
      return this.song ? this.getSongName(this.song) : ''
    },
    qualityBadge() {
      if (!this.qualitySwitchAvailable) return '原文件'
      return this.selectedQuality.shortLabel || this.selectedQuality.label
    },
    lineCounter() {
      const total = this.hasTimedLyrics && this.lyrics ? this.parsedLyrics.length : 0
      if (!total) return null
      const pad = value => String(value).padStart(2, '0')
      return { current: pad(Math.min(total, this.currentLyricIndex + 1)), total: pad(total) }
    },
    /** 进度条上的歌词刻度；行数过多时均匀抽样，保持轨道干净。 */
    lyricTicks() {
      const duration = this.duration
      if (!this.hasTimedLyrics || !this.lyrics || !(duration > 0)) return []
      const lines = this.parsedLyrics
      const stride = Math.max(1, Math.ceil(lines.length / MAX_PROGRESS_TICKS))
      const ticks = []
      for (let index = 0; index < lines.length; index += stride) {
        const left = lines[index].time / duration * 100
        if (left >= 0 && left <= 100) ticks.push({ index, left: Math.round(left * 100) / 100 })
      }
      return ticks
    },
    bridgeSpans() {
      const duration = this.duration
      if (!this.lyrics || !(duration > 0)) return []
      return this.bridges.map(bridge => {
        const left = Math.max(0, Math.min(100, bridge.startTime / duration * 100))
        const right = Math.max(0, Math.min(100, bridge.endTime / duration * 100))
        return { key: `${bridge.startTime}:${bridge.endTime}`, left, width: Math.max(0, right - left) }
      }).filter(span => span.width > 0.2)
    }
  },
  watch: {
    lyricContentKey() { this.wholeScroll = false },
    isScroll() { this.wholeScroll = false },
    isPlaying(playing) {
      if (playing) this.scheduleChromeIdle()
      else this.wakeChrome()
    },
    qualityMenuOpen() { this.wakeChrome() },
    lyricMenuVisible() { this.wakeChrome() },
    browsePosition() { this.wakeChrome() },
    visible() { this.wakeChrome() }
  },
  mounted() {
    this.scheduleChromeIdle()
  },
  beforeUnmount() {
    const frame = stageFrames.get(this)
    if (frame) {
      clearTimeout(frame.idleTimer)
      if (frame.parallaxRaf) cancelAnimationFrame(frame.parallaxRaf)
      stageFrames.delete(this)
    }
  },
  methods: {
    /** 完整画卷仅在用户操作时导出，避免在播放循环里分配高分辨率画布。 */
    async saveScroll() {
      if (!this.$refs.painting || this.printBusy) return
      this.printBusy = true
      this.printError = ''
      const title = this.ghostTitle || '一曲山河'
      try {
        const image = await this.$refs.painting.createPrint()
        if (this.isDisposed || !this.isScroll || title !== (this.ghostTitle || '一曲山河')) return
        const link = document.createElement('a')
        const url = URL.createObjectURL(image)
        link.href = url
        link.download = title.replace(/[<>:"/\\|?*]/g, '_').slice(0, 90) + '-山河长卷.png'
        try {
          link.click()
        } finally {
          setTimeout(() => URL.revokeObjectURL(url), 30000)
        }
      } catch {
        this.printError = '画卷生成失败，请重新打开歌词后再试'
      } finally {
        this.printBusy = false
      }
    },
    /**
     * 每行围绕舞台后方的同一轴心旋转：transform-origin 的 z 值等于歌词轮半径，
     * 过渡只插值角度，行沿圆弧而非直线移动。
     */
    getLyricLineStyle(index) {
      const relative = this.getLyricRelativePosition(index)
      const distance = Math.abs(relative)
      const isCurrent = !this.isBridgeActive && index === this.currentLyricIndex
      const radius = Math.round(this.lyricLineHeight / (DRUM_STEP * Math.PI / 180))
      const clamped = Math.max(-DRUM_REACH - 1, Math.min(DRUM_REACH + 1, relative))
      const angle = Math.round(-clamped * DRUM_STEP * 100) / 100
      const facing = Math.max(0, Math.cos(Math.min(90, distance * DRUM_STEP) * Math.PI / 180))
      const browsing = this.browsePosition != null
      let opacity = 1
      if (!isCurrent) {
        opacity = (relative < 0 ? 0.4 : 0.6) * Math.pow(facing, 1.4)
        if (browsing) opacity = Math.max(opacity, 0.82 * Math.pow(facing, 2))
      }
      let scale = isCurrent ? 1 : Math.max(0.78, 1 / CURRENT_LINE_SCALE - distance * 0.018)
      let transform = `translate(-50%, -50%) rotateX(${angle}deg)`
      if (this.isOdyssey) {
        // 深空声场的焦平面固定。已唱的行退向远处，浏览时拉平纵深，保持拖动和行距一致。
        const z = browsing ? 0 : clamped < 0 ? clamped * 260 : -clamped * 90
        const shift = Math.round(clamped * this.lyricLineHeight)
        transform = `translate(-50%, -50%) translate3d(0, ${shift}px, ${z}px)`
        scale = isCurrent ? 1 : browsing ? 0.8 : 0.68
        if (!isCurrent && !browsing) opacity = relative < 0 ? 0 : Math.max(0, 1 - distance * 0.43) * 0.82
      }
      const blurPercent = this.fullscreenPreferences.blurPercent ?? 25
      const blurEnabled = this.fullscreenPreferences.blurEnabled !== false && blurPercent > 0
      const blur = isCurrent || !blurEnabled || (browsing && distance < 0.5) ? 0
        : Math.min(6, distance * 1.15) * blurPercent / 25
      const hidden = distance > DRUM_REACH
      const alignment = this.fullscreenPreferences.alignment
      const anchor = alignment === 'left' ? 0 : alignment === 'right' ? 100 : 50
      return {
        position: 'absolute',
        top: '50%',
        left: '50%',
        width: '100%',
        transformOrigin: `${anchor}% 50% ${this.isOdyssey ? 0 : -radius}px`,
        transform: `${transform} scale(${Math.round(scale * 10000) / 10000})`,
        opacity: hidden ? 0 : Math.round(opacity * 1000) / 1000,
        visibility: hidden ? 'hidden' : 'visible',
        '--lyric-line-filter': blur > 0 ? `blur(${Math.round(blur * 100) / 100}px)` : 'none',
        fontSize: 'var(--current-font-size)',
        fontWeight: this.isOdyssey ? 500 : isCurrent ? 650 : 500,
        zIndex: isCurrent ? 50 : Math.max(1, 40 - Math.round(distance * 4)),
        transition: this.lyricPointer?.dragging ? 'none' : this.getLyricLineTransition(relative),
        pointerEvents: !hidden && opacity > 0 && this.isLyricLineInteractive(index) ? 'auto' : 'none'
      }
    },

    canIdleChrome() {
      return this.visible && this.isPlaying && !this.printBusy && !this.qualityMenuOpen && !this.lyricMenuVisible &&
        this.browsePosition == null && this.seekPreviewTime == null && this.previewTime == null && !this.lyricPointer
    },
    /** 播放中静止一段时间后隐去控件与指针；条件不满足时稍后再检查。 */
    scheduleChromeIdle() {
      const frame = getStageFrame(this)
      clearTimeout(frame.idleTimer)
      frame.idleTimer = null
      if (this.isDisposed || !this.visible || !this.isPlaying) return
      frame.idleTimer = setTimeout(() => {
        frame.idleTimer = null
        if (this.isDisposed) return
        if (this.canIdleChrome()) this.chromeIdle = true
        else this.scheduleChromeIdle()
      }, CHROME_IDLE_DELAY)
    },
    wakeChrome() {
      if (this.chromeIdle) this.chromeIdle = false
      this.scheduleChromeIdle()
    },
    /** 视差只写入背景与封面两个容器，避免整首歌词随指针重算样式。 */
    handleStagePointer(event) {
      this.wakeChrome()
      if (this.isScroll) {
        this.$refs.painting?.water(event.clientX / window.innerWidth, event.clientY / window.innerHeight)
        return
      }
      if (event.pointerType === 'touch') return
      const frame = getStageFrame(this)
      const clamp = value => Math.max(-1, Math.min(1, value))
      frame.x = clamp(event.clientX / Math.max(1, window.innerWidth) * 2 - 1)
      frame.y = clamp(event.clientY / Math.max(1, window.innerHeight) * 2 - 1)
      if (frame.parallaxRaf) return
      frame.parallaxRaf = requestAnimationFrame(() => {
        frame.parallaxRaf = 0
        if (this.isDisposed) return
        const x = frame.x.toFixed(3)
        const y = frame.y.toFixed(3)
        const layers = [this.$refs.backgroundLayer, this.$refs.coverZone]
        if (this.isOdyssey) layers.push(this.$refs.lyricStage)
        for (const element of layers) {
          if (!element?.style) continue
          element.style.setProperty('--px', x)
          element.style.setProperty('--py', y)
        }
      })
    }
  }
}
