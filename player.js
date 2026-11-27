/**
 * 思图佳安全学院 · 单全局 Audio 实例与时间轴同步播放器 (`v3/player.js`)
 *
 * 严格遵循第 03、04、05、12 章控制铁律：
 * 1. 全局唯一 Audio 实例 (`globalAudio`) 作为唯一正式播放时间基准；
 * 2. 暂停时音频、字幕与教学动画同时静止；继续时从原时间点恢复；拖动进度条按目标时间即时重算动画与字幕状态；
 * 3. 快速切段、重播时递增任务序号 `playTaskToken`，彻底阻断异步串段；
 * 4. 快捷键：空格（播放/暂停）、左右方向键（上一段/下一段）、F（全屏切换），避让输入控件与组合键。
 */

(function () {
  'use strict';

  var course = window.COURSE_V3;
  var timeline = window.COURSE_TIMELINE_V3;
  var lawData = window.PIPL_LAW_DATA;
  var SceneRenderer = window.SceneRendererV3;

  // 全局唯一 Audio 实例（第 12 章）
  var globalAudio = new Audio();
  globalAudio.preload = 'auto';
  window.__COURSE_AUDIO_SINGLETON__ = globalAudio;

  var currentSilentBlobUrl = null;
  var playTaskToken = 0;
  var currentSegIdx = 0;
  var playMode = 'continuous'; // 'continuous' | 'single'
  var subtitlesEnabled = true;
  var isScrubbing = false;
  var idleHideTimer = null;
  var lawFilterScope = 'current'; // 'current' | 'all'

  // DOM Elements
  var stage1920 = document.getElementById('stage-1920');
  var homeScreen = document.getElementById('home-screen');
  var lessonScreen = document.getElementById('lesson-screen');
  var btnStartCourse = document.getElementById('btn-start-course');

  var lessonTitle = document.getElementById('lesson-title');
  var takeawayBand = document.getElementById('takeaway-band');
  var lessonTakeaway = document.getElementById('lesson-takeaway');
  var sceneCanvas = document.getElementById('scene-canvas');
  var audioErrorBanner = document.getElementById('audio-error-banner');
  var stageCoachAnchor = document.getElementById('stage-coach-anchor');
  var expectingFormalAudio = false;
  var currentFormalAudioPath = '';
  var subtitleSafeZone = document.getElementById('subtitle-safe-zone');
  var subtitleLine = document.getElementById('subtitle-line');

  var controlDock = document.getElementById('control-dock');
  var progressSlider = document.getElementById('progress-slider');
  var timeRemaining = document.getElementById('time-remaining');
  var btnPrev = document.getElementById('btn-prev');
  var btnPlayPause = document.getElementById('btn-play-pause');
  var btnNext = document.getElementById('btn-next');
  var btnReplay = document.getElementById('btn-replay');
  var btnPlayMode = document.getElementById('btn-play-mode');
  var btnSubtitleToggle = document.getElementById('btn-subtitle-toggle');
  var btnMute = document.getElementById('btn-mute');
  var volumeSlider = document.getElementById('volume-slider');
  var btnFullscreen = document.getElementById('btn-fullscreen');

  var btnOpenChapters = document.getElementById('btn-open-chapters');
  var btnCloseChapters = document.getElementById('btn-close-chapters');
  var chapterDrawer = document.getElementById('chapter-drawer');
  var chapterListBody = document.getElementById('chapter-list-body');

  var btnOpenLaw = document.getElementById('btn-open-law');
  var btnCloseLaw = document.getElementById('btn-close-law');
  var lawDrawer = document.getElementById('law-drawer');
  var lawSearchInput = document.getElementById('law-search-input');
  var btnFilterCurrentLaw = document.getElementById('btn-filter-current-law');
  var btnFilterAllLaw = document.getElementById('btn-filter-all-law');
  var lawListBody = document.getElementById('law-list-body');

  /* 1. 1920×1080 逻辑画布等比居中缩放（适配投影仪及 Windows 100%/125%/150% DPI） */
  function fitStageToViewport() {
    var vw = window.innerWidth || 1920;
    var vh = window.innerHeight || 1080;
    var scale = Math.min(vw / 1920, vh / 1080);
    stage1920.style.transform = 'translate(-50%, -50%) scale(' + scale.toFixed(5) + ')';
  }
  window.addEventListener('resize', fitStageToViewport);
  fitStageToViewport();

  /* 2. 生成指定时长的轻量内存静音 WAV Blob（仅在尚未合成正式配音的预览态喂给同一全局 Audio 实例） */
  function createSilentWavBlobUrl(durationSec) {
    if (currentSilentBlobUrl) {
      URL.revokeObjectURL(currentSilentBlobUrl);
      currentSilentBlobUrl = null;
    }
    var sampleRate = 4000; // 4kHz 8-bit mono keeps 90s buffer tiny (~360KB in memory)
    var numSamples = Math.max(400, Math.round(durationSec * sampleRate));
    var buffer = new ArrayBuffer(44 + numSamples);
    var view = new DataView(buffer);

    function writeAscii(offset, str) {
      for (var i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    }

    writeAscii(0, 'RIFF');
    view.setUint32(4, 36 + numSamples, true);
    writeAscii(8, 'WAVE');
    writeAscii(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    writeAscii(36, 'data');
    view.setUint32(40, numSamples, true);
    new Uint8Array(buffer, 44).fill(128); // Unsigned 8-bit PCM silence = 128

    var blob = new Blob([buffer], { type: 'audio/wav' });
    currentSilentBlobUrl = URL.createObjectURL(blob);
    return currentSilentBlobUrl;
  }

  function formatMmSs(totalSeconds) {
    var sec = Math.max(0, Math.ceil(totalSeconds));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s));
  }

  function getSegmentTimeline(seg) {
    return (
      (timeline && timeline.segments && timeline.segments[seg.id]) || {
        audioFile: null,
        durationSec: seg.defaultDurationSec,
        isFormalAzureAudio: false,
        cues: seg.defaultCues,
      }
    );
  }

  function computeCourseRemainingSec(segIdx, segElapsedSec) {
    var rem = 0;
    for (var i = segIdx; i < course.segments.length; i++) {
      var dur = getSegmentTimeline(course.segments[i]).durationSec;
      if (i === segIdx) {
        rem += Math.max(0, dur - segElapsedSec);
      } else {
        rem += dur;
      }
    }
    return rem;
  }

  /* 3. 根据当前 Audio 实际播放时间同步字幕、动画与进度条 */
  function syncFrameAtTime(currentTimeSec) {
    var seg = course.segments[currentSegIdx];
    if (!seg) return;
    var tl = getSegmentTimeline(seg);
    var dur = Math.max(0.5, globalAudio.duration && isFinite(globalAudio.duration) ? globalAudio.duration : tl.durationSec);
    var clampedT = Math.max(0, Math.min(currentTimeSec, dur));

    // 查找当前时刻对应的双行安全字幕、所属自然段序号及最近分句文本
    var cues = tl.cues || seg.defaultCues || [];
    var activeText = '';
    var lastReachedCueText = '';
    var activeParaIdx = 0;
    for (var i = 0; i < cues.length; i++) {
      if (clampedT >= cues[i].start) {
        activeParaIdx = typeof cues[i].paragraphIndex === 'number' ? cues[i].paragraphIndex : 0;
        lastReachedCueText = cues[i].text || '';
      }
      if (clampedT >= cues[i].start && clampedT <= cues[i].end + 0.12) {
        activeText = cues[i].text;
        lastReachedCueText = cues[i].text || lastReachedCueText;
        activeParaIdx = typeof cues[i].paragraphIndex === 'number' ? cues[i].paragraphIndex : activeParaIdx;
        break;
      }
    }
    if (subtitleLine.textContent !== activeText) {
      subtitleLine.textContent = activeText;
    }

    // 同步动画帧状态（纯函数按时间、自然段与当前分句精确计算）
    SceneRenderer.render(sceneCanvas, seg, clampedT, dur, activeParaIdx, activeText || lastReachedCueText);

    // 同步进度条与全课程剩余时间
    if (!isScrubbing) {
      progressSlider.value = String(Math.round((clampedT / dur) * 1000));
    }
    var remCourseSec = computeCourseRemainingSec(currentSegIdx, clampedT);
    timeRemaining.textContent = '剩余 ' + formatMmSs(remCourseSec);
  }

  /* 4. 控制栏显隐策略（暂停或有焦点时常驻；连续播放静置后自动隐去） */
  function showControlsTemporarily() {
    controlDock.classList.add('controls-visible');
    if (idleHideTimer) {
      clearTimeout(idleHideTimer);
      idleHideTimer = null;
    }
    if (!globalAudio.paused) {
      idleHideTimer = setTimeout(function () {
        if (!globalAudio.paused && !controlDock.contains(document.activeElement)) {
          controlDock.classList.remove('controls-visible');
        }
      }, 2800);
    }
  }

  function updatePlayUiState() {
    var playing = !globalAudio.paused && !globalAudio.ended;
    btnPlayPause.textContent = playing ? '暂停' : globalAudio.currentTime > 0.05 && !globalAudio.ended ? '继续' : '播放';
    stageCoachAnchor.setAttribute('data-playing', playing ? 'true' : 'false');
    if (!playing) {
      controlDock.classList.add('controls-visible');
    } else {
      showControlsTemporarily();
    }
  }

  /* 5. 加载并播放指定片段（严格防串段） */
  function loadSegment(index, autoPlay) {
    if (index < 0 || index >= course.segments.length) return;
    var myToken = ++playTaskToken;
    globalAudio.pause();

    currentSegIdx = index;
    var seg = course.segments[currentSegIdx];
    var tl = getSegmentTimeline(seg);

    // 更新标题、核心结论显隐与公仔锚位（办公室全景 12–14 隐藏右侧公仔；第 16 节隐藏重复结论条）
    lessonTitle.textContent = seg.title;
    lessonTakeaway.textContent = seg.takeaway;
    takeawayBand.hidden = Boolean(seg.hideTakeaway);
    stageCoachAnchor.setAttribute('data-layout', seg.coachLayout || 'side');
    sceneCanvas.removeAttribute('data-render-sig');

    btnPrev.disabled = currentSegIdx === 0;
    btnNext.disabled = currentSegIdx === course.segments.length - 1;

    highlightActiveChapterItem();
    if (!lawDrawer.hidden && lawFilterScope === 'current') {
      renderLawList();
    }

    if (audioErrorBanner) {
      audioErrorBanner.hidden = true;
      audioErrorBanner.textContent = '';
    }

    if (tl.audioFile && tl.isFormalAzureAudio) {
      expectingFormalAudio = true;
      currentFormalAudioPath = tl.audioFile;
      globalAudio.src = tl.audioFile;
    } else {
      expectingFormalAudio = false;
      currentFormalAudioPath = '';
      globalAudio.src = createSilentWavBlobUrl(tl.durationSec);
    }
    globalAudio.load();

    syncFrameAtTime(0);
    updatePlayUiState();

    if (autoPlay) {
      var playPromise = globalAudio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(function () {
            if (myToken !== playTaskToken) {
              return;
            }
            updatePlayUiState();
          })
          .catch(function (err) {
            if (myToken !== playTaskToken) {
              return;
            }
            if (expectingFormalAudio && globalAudio.error && audioErrorBanner) {
              audioErrorBanner.textContent =
                '正式配音音频加载失败（' + currentFormalAudioPath + '），请检查音频文件是否存在或格式有效。';
              audioErrorBanner.hidden = false;
            } else if (err && err.name === 'NotSupportedError' && expectingFormalAudio && audioErrorBanner) {
              audioErrorBanner.textContent =
                '正式配音音频无法播放（' + currentFormalAudioPath + '），请检查音频文件是否完整。';
              audioErrorBanner.hidden = false;
            }
            updatePlayUiState();
          });
      }
    }
  }

  globalAudio.addEventListener('error', function () {
    if (lessonScreen.hidden) return;
    if (expectingFormalAudio && audioErrorBanner) {
      audioErrorBanner.textContent =
        '正式配音音频加载失败（' + currentFormalAudioPath + '），请检查 v3/audio/ 目录音频文件是否完整。';
      audioErrorBanner.hidden = false;
    }
    updatePlayUiState();
  });

  globalAudio.addEventListener('timeupdate', function () {
    syncFrameAtTime(globalAudio.currentTime || 0);
  });

  globalAudio.addEventListener('play', updatePlayUiState);
  globalAudio.addEventListener('pause', updatePlayUiState);

  globalAudio.addEventListener('ended', function () {
    updatePlayUiState();
    if (playMode === 'continuous' && currentSegIdx < course.segments.length - 1) {
      loadSegment(currentSegIdx + 1, true);
    }
  });

  // 平滑动画帧轮询当前音频时钟（不推动时间，仅读取 globalAudio.currentTime）
  function animationLoop() {
    if (!lessonScreen.hidden && !globalAudio.paused) {
      syncFrameAtTime(globalAudio.currentTime || 0);
    }
    requestAnimationFrame(animationLoop);
  }
  requestAnimationFrame(animationLoop);

  /* 6. 按钮与进度拖动绑定 */
  btnStartCourse.addEventListener('click', function () {
    homeScreen.hidden = true;
    homeScreen.classList.remove('active');
    lessonScreen.hidden = false;
    lessonScreen.classList.add('active');
    loadSegment(0, true);
  });

  function togglePlayPause() {
    if (lessonScreen.hidden) return;
    if (globalAudio.paused || globalAudio.ended) {
      if (globalAudio.ended) {
        globalAudio.currentTime = 0;
      }
      globalAudio.play().catch(function () {
        updatePlayUiState();
      });
    } else {
      globalAudio.pause();
    }
  }

  btnPlayPause.addEventListener('click', togglePlayPause);

  btnPrev.addEventListener('click', function () {
    if (currentSegIdx > 0) {
      loadSegment(currentSegIdx - 1, true);
    }
  });

  btnNext.addEventListener('click', function () {
    if (currentSegIdx < course.segments.length - 1) {
      loadSegment(currentSegIdx + 1, true);
    }
  });

  btnReplay.addEventListener('click', function () {
    loadSegment(currentSegIdx, true);
  });

  btnPlayMode.addEventListener('click', function () {
    playMode = playMode === 'continuous' ? 'single' : 'continuous';
    btnPlayMode.setAttribute('data-mode', playMode);
    btnPlayMode.textContent = playMode === 'continuous' ? '连续播放' : '单段播放';
  });

  btnSubtitleToggle.addEventListener('click', function () {
    subtitlesEnabled = !subtitlesEnabled;
    subtitleSafeZone.setAttribute('data-hidden', subtitlesEnabled ? 'false' : 'true');
    btnSubtitleToggle.textContent = subtitlesEnabled ? '字幕：开' : '字幕：关';
  });

  btnMute.addEventListener('click', function () {
    globalAudio.muted = !globalAudio.muted;
    btnMute.textContent = globalAudio.muted ? '取消静音' : '静音';
  });

  volumeSlider.addEventListener('input', function () {
    var vol = Number(volumeSlider.value) / 100;
    globalAudio.volume = Math.max(0, Math.min(1, vol));
    if (vol > 0 && globalAudio.muted) {
      globalAudio.muted = false;
      btnMute.textContent = '静音';
    }
  });

  progressSlider.addEventListener('input', function () {
    isScrubbing = true;
    var seg = course.segments[currentSegIdx];
    var tl = getSegmentTimeline(seg);
    var dur = globalAudio.duration && isFinite(globalAudio.duration) ? globalAudio.duration : tl.durationSec;
    var targetT = (Number(progressSlider.value) / 1000) * dur;
    syncFrameAtTime(targetT);
  });

  progressSlider.addEventListener('change', function () {
    var seg = course.segments[currentSegIdx];
    var tl = getSegmentTimeline(seg);
    var dur = globalAudio.duration && isFinite(globalAudio.duration) ? globalAudio.duration : tl.durationSec;
    var targetT = (Number(progressSlider.value) / 1000) * dur;
    try {
      globalAudio.currentTime = targetT;
    } catch (_e) {
      // ignore if media not seekable yet
    }
    isScrubbing = false;
    syncFrameAtTime(targetT);
  });

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      var rootEl = document.documentElement;
      if (rootEl.requestFullscreen) {
        rootEl.requestFullscreen().catch(function () {});
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  }
  btnFullscreen.addEventListener('click', toggleFullscreen);

  lessonScreen.addEventListener('mousemove', showControlsTemporarily);

  /* 7. 章节目录抽屉与 74 条法条原文抽屉 */
  function buildChapterList() {
    var html = '';
    course.chapters.forEach(function (ch) {
      html += '<div class="chapter-group-block">';
      html += '<div class="chapter-group-title">' + ch.chapterTitle + '</div>';
      ch.segmentIds.forEach(function (sid) {
        var idx = course.segments.findIndex(function (s) {
          return s.id === sid;
        });
        var seg = course.segments[idx];
        var dur = getSegmentTimeline(seg).durationSec;
        html +=
          '<button type="button" class="seg-jump-btn" data-seg-idx="' +
          idx +
          '">' +
          '<span>' +
          seg.num +
          '　' +
          seg.title +
          '</span>' +
          '<span>' +
          formatMmSs(dur) +
          '</span>' +
          '</button>';
      });
      html += '</div>';
    });
    chapterListBody.innerHTML = html;

    var btns = chapterListBody.querySelectorAll('.seg-jump-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (e) {
        var idx = Number(e.currentTarget.getAttribute('data-seg-idx'));
        chapterDrawer.hidden = true;
        btnOpenChapters.setAttribute('aria-expanded', 'false');
        loadSegment(idx, true);
      });
    }
  }

  function highlightActiveChapterItem() {
    var btns = chapterListBody.querySelectorAll('.seg-jump-btn');
    for (var i = 0; i < btns.length; i++) {
      var idx = Number(btns[i].getAttribute('data-seg-idx'));
      if (idx === currentSegIdx) {
        btns[i].classList.add('current');
      } else {
        btns[i].classList.remove('current');
      }
    }
  }

  btnOpenChapters.addEventListener('click', function () {
    lawDrawer.hidden = true;
    chapterDrawer.hidden = !chapterDrawer.hidden;
    btnOpenChapters.setAttribute('aria-expanded', String(!chapterDrawer.hidden));
  });

  btnCloseChapters.addEventListener('click', function () {
    chapterDrawer.hidden = true;
    btnOpenChapters.setAttribute('aria-expanded', 'false');
  });

  function renderLawList() {
    var q = (lawSearchInput.value || '').trim();
    var seg = course.segments[currentSegIdx] || course.segments[0];
    var relSet = {};
    (seg.lawArticles || []).forEach(function (n) {
      relSet[n] = true;
    });

    var list = (lawData.articles || []).filter(function (a) {
      if (q) {
        return (
          String(a.id) === q ||
          a.label.indexOf(q) >= 0 ||
          a.text.indexOf(q) >= 0 ||
          a.chapter.indexOf(q) >= 0
        );
      }
      if (lawFilterScope === 'current') {
        return Boolean(relSet[a.id]);
      }
      return true;
    });

    lawListBody.innerHTML = list
      .map(function (a) {
        return (
          '<article class="law-article-card">' +
          '<div class="law-article-head">' +
          a.label +
          '（' +
          a.chapter +
          '）</div>' +
          '<div class="law-article-text">' +
          a.text +
          '</div>' +
          '</article>'
        );
      })
      .join('');
  }

  btnOpenLaw.addEventListener('click', function () {
    chapterDrawer.hidden = true;
    lawDrawer.hidden = !lawDrawer.hidden;
    btnOpenLaw.setAttribute('aria-expanded', String(!lawDrawer.hidden));
    if (!lawDrawer.hidden) {
      renderLawList();
    }
  });

  btnCloseLaw.addEventListener('click', function () {
    lawDrawer.hidden = true;
    btnOpenLaw.setAttribute('aria-expanded', 'false');
  });

  lawSearchInput.addEventListener('input', renderLawList);

  btnFilterCurrentLaw.addEventListener('click', function () {
    lawFilterScope = 'current';
    btnFilterCurrentLaw.classList.add('active');
    btnFilterAllLaw.classList.remove('active');
    renderLawList();
  });

  btnFilterAllLaw.addEventListener('click', function () {
    lawFilterScope = 'all';
    btnFilterAllLaw.classList.add('active');
    btnFilterCurrentLaw.classList.remove('active');
    renderLawList();
  });

  /* 8. 全局键盘快捷键（避开输入框、滑块焦点与系统修饰键） */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    var tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.code === 'Space') {
      if (tag === 'BUTTON') return; // 保留按钮原生空格激活行为，不重复触发
      if (!lessonScreen.hidden) {
        e.preventDefault();
        togglePlayPause();
      }
    } else if (e.code === 'ArrowLeft') {
      if (!lessonScreen.hidden && currentSegIdx > 0) {
        e.preventDefault();
        loadSegment(currentSegIdx - 1, true);
      }
    } else if (e.code === 'ArrowRight') {
      if (!lessonScreen.hidden && currentSegIdx < course.segments.length - 1) {
        e.preventDefault();
        loadSegment(currentSegIdx + 1, true);
      }
    } else if (e.code === 'KeyF') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.code === 'Escape') {
      chapterDrawer.hidden = true;
      lawDrawer.hidden = true;
    }
  });

  buildChapterList();
})();
