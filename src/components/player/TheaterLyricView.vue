<template>
  <div class="lyric-view theater-view" v-if="visible"
       :class="{ 'is-odyssey': isOdyssey || isScroll, 'is-scroll': isScroll, 'is-browsing': browsePosition != null, 'cover-on-right': fullscreenPreferences.position === 'left', 'whole-line-highlight': !karaokeEnabled, 'is-playing': isPlaying, 'is-idle': chromeIdle, 'no-controls': !showPlaybackControls }"
       :style="lyricTypography" :data-background-mode="backgroundMode" :data-background-motion="backgroundMotion"
       @click="closeLyricView" @keydown.esc.stop="handleLyricEscape" @keydown="wakeChrome"
       @pointermove="handleStagePointer" @pointerdown="wakeChrome"
       role="dialog" aria-label="歌曲歌词">

    <!-- 舞台背景：封面光雾 · 聚光 · 巨幅描边歌名 · 暗角 · 胶片颗粒 -->
    <ScrollPainting v-if="isScroll" ref="painting" :score="scrollScore" :title="ghostTitle || '一曲山河'"
       :interactive="canBrowseLyrics && seekEnabled" @replay="wholeScroll = false; seekTo($event)"
       :time="displayPlayTime" :duration="duration" :read-time="readPlaybackTime" :preview="seekPreviewTime ?? previewTime"
       :playing="isPlaying && !pauseUpdates" :overview="wholeScroll && browsePosition == null" :browsing="browsePosition != null"
       :in-bridge="isBridgeActive" :karaoke="karaokeEnabled" :font-size="fullscreenPreferences.fontSize"
       :translate="showTranslation" :romanization="romanizationLines" :read-beat="backgroundMotion === 'beat' ? readBackgroundBeat : null" />
    <div v-else-if="isOdyssey" ref="backgroundLayer" class="odyssey-sky" aria-hidden="true">
      <OdysseyScene :time="displayPlayTime" :read-time="readPlaybackTime" :playing="isPlaying && !pauseUpdates"
                    :preview="seekPreviewTime ?? previewTime" :image="backgroundUrl" :uses-cover="backgroundUsesCover"
                    :trail="trailingLine" :alignment="fullscreenPreferences.alignment" :font-size="lyricFontSize * 1.125"
                    :read-beat="backgroundMotion === 'beat' ? readBackgroundBeat : null" />
      <div class="backdrop-grain"></div>
    </div>
    <div v-else ref="backgroundLayer" class="theater-backdrop" aria-hidden="true">
      <div class="backdrop-motion">
        <Transition name="track-background">
          <div v-if="backgroundUrl" :key="backgroundUrl" class="backdrop-art">
            <ArtworkCover v-if="backgroundUsesCover" image-only loading="eager" :src="backgroundUrl" alt="" class="backdrop-image" />
            <img v-else :src="backgroundUrl" class="backdrop-image" alt="" draggable="false" />
          </div>
        </Transition>
        <Transition name="track-background">
          <div v-if="backgroundMotion === 'quicksand' && coverUrl" :key="coverUrl" class="quicksand">
            <div v-for="layer in 2" :key="layer" class="quicksand-stream">
              <ArtworkCover image-only loading="eager" :src="coverUrl" alt="" class="quicksand-texture" />
            </div>
          </div>
        </Transition>
      </div>
      <div class="backdrop-tint"></div>
      <div class="backdrop-spotlight"></div>
      <div class="backdrop-ghost">
        <Transition name="ghost-title">
          <div v-if="ghostTitle" :key="song?.hash || ghostTitle" class="ghost-track">
            <span v-for="copy in 2" :key="copy" class="ghost-word">{{ ghostTitle }}</span>
          </div>
        </Transition>
      </div>
      <div class="backdrop-vignette"></div>
      <div class="backdrop-grain"></div>
    </div>

    <div class="theater-stage" @click.stop>
      <!-- 顶部信息条 -->
      <header class="theater-chrome theater-top">
        <button ref="closeButton" type="button" class="close-btn" @click="closeLyricView" aria-label="收起歌词" title="收起歌词">
          <svg viewBox="0 0 1024 1024" width="22" height="22" fill="currentColor">
            <path d="M511.744 716.288l-316.8-316.672a32 32 0 0 1 45.248-45.248l271.488 271.36 272-271.808a32 32 0 0 1 45.312 45.248l-317.248 317.12z"/>
          </svg>
        </button>
        <div v-if="isScroll" class="scroll-title">{{ ghostTitle }}</div>
        <div v-else-if="!isOdyssey" class="top-meta" aria-hidden="true">
          <span class="live-dot"></span>
          <span>{{ isPlaying ? '正在播放' : '已暂停' }}</span>
          <span class="top-rule"></span>
          <span class="top-quality">{{ qualityBadge }}</span>
        </div>
        <div v-if="isScroll" class="scroll-actions">
          <button type="button" :aria-pressed="wholeScroll" @click="returnToCurrentLyric(); wholeScroll = !wholeScroll">{{ wholeScroll ? '随曲' : '全卷' }}</button>
          <button type="button" :disabled="printBusy" @click="saveScroll">{{ printBusy ? '生成中' : '保存画卷' }}</button>
        </div>
        <div v-else class="top-timecode" aria-hidden="true">
          <span>{{ formatTime(displayPlayTime) }}</span><span class="timecode-slash">/</span><span>{{ formatTime(duration) }}</span>
        </div>
      </header>

      <!-- 封面舞台 -->
      <section v-if="!isScroll" ref="coverZone" class="theater-cover-zone" :class="{ 'theater-chrome': isOdyssey }">
        <div class="cover-rig">
          <div class="cover-body">
            <Transition :name="trackTransitionName" @before-leave="retireTrackLayer">
              <div :key="song?.hash || 'empty'" class="track-piece track-cover">
                <template v-if="coverUrl">
                  <ArtworkCover v-if="!isOdyssey" image-only loading="eager" :src="coverUrl" alt="" class="cover-glow" aria-hidden="true" />
                  <div v-if="!isOdyssey" class="cover-vinyl" aria-hidden="true">
                    <div class="vinyl-spin">
                      <ArtworkCover image-only loading="eager" :src="coverUrl" alt="" class="vinyl-label" />
                    </div>
                  </div>
                  <ArtworkCover image-only loading="eager"
                       :src="coverUrl"
                       :data-track-key="song?.hash"
                       label="专辑封面"
                       @error="handleCoverError"
                       class="album-cover" />
                </template>
                <div v-else class="album-cover-placeholder">
                  <svg viewBox="0 0 1024 1024" width="96" height="96" fill="currentColor">
                    <path d="M512 64C264.6 64 64 264.6 64 512s200.6 448 448 448 448-200.6 448-448S759.4 64 512 64z"/>
                  </svg>
                </div>
              </div>
            </Transition>
          </div>
        </div>

        <div class="song-info">
          <div class="track-text-stage">
            <Transition :name="trackTransitionName" @before-leave="retireTrackLayer">
              <h2 :key="song?.hash || 'empty'" class="song-title track-piece track-title"><button type="button" class="song-title-search" @click="searchSong" :aria-label="`搜索歌曲 ${getSongName(song)}`" title="搜索这首歌">{{ getSongName(song) }}</button></h2>
            </Transition>
          </div>
          <div class="track-text-stage">
            <Transition :name="trackTransitionName" @before-leave="retireTrackLayer">
              <div :key="song?.hash || 'empty'" class="song-artist track-piece track-artist"><ArtistLinks :song="song" @select="$emit('artist', $event)" /></div>
            </Transition>
          </div>
          <div class="track-switch-status-stage" role="status" aria-live="polite" aria-atomic="true">
            <Transition name="track-switch-status" @before-leave="retireTrackLayer">
              <p v-if="switchingTrackName" :key="switchingTrackName" class="track-switch-status" :title="`正在切换到 ${switchingTrackName}…`">正在切换到 {{ switchingTrackName }}…</p>
            </Transition>
          </div>
        </div>
      </section>

      <!-- 3D 歌词轮 -->
      <section ref="lyricStage" class="lyrics-section">
        <Transition :name="trackTransitionName" @before-leave="retireTrackLayer">
        <div :key="lyricContentKey" class="lyrics-container track-piece track-lyrics" :class="{ 'is-interactive': canBrowseLyrics, 'is-dragging': lyricPointer?.dragging }" ref="lyricsContainer"
             @pointerdown="startLyricPointer($event, lyricContentKey)" @lostpointercapture="cancelLyricPointer"
             @wheel="handleLyricWheel($event, lyricContentKey)">
          <div v-if="!lyrics" class="lyric-loading" role="status">正在加载歌词…</div>

          <div
            v-for="(line, index) in (lyrics ? parsedLyrics : [])"
            :key="index"
            class="lyric-line"
            :class="{
              'current': !isBridgeActive && index === currentLyricIndex,
              'played': index < currentLyricIndex || (isBridgeActive && index === bridgeInfo?.startLyricIndex),
              'upcoming': index > currentLyricIndex || (isBridgeActive && bridgeInfo?.startLyricIndex === -1),
              'has-translation': showTranslation && line.translation
            }"
            :style="getLyricLineStyle(index)"
            :ref="createLyricLineRef(index, lyricContentKey)"
            :role="isLyricLineInteractive(index) ? 'button' : undefined"
            :tabindex="isLyricLineInteractive(index) ? 0 : undefined"
            :aria-label="isLyricLineInteractive(index) ? `跳转至 ${formatTime(line.time)}，${line.text}` : undefined"
            @click.stop="recordLyricClick(index, $event, lyricContentKey)"
            @dblclick.stop="activateLyricLine(index, $event, lyricContentKey)"
            @keydown.enter.stop.prevent="activateLyricLine(index, $event, lyricContentKey)"
            @keydown.space.stop.prevent="activateLyricLine(index, $event, lyricContentKey)"
            @focus="focusLyricLine(index, lyricContentKey)"
            @contextmenu.prevent.stop="showLyricMenu($event, index, lyricContentKey)"
          >
            <div class="main-lyric">
              <div class="lyric-text">
                <span
                  v-for="(char, charIndex) in getLyricCharacters(line)"
                  :key="charIndex"
                  class="karaoke-char"
                  :data-char-index="charIndex"
                  :data-line-index="index"
                  :data-start="char.start"
                  :data-end="char.end"
                >{{ char.text }}</span>
              </div>
            </div>
            <div v-if="romanizationLines.get(line.time)" class="romanization-lyric" lang="ja-Latn">{{ romanizationLines.get(line.time) }}</div>
            <div v-if="line.translation" class="translation-stage" :class="{ 'is-visible': showTranslation }" :aria-hidden="!showTranslation"><div class="translation-clip"><div class="translation-lyric">{{ line.translation }}</div></div></div>
          </div>

          <Transition name="bridge-morph" @before-enter="updateBridgeAnimation" @before-leave="retireTrackLayer">
            <div
              v-if="lyrics && isBridgeActive && bridgeInfo"
              :key="`${lyricContentKey}:${bridgeInfo.startTime}:${bridgeInfo.endTime}`"
              class="bridge-indicator"
              ref="bridgeIndicator"
              :style="bridgeIndicatorStyle"
              role="progressbar"
              :aria-label="bridgeInfo.startLyricIndex === -1 ? '前奏' : '间奏'"
              :aria-valuenow="Math.round(bridgeProgress)"
              :aria-valuetext="`距下一句 ${bridgeRemainingSeconds} 秒`"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div class="bridge-body" aria-hidden="true">
                <span class="bridge-label">{{ bridgeInfo.startLyricIndex === -1 ? '前奏' : '间奏' }}</span>
                <span class="bridge-meter">
                  <span v-for="mark in 3" :key="mark" class="bridge-mark"></span>
                </span>
                <span class="bridge-countdown">{{ formatTime(bridgeRemainingSeconds) }}</span>
              </div>
            </div>
          </Transition>
        </div>
        </Transition>

        <AppNotice v-if="isScroll" :message="printError" title="保存画卷" type="error" />
        <div v-if="lineCounter && !isOdyssey && !isScroll" class="lyric-counter" aria-hidden="true">
          <span class="counter-current">{{ lineCounter.current }}</span>
          <span class="counter-rule"></span>
          <span>{{ lineCounter.total }}</span>
        </div>

        <Transition name="lyric-feedback" @before-enter="$event.inert = false; $event.removeAttribute('aria-hidden')" @before-leave="$event.inert = true; $event.setAttribute('aria-hidden', 'true')"><button v-if="browsePosition != null" type="button" class="return-current-lyric" @click="returnToCurrentLyric">回到当前歌词</button></Transition>
        <AppNotice :message="copyFeedback" :revision="copyRequestId" title="复制歌词"
          :type="copyFeedback.includes('失败') ? 'error' : copyFeedback.includes('正在') ? 'info' : 'success'"
          :duration="copyFeedback.includes('正在') || copyFeedback.includes('失败') ? 0 : 4500" />
      </section>

      <!-- 底部控制台 -->
      <footer v-if="showPlaybackControls" class="theater-chrome theater-bottom">
        <div class="progress-block">
          <span class="progress-time">{{ formatTime(displayPlayTime) }}</span>
          <div class="progress-rail">
            <AnimatedSlider
              class="lyric-progress"
              variant="seek"
              :max="duration > 0 ? duration : 0"
              step="0.1"
              :model-value="displayPlayTime"
              :disabled="!seekEnabled || !Number.isFinite(duration) || duration <= 0"
              aria-label="歌曲进度"
              :aria-valuetext="`${formatTime(displayPlayTime)} / ${formatTime(duration)}`"
              @input="previewSeek"
              @change="commitSeek"
              @pointercancel="cancelSeek"
              @blur="cancelSeek"
              @keydown.esc.stop="handleProgressEscape"
            />
            <div class="progress-marks" aria-hidden="true">
              <span v-for="span in bridgeSpans" :key="span.key" class="progress-bridge" :style="{ left: span.left + '%', width: span.width + '%' }"></span>
              <span v-for="tick in lyricTicks" :key="tick.index" class="progress-tick" :class="{ 'is-past': tick.index <= currentLyricIndex }" :style="{ left: tick.left + '%' }"></span>
            </div>
          </div>
          <span class="progress-time">{{ formatTime(duration) }}</span>
        </div>

        <div class="bottom-left">
          <VolumeControl variant="lyric" :volume="volume" :is-muted="isMuted" :active="visible"
                         @change="$emit('change-volume', $event)" @toggle-mute="$emit('toggle-mute')" />
        </div>

        <div class="playback-controls">
          <button type="button" class="control-btn favorite-btn" :class="{ active: isFavorite }" :disabled="favoritePending" :aria-busy="favoritePending" :aria-pressed="isFavorite" @click="toggleFavorite" :title="isFavorite ? '取消收藏' : '收藏'" :aria-label="isFavorite ? '取消收藏' : '收藏'">
            <svg viewBox="0 0 1024 1024" width="19" height="19" fill="currentColor">
              <path d="M923 283.6a260.04 260.04 0 00-56.9-82.8 264.4 264.4 0 00-84-55.5A265.34 265.34 0 00679.7 125c-49.3 0-97.4 13.5-139.2 39-10 6.1-19.5 12.8-28.5 20.1-9-7.3-18.5-14-28.5-20.1-41.8-25.5-89.9-39-139.2-39-35.5 0-69.9 6.8-102.4 20.3-31.4 13-59.7 31.7-84 55.5a258.44 258.44 0 00-56.9 82.8c-13.9 32.3-21 66.6-21 101.9 0 33.3 6.8 68 20.3 103.3 11.3 29.5 27.5 60.1 48.2 91 32.8 48.9 77.9 99.9 133.9 151.6 92.8 85.7 184.7 144.9 188.6 147.3l23.7 15.2c10.5 6.7 24 6.7 34.5 0l23.7-15.2c3.9-2.5 95.7-61.6 188.6-147.3 56-51.7 101.1-102.7 133.9-151.6 20.7-30.9 37-61.5 48.2-91 13.5-35.3 20.3-70 20.3-103.3.1-35.3-7-69.6-20.9-101.9z"/>
            </svg>
          </button>
          <button type="button" class="control-btn" @click="playPrevious" title="上一首" aria-label="上一首">
            <svg viewBox="0 0 1024 1024" width="22" height="22" fill="currentColor">
              <path d="M272.9 512l265.4-339.1c4.1-5.2.4-12.9-6.3-12.9h-77.3c-4.9 0-9.6 2.3-12.6 6.1L186.8 492.3a31.99 31.99 0 000 39.5l255.3 326.1c3 3.9 7.7 6.1 12.6 6.1H532c6.7 0 10.4-7.7 6.3-12.9L272.9 512zm304 0l265.4-339.1c4.1-5.2.4-12.9-6.3-12.9h-77.3c-4.9 0-9.6 2.3-12.6 6.1L490.8 492.3a31.99 31.99 0 000 39.5l255.3 326.1c3 3.9 7.7 6.1 12.6 6.1H836c6.7 0 10.4-7.7 6.3-12.9L576.9 512z"/>
            </svg>
          </button>
          <button type="button" class="control-btn play-btn" @click="togglePlayPause" :title="isPlaying ? '暂停' : '播放'" :aria-label="isPlaying ? '暂停' : '播放'">
            <span class="control-state-stage" aria-hidden="true"><Transition name="control-state"><span :key="isPlaying" class="control-state-icon"><svg v-if="isPlaying" viewBox="0 0 1024 1024" width="28" height="28" fill="currentColor">
              <path d="M304 176h80v672h-80zm336 0h80v672h-80z"/>
            </svg>
            <svg v-else viewBox="0 0 1024 1024" width="30" height="30" fill="currentColor">
              <path d="M719.4 499.1l-296.1-215A15.9 15.9 0 00398 297v430c0 13.1 14.8 20.5 25.3 12.9l296.1-215a15.9 15.9 0 000-25.8z"/>
            </svg></span></Transition></span>
          </button>
          <button type="button" class="control-btn" @click="playNext" title="下一首" aria-label="下一首">
            <svg viewBox="0 0 1024 1024" width="22" height="22" fill="currentColor">
              <path d="M751.1 512L485.7 172.9c-4.1-5.2-.4-12.9 6.3-12.9h77.3c4.9 0 9.6 2.3 12.6 6.1l255.3 326.1c9.4 12.1 9.4 29.4 0 41.5L581.9 859.8c-3 3.9-7.7 6.1-12.6 6.1H492c-6.7 0-10.4-7.7-6.3-12.9L751.1 512zm-304 0L181.7 172.9c-4.1-5.2-.4-12.9 6.3-12.9h77.3c4.9 0 9.6 2.3 12.6 6.1l255.3 326.1c9.4 12.1 9.4 29.4 0 41.5L277.9 859.8c-3 3.9-7.7 6.1-12.6 6.1H188c-6.7 0-10.4-7.7-6.3-12.9L447.1 512z"/>
            </svg>
          </button>
          <button type="button" class="control-btn mode-btn" @click="togglePlayMode" :title="playModeText" :aria-label="playModeText">
            <span class="control-state-stage" aria-hidden="true"><Transition name="control-state"><span :key="playMode" class="mode-icon control-state-icon" :style="playModeIconStyle" aria-hidden="true"></span></Transition></span>
          </button>
        </div>

        <div class="lyric-tools">
          <div ref="qualityControl" class="lyric-quality" @focusout="handleQualityFocusout" @keydown.stop>
            <button ref="qualityTrigger" type="button" class="lyric-tool quality-trigger"
                    :disabled="!qualitySwitchAvailable"
                    :class="{ 'is-open': qualityMenuOpen, 'is-switching': qualitySwitching }"
                    aria-haspopup="menu" :aria-expanded="qualityMenuOpen"
                    :aria-label="`音质偏好：${selectedQuality.label}，${qualityStatus}`"
                    :title="`音质偏好：${selectedQuality.label}；${qualityStatus}`"
                    @click="toggleQualityMenu" @keydown.down.prevent="openQualityMenu"
                    @keydown.esc.stop.prevent="closeQualityMenu(true)">
              <span class="quality-trigger-label">音质</span>
              <span class="quality-trigger-value">{{ qualityBadge }}</span>
              <span class="quality-chevron" aria-hidden="true"></span>
            </button>
            <Transition name="quality-menu" @before-enter="$event.inert = false; $event.removeAttribute('aria-hidden')" @before-leave="retireTrackLayer"><div v-if="qualityMenuOpen" ref="qualityMenu" class="lyric-quality-menu" role="menu" aria-label="音质偏好"
                 :style="{ '--quality-menu-x': qualityMenuPosition.x + 'px', '--quality-menu-y': qualityMenuPosition.y + 'px' }"
                 @keydown="handleQualityMenuKeydown">
              <div class="quality-menu-heading"><span>音质偏好</span><span>后续歌曲沿用</span></div>
              <button v-for="option in qualityOptions" :key="option.value" type="button"
                      class="quality-option" role="menuitemradio" :aria-checked="qualityPreference === option.value"
                      :data-quality="option.value" @click="selectQuality(option.value)">
                <span class="quality-option-name">{{ option.name || option.label }}</span>
                <span v-if="option.detail" class="quality-option-detail">{{ option.detail }}</span>
                <span class="quality-option-check" aria-hidden="true"></span>
              </button>
              <div class="quality-menu-status" role="status" :class="{ 'is-switching': qualitySwitching }">{{ qualityStatus }}</div>
              <p class="quality-menu-note">可用音质取决于歌曲与账号权限</p>
            </div></Transition>
          </div>
          <button
            type="button"
            v-if="hasTranslation"
            class="lyric-tool translation-btn"
            :class="{ active: showTranslation }"
            @click="toggleTranslation"
            :title="showTranslation ? '隐藏翻译' : '显示翻译'"
            :aria-label="showTranslation ? '隐藏翻译' : '显示翻译'"
            :aria-pressed="showTranslation"
          >
            <span>译</span>
            <span class="translation-indicator" aria-hidden="true"></span>
          </button>
          <LibraryActions :song="song" more-only />
        </div>
      </footer>

      <AppNotice :message="qualityMessage" type="error" title="音质切换" :busy="qualitySwitching"
        :actions="[{ label: qualitySwitching ? '切换中…' : '重试', run: () => $emit('retry-quality') }]" />
      <AppNotice :message="translationMessage" type="error" title="歌词翻译偏好"
        :actions="[{ label: '重试', run: saveTranslationPreference }]" />
    </div>
    <ContextMenu :visible="lyricMenuVisible" :position="lyricMenuPosition" :items="lyricMenuItems" @close="closeLyricMenu" />
  </div>
</template>

<script src="./TheaterLyricView.js"></script>

<style src="./styles/TheaterLyricView.css" scoped></style>
<style src="./styles/Odyssey.css" scoped></style>
<style src="./styles/Scroll.css" scoped></style>
