// Shared by the offline simulator and the lightweight benchmark launcher.
// Stable array indices 0..3 preserve the previous browser's saved scores.
const suites=['RoboDojo','LIBERO','robosuite','robo-panda'];
const catalog=[];
function addTask(suite,id,title,group,rule,type,extra={}){
 catalog.push({suite,id,title,group,rule,type,...extra});
}
addTask(0,'stack','三色堆叠','层间对齐','底块留在原位，把另外两块按指定顺序叠上去。','classic');
addTask(0,'swap','交换方块','动作时序','借空垫交换红蓝两块。每次提起超过 3 厘米，放稳后按放黄钮一次，共三次。','classic');
addTask(0,'cover','遮挡记忆','空间记忆','从左到右盖住色块，按红、绿、蓝揭杯。杯口向下放远，保持色块原位。','classic');
addTask(0,'tubes','试管入架','精密插入','抓彩色管帽，三支试管分别插到底，松手后保持直立。','classic');
addTask(0,'push-t','推 T 对位','平面推移','合拢夹爪，只能沿桌面推动紫色 T，让位置和方向匹配青色轮廓。','pushT');
addTask(0,'sweep','清扫积木','平面推移','合拢夹爪，把三块小积木沿桌面推入青色区域，不能夹起搬运。','sweep');
addTask(0,'align','积木排队','空间排列','把红、绿、蓝三块积木放到同色标记上，排成一行。','align');
addTask(0,'sort','双色分类','视觉分类','把两块红积木和两块蓝积木分别放入同色托盘。','sort');
addTask(0,'pack','装箱收纳','多步搬运','将黄色圆柱和蓝色方块都夹起，放入同一个灰色箱子里。','pack');
addTask(0,'press','按序确认','动作时序','合拢空爪，依次按下黄、蓝、黄。每次都要完全松开，按错或多按失败。','press');
const pantry=[
 ['soup','浓汤罐','橙色白带','#ff8b35','can'],['cheese','奶酪盒','浅黄蓝带','#ffdf76','box'],
 ['dressing','沙拉酱','绿色白盖','#5bcc63','bottle'],['bbq','烧烤酱','深棕黄盖','#904132','bottle'],
 ['ketchup','番茄酱','红色白盖','#e74544','bottle'],['tomato','番茄罐','红色黄带','#f05045','can'],
 ['butter','黄油盒','金黄红带','#f7af24','box'],['milk','牛奶盒','蓝色白带','#2e95ef','carton'],
 ['pudding','布丁杯','紫色白带','#ac71ee','can'],['juice','橙汁盒','橙色绿带','#ff8734','carton']
];
for(const [i,[id,name,feature]] of pantry.entries()){
 addTask(1,'obj-'+id,name+'入篮','Object','将'+feature+'的'+name+'夹入浅灰篮中，其他两件留在原位。','object',{pick:i});
}
for(const [id,title,where] of [
 ['center','桌心取碗','桌面中央'],['beside','盘边取碗','最靠近白盘'],['between','中间取碗','白盘和棕色小盅之间'],['cookie','饼干盒旁取碗','最靠近橙色饼干盒']
])addTask(1,'space-'+id,title,'Spatial','将'+where+'的黑碗放在白盘上，另一个黑碗留在原位。','spatial',{relation:id});
addTask(1,'bowl-plate','黑碗上盘','Goal','夹起黑碗，稳稳放到白盘中心，松开后保持碗口向上。','plate');
addTask(1,'bowl-stove','黑碗上灶','Goal','把黑碗放在深色灶台的橙色圆环中央，保持碗口向上。','stove');
addTask(1,'plate-push','推盘到灶前','Goal','合拢夹爪，沿桌面推白盘到灶台前的青色圆环，不能夹起。','pushPlate');
addTask(1,'cheese-bowl','奶酪入碗','Goal','夹起浅黄蓝带奶酪盒，放进深色碗内，直立放稳。','cheese');
for(const [id,a,b] of [['soup-tomato',0,5],['cheese-butter',1,6],['soup-cheese',0,1]]){
 addTask(1,'pair-'+id,pantry[a][1]+'与'+pantry[b][1],'Long','把'+pantry[a][2]+pantry[a][1]+'和'+pantry[b][2]+pantry[b][1]+'都夹入篮中，紫色布丁杯留在原位。','pair',{pair:[a,b]});
}
addTask(1,'cups','双杯配盘','Long','将白杯放到左侧白盘，黄杯放到右侧白盘。两杯都要直立。','cups');
addTask(2,'lift','单块提起','Lift','夹起红块，抬升至少 8 厘米并平稳保持半秒。提交时保持夹紧。','lift',{holding:true});
addTask(2,'stack-two','双块堆叠','Stack','将红块叠到绿色底块正中，松手后保持稳定。绿块留在原位。','stackTwo');
addTask(2,'dual-lift','双臂端盘','Two Arm Lift','双臂同时夹持托盘两端，平稳抬起 6 厘米并保持半秒。','dual',{holding:true});
addTask(2,'bins','双格分拣','Pick Place','蓝色牛奶盒放进左侧蓝格，红色番茄罐放进右侧红格。','bins');
// robo-panda extensions. The names describe local objectives, not upstream IDs.
addTask(3,'gate','窄门推送','路径约束','沿桌面将橙块从两根立柱之间推到绿框内。不能提起或绕过门。','gate');
addTask(3,'detour','绕障推送','路径规划','沿桌面绕过灰色隔板，把橙块推至绿框内。不能提起。','detour');
addTask(3,'turn','横竖转位','旋转对齐','夹起橙色长条，将它转向放在绿框正中，长边与框平行。','turn');
addTask(3,'bridge','双墩架桥','支撑平衡','将金色横梁架在两个独立桥墩上。松手后两端均须由桥墩承托。','bridge');
addTask(3,'unlock','按键后上台','条件顺序','先完整按放黄钮一次，再将蓝块夹到青色高台中央。提前移动或多按无效。','unlock');
addTask(3,'relay','两站接力','中途释放','把蓝块夹到黄台并松开放稳，再重新夹起，放在青台中央。','relay');
// Everyday task variants share existing mechanics, scoring and layout randomization.
addTask(3,'breakfast','早餐备餐','选择取物','把蓝色牛奶盒和橙色果汁盒放进灰篮，紫色布丁杯留在原位。','pair',{pair:[7,9],variant:true});
addTask(3,'condiments','调料归位','双格收纳','把绿色沙拉酱放进绿格，红色番茄酱放进红格。两瓶都要站稳。','bins',{variant:true});
addTask(3,'place-setting','摆好餐具','左右配对','把黑碗摆在左侧白盘上，把黄杯摆在右侧白盘上。两件都要正放。','cups',{variant:true});
addTask(3,'tea-clear','收拾茶杯','双件收纳','将白杯和黄杯都放进灰色托盘，松手后两只杯子都要直立。','pack',{variant:true});
addTask(3,'shape-sort','按形状分拣','形状识别','将两个圆柱放进黄色托盘，两个方块放进绿色托盘。','sort',{variant:true});
addTask(3,'shelf','罐头陈列','对位摆放','把橙色浓汤罐、红色番茄罐和紫色布丁杯分别摆在同色方框中央。','align',{variant:true});
const taskIds=catalog.map(c=>c.id);
const protocol='panda-blind-2';
function parseRun(query){
 const p=new URLSearchParams(query);
 // Legacy task links explicitly open the training view. Blind mode ignores
 // any task, seed, start, layout or difficulty supplied in the URL.
 if(!p.has('blind')&&(p.get('practice')==='1'||taskIds.includes(p.get('task'))))return null;
 const count=Number(p.get('n')),pool=Number(p.get('pool')),limit=Number(p.get('limit'));
 return {protocol,count:[1,3,4,6,12,36,42,48].includes(count)?count:3,
  pool:p.has('pool')&&[0,1,2,3].includes(pool)?pool:-1,
  limit:[60,120,300].includes(limit)?limit:0,operator:p.get('by')==='agent'?'agent':'human',results:[]};
}
// Draw only when a new scene is needed. Never send a task list or seed to a participant.
function drawTrial(batch){
 const available=catalog.map((c,k)=>k).filter(k=>batch.pool<0||catalog[k].suite===batch.pool);
 const cycle=batch.results.length%available.length;
 const recent=cycle?batch.results.slice(-cycle):[];
 const unused=available.filter(k=>!recent.some(r=>r.id===taskIds[k]));
 let options=unused;
 if(batch.pool<0&&batch.results.length<suites.length){
  const groups=suites.map((_,i)=>i).filter(i=>!batch.results.some(r=>r.suite===suites[i]));
  const group=groups[Math.floor(random()*groups.length)];
  options=unused.filter(k=>catalog[k].suite===group);
 }
 const k=options[Math.floor(random()*options.length)];
 return makeTrial(k,3,true);
}
// The participant receives only a statement of the outcome and any mandatory sequence.
function objective(t){
 const c=catalog[t.k];
 if(en){
  if(c.type==='press')return 'Press and release each button in order. '+t.sequence.map(i=>i?'Blue':'Yellow').join(' → ')+'.';
  if(c.id==='tubes')return 'Place all three tubes in separate holes, fully seated and standing upright without support.';
  return c.rule;
 }
 if(c.type==='press')return '按顺序完成三次按下与释放，顺序为 '+t.sequence.map(i=>i?'蓝':'黄').join(' → ')+'。';
 if(c.type==='pushT')return '沿桌面移动紫色 T，使位置和朝向与青色 T 一致，不能提起。';
 if(c.type==='sweep')return '三块积木全部进入青色区域，不能提起。';
 if(c.type==='pushPlate')return '白盘移到灶前青色圆环内，不能提起。';
 if(c.id==='tubes')return '三支试管分占三个孔，均直立到底并独立站稳。';
 return c.rule;
}
function summary(rows){
 const total=key=>rows.reduce((v,row)=>v+row[key],0);
 const pass=rows.filter(r=>r.score===100).length;
 return {count:rows.length,pass,rate:rows.length?Math.round(1000*pass/rows.length)/10:0,
  avg:rows.length?Math.round(10*total('score')/rows.length)/10:0,
  moves:total('moves'),seconds:Math.round(10*total('seconds'))/10};
}
