// Practice recordings stay in the lobby. Never include a demo ID in a blind link.
(() => {
  const root = document.getElementById('watch');
  const video = root.querySelector('video');
  const list = root.querySelector('.reel-list');
  const cuts = root.querySelector('.reel-cuts');
  const caption = root.querySelector('#reel-caption');
  const practice = root.querySelector('#reel-practice');
  const takes = [
    {id:'pipette', name:bi('微量分液','Pipetting'), time:'0:38',
      goal:bi('向 A1、B2、A3 分别注入 10、20、30 μL。','Dispense 10, 20 and 30 μL into A1, B2 and A3.')},
    {id:'jam', name:bi('停机清障','Clear a jam'), time:'0:26',
      goal:bi('等转子停稳，取出卡件，再重新启动。','Wait for the rotor to stop, remove the jam and restart.')},
    {id:'probe', name:bi('沿线巡检','Trace a path'), time:'0:19',
      goal:bi('探针沿折线从 S 走到 E，偏差不超过 3 mm。','Trace S to E. Keep the probe within 3 mm of the path.')},
    {id:'recall', name:bi('记忆按键','Key recall'), time:'0:31',
      goal:bi('记住位置，数字消失后依次按下 1 到 5。','Memorize the layout. Tap 1 through 5 after the digits disappear.')}
  ];
  // Keep shared links to the earlier screen captures playable.
  const archive = [
    {id:'breakfast', task:'breakfast', name:bi('双臂备餐','Breakfast'), clip:'0:27', full:'1:24',
      goal:bi('牛奶和果汁放进篮子，布丁留在原位。','Pack both drinks. Leave the pudding in place.')},
    {id:'bowl', task:'bowl-plate', name:bi('黑碗上盘','Bowl to plate'), clip:'0:17', full:'1:19',
      goal:bi('夹住碗沿，把黑碗放到白盘中央。','Grip the rim and center the bowl on the plate.')},
    {id:'stack', task:'stack-two', name:bi('双块堆叠','Stack blocks'), clip:'0:14', full:'0:52',
      goal:bi('把红块叠在绿块上，松手后保持稳定。','Set the red block on the green one and release.')},
    {id:'lift', task:'lift', name:bi('单块提起','Lift a block'), clip:'0:10', full:'0:59',
      goal:bi('夹紧红块，抬高至少 8 厘米。','Grip the red block and lift it at least 8 cm.')}
  ];
  const query = new URLSearchParams(location.search);
  const legacy = archive.some(item => item.id === query.get('demo'));
  const recordings = legacy ? archive : takes;
  const note = root.querySelector('#reel-note');
  if (legacy) {
    root.classList.add('archive');
    const link = document.createElement('a');
    const target = new URL(location.href);
    target.searchParams.delete('demo');
    target.searchParams.delete('cut');
    target.hash = 'watch';
    link.href = target;
    link.textContent = bi('查看最新实录 →','Latest replays →');
    note.append(link);
  } else {
    cuts.setAttribute('aria-label', bi('播放速度','Playback speed'));
    note.textContent = bi('操作轨迹回放 · 已剪短等待','Input replay · idle time trimmed');
  }
  let current = recordings.find(item => item.id === query.get('demo')) || recordings[0];
  let cut = legacy && query.get('cut') === 'full' ? 'full' : 'clip';
  const speeds = [0.5, 1, 2];
  let speed = speeds.includes(+query.get('speed')) ? +query.get('speed') : 1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canPreview = () => !reduced.matches && !navigator.connection?.saveData;
  let preview = canPreview() && cut === 'clip' && !query.has('demo');
  let suspended = false;
  let visible = false;

  function play() {
    video.play().catch(() => {}); // A manual start is available if autoplay is blocked.
  }
  // Keep controls outside the picture, including when paused on a reading.
  function transport() {
    const stage = root.querySelector('.reel-stage');
    const bar = stage.querySelector('.reel-transport');
    const loading = document.createElement('span');
    loading.className = 'reel-loading';
    loading.textContent = bi('正在缓冲…','Buffering…');
    loading.hidden = true;
    stage.append(loading);
    let pending;
    function clearLoading() {
      clearTimeout(pending);
      loading.hidden = true;
    }
    video.addEventListener('waiting', () => {
      clearLoading();
      pending = setTimeout(() => { loading.hidden = video.paused || video.readyState >= 3; }, 450);
    });
    for (const event of ['playing','canplay','pause','emptied','error']) video.addEventListener(event, clearLoading);
    const toggle = bar.querySelector('.reel-play');
    const full = bar.querySelector('.reel-full');
    const seek = bar.querySelector('input');
    const clock = bar.querySelector('.reel-clock');
    const duration = bar.querySelector('.reel-duration');
    const stamp = n => Math.floor(n/60) + ':' + String(n%60).padStart(2, '0');
    function buttonState() {
      toggle.setAttribute('aria-label', video.paused ? bi('播放','Play') : bi('暂停','Pause'));
      toggle.querySelector('path').setAttribute('d', video.paused ? 'M6 3v18l15-9Z' : 'M5 4h5v16H5zm9 0h5v16h-5z');
    }
    function progress() {
      const ready = Number.isFinite(video.duration) && video.duration > 0;
      seek.disabled = !ready;
      seek.max = ready ? video.duration : 1;
      seek.value = video.currentTime;
      seek.style.setProperty('--progress', (100 * seek.value / seek.max) + '%');
      clock.textContent = stamp(video.ended ? Math.round(video.duration) : Math.floor(video.currentTime));
      duration.textContent = ready ? stamp(Math.round(video.duration)) : current.time;
      seek.setAttribute('aria-valuetext', clock.textContent + ' / ' + duration.textContent);
    }
    function togglePlayback() {
      preview = suspended = false;
      if (video.paused) play();
      else video.pause();
    }
    video.onclick = toggle.onclick = togglePlayback;
    video.onplay = video.onpause = buttonState;
    video.ontimeupdate = video.ondurationchange = video.onemptied = progress;
    seek.setAttribute('aria-label', bi('播放进度','Seek'));
    seek.oninput = () => { video.currentTime = Number(seek.value); progress(); };
    const updateFull = () => {
      full.setAttribute('aria-label', document.fullscreenElement === stage ?
        bi('退出全屏','Exit full screen') : bi('全屏','Full screen'));
    };
    full.hidden = !(document.fullscreenEnabled && stage.requestFullscreen || video.webkitEnterFullscreen);
    full.onclick = () => {
      if (document.fullscreenElement === stage) document.exitFullscreen();
      else if (document.fullscreenEnabled && stage.requestFullscreen) stage.requestFullscreen();
      else video.webkitEnterFullscreen();
    };
    document.addEventListener('fullscreenchange', updateFull);
    stage.onkeydown = e => {
      if (e.target === seek || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (!seek.disabled) video.currentTime += e.key === 'ArrowRight' ? 5 : -5;
      }
    };
    updateFull();
    progress();
    buttonState();
    video.controls = false;
    bar.hidden = false;
  }
  if (!legacy) transport();
  function remember() {
    preview = false;
    const url = new URL(location.href);
    url.searchParams.set('demo', current.id);
    if (legacy) url.searchParams.set('cut', cut);
    else url.searchParams.delete('cut');
    if (!legacy && speed !== 1) url.searchParams.set('speed', speed);
    else url.searchParams.delete('speed');
    url.hash = 'watch';
    if (url.protocol.startsWith('http')) history.replaceState(history.state, '', url);
  }
  function markButtons() {
    for (const button of cuts.children) {
      if (legacy) button.querySelector('time').textContent = current[button.value];
      button.setAttribute('aria-pressed', String(button.value === (legacy ? cut : String(speed))));
    }
  }
  function select(item, edition, byUser = false) {
    current = item;
    cut = edition;
    if (byUser) remember();
    const file = 'media/agent/' + item.id;
    video.poster = file + '.jpg';
    // Choose once per take so rotation or full screen won't reset playback.
    const compact = !legacy && (matchMedia('(max-width: 640px)').matches || navigator.connection?.saveData);
    const suffix = legacy && cut === 'full' ? '-full' : compact ? '-mobile' : '';
    video.src = file + suffix + '.mp4' + (legacy || compact ? '' : '?v=2');
    if (!legacy) {
      root.querySelector('.reel-duration').textContent = item.time;
      video.defaultPlaybackRate = video.playbackRate = speed;
    }
    video.setAttribute('aria-label', item.name + ' · ' + item.goal);
    caption.textContent = item.goal;
    if (legacy) {
      practice.href = 'sim.html#lang=' + locale + '&practice=1&task=' + item.task;
    } else {
      const url = new URL(practice.href);
      url.searchParams.set('lang', locale);
      url.searchParams.set('ids', item.id);
      practice.href = url;
    }
    practice.setAttribute('aria-label', practice.textContent + ' · ' + item.name);
    markButtons();
    for (const button of list.children) {
      button.setAttribute('aria-pressed', String(button.dataset.recording === item.id));
    }
    suspended = !byUser && canPreview();
    if (byUser || (visible && !document.hidden && suspended)) {
      suspended = false;
      play();
    }
  }
  for (const option of legacy ? ['clip','full'] : speeds) {
    const button = document.createElement('button');
    button.value = option;
    if (legacy) {
      button.append(option === 'clip' ? bi('片段','Clip') : bi('全程','Full run'), ' ', document.createElement('time'));
      button.onclick = () => select(current, option, true);
    } else {
      button.textContent = option + '×';
      button.onclick = () => {
        speed = option;
        video.defaultPlaybackRate = video.playbackRate = speed;
        markButtons();
        remember();
      };
    }
    cuts.append(button);
  }
  if (!legacy) video.onratechange = () => {
    speed = video.playbackRate;
    markButtons();
  };
  for (const item of recordings) {
    const button = document.createElement('button');
    const image = document.createElement('img');
    image.src = 'media/agent/' + item.id + '-thumb.jpg';
    image.alt = '';
    button.dataset.recording = item.id;
    const label = document.createElement('span');
    label.textContent = item.name;
    if (item.time) {
      const time = document.createElement('time');
      time.textContent = item.time;
      label.append(time);
    }
    button.append(image, label);
    button.onclick = () => select(item, cut, true);
    list.append(button);
  }
  root.addEventListener('focusin', () => { preview = false; });
  // Only the selected clip is requested. A chosen task or a full run ends on its last frame.
  video.onended = () => {
    if (preview && canPreview()) select(recordings[(recordings.indexOf(current)+1) % recordings.length], 'clip');
  };
  video.onerror = () => {
    caption.textContent = bi('视频加载失败，请重新选择。','Could not load video. Select a clip to retry.');
  };
  function syncPlayback() {
    if (!visible || document.hidden) {
      if (!video.paused) {
        suspended = true;
        video.pause();
      }
    } else if (suspended && canPreview()) {
      suspended = false;
      play();
    }
  }
  select(current, cut);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.35;
      syncPlayback();
    }, {threshold: 0.35}).observe(video);
  } else {
    visible = true;
    syncPlayback();
  }
  document.addEventListener('visibilitychange', syncPlayback);
})();
