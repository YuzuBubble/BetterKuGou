/** 时间始终用秒。按原播放器已解析的字素构建索引，跳播不依赖上一次绘制的状态。 */
export const unit = value => Math.max(0, Math.min(1, value))
export function ease(value) {
  const p = unit(value)
  return p * p * (3 - 2 * p)
}

export function seedOf(text) {
  let value = 2166136261
  for (const c of text) value = Math.imul(value ^ c.codePointAt(0), 16777619)
  return value >>> 0
}

export function randomAt(index) {
  let value = Math.imul(index ^ 0x9e3779b9, 1597334677)
  value = Math.imul(value ^ (value >>> 16), 2246822507)
  return ((value ^ (value >>> 13)) >>> 0) / 4294967296
}

export function makeScore(lines, duration, getCharacters) {
  return lines.map((line, index) => {
    const end = lines[index + 1]?.time ?? (duration > line.time ? duration : line.time + 5)
    const letters = getCharacters(line)
    const span = Math.max(0, end - line.time)
    const step = Math.min(0.48, span / Math.max(1, letters.length))
    const glyphs = letters.map(({ text, start, end: finish }, i) => ({
      text, from: line.time + (start ?? i * step), to: line.time + (finish ?? (i + 1) * step)
    }))
    return { text: line.text, time: line.time, end, glyphs, translation: line.translation }
  })
}

export function lineAt(score, time) {
  let low = 0
  let high = score.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (score[mid].time <= time) low = mid + 1
    else high = mid
  }
  return low - 1
}

/** 画卷题跋和可点选的回听区域使用同一坐标。x 为全宽比例，y 和字号以画高为单位。 */
export function inscriptionRows(score) {
  const lines = score.filter(row => row.text.trim())
  const n = Math.min(18, lines.length)
  const spacing = Math.min(.113 / 3, .414 / Math.max(1, n - 1))
  return Array.from({ length: n }, (_, i) => {
    const line = lines[Math.round(i * (lines.length - 1) / Math.max(1, n - 1))]
    const chars = line.glyphs.slice(0, 14)
    return {
      line, chars, spacing, x: .492 + ((n - 1) / 2 - i) * spacing,
      y: .066 + .019 * (i % 2),
      size: Math.min(spacing * 3 * .69, .306 / Math.max(1, chars.length))
    }
  })
}

// 每次只读取当前时间附近的意象，出现词义后缓慢淡去，跳转和倒播可直接还原。
export function landscapeAt(score, index, time, duration) {
  const result = { rain: 0, moon: 0, bloom: 0, flight: 0, fog: 0, snow: 0 }
  const motifs = { rain: /雨|泪|淋|rain/i, moon: /月|夜|星|moon|night/i, bloom: /花|桃|春|blossom|spring/i,
    flight: /鹤|飞|翼|鸟|天|雁|fly|bird/i, fog: /雾|云|烟|梦|mist|dream/i, snow: /雪|冬|snow|winter/i }
  for (let i = index; i >= 0 && i >= index - 10; i--) {
    const line = score[i]
    const age = time - line.time
    if (age > 11) break
    const strength = ease((age + 0.05) / 1.2) * (1 - ease((age - 3.2) / 3.2))
    for (const key in motifs) {
      if (motifs[key].test(line.text)) result[key] = Math.max(result[key], strength)
    }
  }
  const p = duration > 0 ? unit(time / duration) : 0
  const interval = (start, until, fade) => ease((p - start) / fade) * (1 - ease((p - until) / fade))
  result.moon = Math.max(result.moon * (1 - result.bloom), interval(0.17, 0.305, 0.055))
  result.bloom = Math.max(result.bloom, interval(0.345, 0.455, 0.05))
  result.fog = Math.max(result.fog, interval(0.52, 0.655, 0.04))
  result.flight = Math.max(result.flight, interval(0.652, 0.842, 0.03))
  return result
}
