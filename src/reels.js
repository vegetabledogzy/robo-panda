// Practice recordings stay in the lobby. Never include a demo ID in a blind link.
(() => {
  const root = document.getElementById('watch');
  const video = root.querySelector('video');
  const list = root.querySelector('.reel-list');
  const cuts = root.querySelectorAll('[data-cut]');
  const caption = root.querySelector('#reel-caption');
  let practice = root.querySelector('#reel-practice');
  const recordings = [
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
  let current = recordings.find(item => item.id === query.get('demo')) || recordings[0];
  let cut = query.get('cut') === 'full' ? 'full' : 'clip';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canPreview = () => !reduced.matches && !navigator.connection?.saveData;
  let preview = canPreview() && cut === 'clip' && !query.has('demo');
  let suspended = false;
  let visible = false;

  function play() {
    video.play().catch(() => {}); // Native controls remain available if autoplay is blocked.
  }
  function select(item, edition, byUser = false) {
    if (byUser) {
      preview = false;
      const url = new URL(location.href);
      url.searchParams.set('demo', item.id);
      url.searchParams.set('cut', edition);
      if (url.protocol.startsWith('http')) history.replaceState(null, '', url);
    }
    current = item;
    cut = edition;
    const file = 'media/agent/' + item.id;
    video.poster = file + '.jpg';
    video.src = file + (cut === 'full' ? '-full' : '') + '.mp4';
    video.setAttribute('aria-label', item.name + ' · ' + item.goal);
    caption.textContent = item.goal;
    // Give screen readers the new target as well as the new caption.
    const nextPractice = practice.cloneNode(true);
    nextPractice.href = 'sim.html#lang=' + locale + '&practice=1&task=' + item.task;
    nextPractice.setAttribute('aria-label', nextPractice.textContent + ' · ' + item.name);
    practice.replaceWith(nextPractice);
    practice = nextPractice;
    for (const button of cuts) {
      const key = button.dataset.cut;
      button.setAttribute('aria-pressed', String(key === cut));
      button.querySelector('time').textContent = item[key];
    }
    for (const button of list.children) {
      button.setAttribute('aria-pressed', String(button.dataset.recording === item.id));
    }
    suspended = !byUser && canPreview();
    if (byUser || (visible && suspended)) {
      suspended = false;
      play();
    }
  }
  for (const item of recordings) {
    const button = document.createElement('button');
    const image = document.createElement('img');
    image.src = 'media/agent/' + item.id + '-thumb.jpg';
    image.alt = '';
    button.dataset.recording = item.id;
    button.append(image, item.name);
    button.onclick = () => select(item, cut, true);
    list.append(button);
  }
  for (const button of cuts) {
    button.onclick = () => select(current, button.dataset.cut, true);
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
