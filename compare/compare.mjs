const $=id=>document.getElementById(id)
const url=new URL(location.href)
const zh=url.searchParams.get('lang')==='zh'
const tr=(en,cn)=>zh?cn:en
const scenes=[
 ['pour','?ids=pour',tr('Pour','倒水'),tr('8.80 s · 75.67 mL','8.80 秒 · 75.67 mL'),tr('Look at the stream where it crosses the near rim. Follow the reflection along the wall of the glass, then compare the shadow of the raised arm.','沿着水流看它与杯口交叠的地方，再看杯壁上的反光和机械臂投在桌上的影子。')],
 ['side','?ids=pour',tr('Waterline','水位'),tr('12.42 s · 125.68 mL','12.42 秒 · 125.68 mL'),tr('The receiver is tapered. Look at the height of the waterline from the side, then compare the highlights along the lip and the base.','从侧面判断水位高度。对比杯口和杯底的亮边，看看哪一版更容易分辨水面。')],
 ['repair','?ids=gpu-insert',tr('Assembly','装配'),tr('Card and connector','显卡与插槽'),tr('Compare the dark edge of the card with the blue worktop. Look for a thin contact shadow at the base and a broader one under the arm.','观察黑色卡边与蓝色工作台的分界。比较底座接触桌面时的窄阴影，以及悬空机械臂较宽的阴影。')],
 ['dex5','service/desktop.html?robot=panda&hand=dex5',tr('Five fingers','五指抓取'),tr('Dex5-1 · Test grasp','Dex5-1 · 试件抓取'),tr('Look at the white finger joints and the dark pads against the package. Does the outline still read clearly where two fingers overlap?','注意白色指节和贴在试件上的深色指垫。两根手指重叠的地方，还能看清各自的轮廓吗？')]
]
if(zh){
 document.documentElement.lang='zh-CN'
 document.title='robo-panda · 仿真画面对比'
 for(const [id,label] of Object.entries({film:'短片',tasks:'任务库',lang:'English',left:'旧版',right:'新版',title:'同机位看光影变化',hint:'左右拖动分界线，或用方向键对比。',open:'进入练习 ↗',method:'比较方法',early:'旧版记录',late:'新版记录',source:'两张图来自浏览器实录，使用相同的演示动作、机位和仿真步数。盲测保留旧版光照。'}))$(id).textContent=label
 $('split').setAttribute('aria-label','旧版画面占比')
 $('buttons').setAttribute('aria-label','场景')
 for(const a of document.querySelectorAll('a[href*="lang=en"]'))a.href=a.href.replace('lang=en','lang=zh')
}
$('lang').onclick=()=>{
 url.searchParams.set('lang',zh?'en':'zh')
 location.assign(url)
}
const slider=$('split')
function update(){
 const ratio=Number(slider.value)
 $('stage').style.setProperty('--split',ratio+'%')
 $('left').hidden=ratio<22
 $('right').hidden=ratio>78
 slider.setAttribute('aria-valuetext',tr(ratio+'% classic', '旧版占 '+ratio+'%'))
}
slider.oninput=update
update()
let ticket=0
async function show(i){
 const token=++ticket
 const [key,path,label,title,desc]=scenes[i]
 $('count').textContent='0'+(i+1)+' / 0'+scenes.length
 $('topic').textContent=title
 $('desc').textContent=desc
 $('open').href='../workshop/'+path+'&lang='+(zh?'zh':'en')
 for(const [j,b] of [...$('buttons').children].entries())b.setAttribute('aria-pressed',i===j)
 $('stage').classList.add('busy')
 $('status').textContent=tr('Loading…','正在加载…')
 try{
  const images=await Promise.all(['classic','daylight'].map(async name=>{
   const image=new Image()
   image.src=key+'-'+name+'.jpg'
   await image.decode()
   return image
  }))
  if(token!==ticket)return
  for(const [j,id] of ['before','after'].entries()){
   images[j].id=id
   images[j].alt=label+' · '+$(j?'right':'left').textContent
   $(id).replaceWith(images[j])
  }
  $('stage').classList.remove('busy')
  url.searchParams.set('scene',key)
  history.replaceState(null,'',url)
 }catch{
  if(token===ticket)$('status').textContent=tr('Select the scene to retry.','点场景重试。')
 }
}
for(const [i,scene] of scenes.entries()){
 const button=document.createElement('button')
 button.type='button'
 button.textContent=scene[2]
 button.onclick=()=>show(i)
 $('buttons').append(button)
}
show(Math.max(0,scenes.findIndex(item=>item[0]===url.searchParams.get('scene'))))
