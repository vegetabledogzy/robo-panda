// The three browser views use the same URL and the browser's normal HTTP cache.
// Content-Length can be missing or describe a compressed response.
export async function loadSimulator(progress) {
  const response = await fetch(new URL('../sim.html', import.meta.url), {mode:'same-origin'});
  if (!response.ok) throw Error('HTTP ' + response.status);
  if (!progress || !response.body) return response.text();
  const length = response.headers.get('content-encoding') ? 0 : Number(response.headers.get('content-length'));
  const reader = response.body.getReader(), decoder = new TextDecoder(), parts = [];
  let received = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    received += value.byteLength;
    parts.push(decoder.decode(value, {stream:true}));
    progress(received, length);
  }
  parts.push(decoder.decode());
  return parts.join('');
}

export async function scenePage(status, bar, zh, prepared) {
  const mb = bytes => (bytes / 1e6).toFixed(1);
  const html = prepared ?? await loadSimulator((bytes, total) => {
    const known = total >= bytes;
    if (known) {
      bar.max = total;
      bar.value = bytes;
    } else bar.removeAttribute('value');
    status.textContent = (zh ? '加载仿真文件' : 'Loading MuJoCo') + '　' +
      mb(bytes) + (known ? ' / ' + mb(total) : '') + ' MB';
  });
  status.textContent = zh ? '正在准备场景…' : 'Preparing the scene…';
  const page = new DOMParser().parseFromString(html, 'text/html');
  const style = page.createElement('style');
  // Stack controls under the scene in narrow browser panes. Keep wrist views
  // aligned with the shared WebGL canvas as the document scrolls.
  style.textContent = `
    #panel{overflow-y:auto}
    @media(max-width:590px){
      html body main,html[lang=en] body.blind main,html body.blind main{
        height:auto;grid-template-columns:minmax(0,1fr);
        grid-template-rows:clamp(270px,40svh,380px) auto
      }
      html body #panel,html body #edit{overflow:clip;min-width:0;padding:12px;gap:8px}
      html body #panel .eye{height:100px}
      html body header{padding-inline:6px;gap:4px}
      header .brand{display:none}
      header .row,#report .row{flex-wrap:wrap;justify-content:center}
      #report{padding:16px}
      #report .row{gap:10px}
      html body #roundTools button,html body header button{padding:7px 5px;font-size:12px}
      #views{top:6px;right:6px}
      #rise{top:57%;gap:12px;padding:10px 0}
      #vert{height:clamp(120px,19svh,190px)}
      .state:has(#panelSwitch:not([hidden])){top:6px;left:5px}
      #panelSwitch button,#views button{font-size:12px;padding:6px}
      .guide{display:none}
    }`;
  page.head.append(style);
  return page;
}
