import {pourTarget} from './volume.mjs'
// All distances inside the simulation use metres. The UI uses millimetres.
export const rooms={
 kitchen:['厨房','Kitchen'], home:['起居室','Living room'], laundry:['洗衣房','Laundry'], lab:['实验室','Laboratory'], art:['画室','Studio'], factory:['工厂','Factory'], bench:['工作台','Workbench']
};
export const skills={
 dosing:['定量分液','Dosing'],memory:['空间记忆','Spatial memory'],planning:['长程规划','Planning'],tracking:['精密跟踪','Precision tracking'],
 diagnostics:['故障诊断','Diagnosis'],timing:['时序判断','Timing'],interlock:['联锁操作','Interlocks'],handoff:['辅助递送','Assisted delivery'],
 pnp:['抓取放置','Pick & place'],fluid:['倾倒','Pouring'],flex:['柔性操作','Deformables'],contact:['擦拭','Wiping'],path:['轨迹跟随','Path following'],joint:['开合与旋转','Articulated'],fit:['精密装配','Assembly'],pair:['双臂协同','Bimanual'],push:['推移','Pushing'],precision:['按压','Pressing']
};
export const tasks=[
 {id:'pour',room:'kitchen',skills:['fluid','pnp'],title:['倒水','Pour water'],amount:'half',cx:.13,cy:-.018,hint:['抓起桌上的水壶，移到空杯旁。用滚转控制倾斜，倒好后扶正。','Pick up the filled pitcher by its handle and move it near the empty glass. Use Roll to tilt it and bring it upright again.'],start:[.004,-.115,.219]},
 {id:'wipe',mountedTool:true,room:'home',skills:['contact'],title:['擦掉咖啡渍','Wipe up coffee'],goal:['擦净至少 95% 的污渍。抬起清洁垫再结束。','Clean at least 95% of the stain, then lift the pad.'],hint:['降低擦垫直到接触桌面，再来回拖动。移到别处前先抬高。','Lower the pad. Drag back and forth across the stains. Lift to move.'],start:[.08,-.203,.1]},
 {id:'fold',room:'laundry',skills:['flex','pair'],title:['对折短袖','Fold a T-shirt'],goal:['双臂提起衣摆，对齐肩线后松手。对齐误差不超过 30 mm，衣服要铺平。','Lift the hem, bring it to the shoulders and release. Keep alignment within 30 mm and lay the shirt flat.'],hint:['双臂已夹住衣摆。调高双臂，向上拖过虚线，再降低高度并松开。','Both arms hold the hem. Lift to 150 mm, drag past the dashed line toward the shoulders, lower and release.'],start:[.264,-.105,.024]},
 {id:'drawer',mountedTool:true,room:'home',skills:['joint','push'],title:['推合抽屉','Close a drawer'],goal:['平稳推到缝隙小于 4 mm，撤回推头。关合速度不得超过 0.24 m/s。','Close to less than 4 mm and withdraw. Keep the closing speed below 0.24 m/s.'],hint:['拖到抽屉正面，缓慢向里推。快关上时减速，最后向自己拉回推头。','Push inward from the front. Slow near the stop, then pull the tool back.'],start:[.284,-.047,.066]},
 {id:'ink',mountedTool:true,room:'art',skills:['path'],title:['毛笔描圆','Trace a brush circle'],goal:['沿纸上淡线画一圈。覆盖至少 94%，出界不超过 10%。','Trace the faint circle. Cover 94% or more with at most 10% outside.'],hint:['用俯视图对准淡线。落笔后沿线拖动，抬笔可暂停。高度决定笔画粗细。','Line up in top view. Lower the brush, drag along the line and lift to pause. Height sets stroke width.'],start:[.13,-.117,.101]},
 {id:'insert',mountedTool:true,room:'factory',skills:['fit'],title:['插装定位键','Seat a machine key'],goal:['定位键插入至少 44 mm，偏角不超过 5°。轻压到槽底并保持 0.3 秒。','Insert at least 44 mm within 5° of alignment. Hold light contact with the seat for 0.3 s.'],hint:['切俯视图，转动手腕使长边平行。对准槽心再下压，卡住时抬起重试。','Use top view. Rotate parallel to the slot. Center the key and press down. Lift if blocked.'],start:[.09,-.123,.18]},
 {id:'seal',mountedTool:true,room:'factory',skills:['path'],title:['法兰密封点胶','Seal a flange'],goal:['沿凹槽铺胶至少 97%，槽外胶量少于 8%，最大断点小于 12 mm。','Cover 97% of the groove with less than 8% off-track and no gap over 12 mm.'],hint:['橙圈标出针尖在板面上的投影。把针尖间隙调到约 5 mm，开启工具，沿线走一圈再关闭。停留太久会堆胶。','The orange ring marks the tip projection on the plate. Leave about 5 mm of clearance. Switch on, trace the path, then switch off. Pauses cause pooling.'],start:[.143,-.167,.11]}
];
export const fmt=(a,en)=>a[en?1:0];

// Fixed layouts have independent IDs for sharing.
const more={
 pour:[['measure','lab','给小杯倒水','Fill the small glass',{amount:60,rim:.025,cx:.112,cy:-.004}],['refill','kitchen','给大杯加水','Refill the large glass',{amount:160,rim:.042,cx:.13,cy:-.018}]],
 wipe:[['rings','kitchen','擦除杯底水印','Wipe cup rings',{spots:[[.045,.113,.055],[.202,-.112,.054]]}],['spill','lab','清理实验台','Clean a lab spill',{spots:[[.027,-.165,.04],[.202,.14,.052],[.134,-.026,.081],[.04,.125,.04]]}]],
 fold:[['napkin','kitchen','折方餐巾','Fold a napkin',{half:.128,width:.122}],['towel','laundry','对折长毛巾','Fold a towel',{half:.161,width:.078}]],
 drawer:[['cabinet','lab','合上样品抽屉','Close a sample drawer',{shift:.077,opening:.09,maxSpeed:.18}],['tools','factory','推回工具抽屉','Close a tool drawer',{shift:-.081,opening:.13,maxSpeed:.15}]],
 ink:[['wave','art','画一条波浪线','Trace a brush wave',{}],['spiral','art','描绘螺旋','Paint a spiral',{}]],
 insert:[['gauge','lab','矩形量规入槽','Fit a gauge block',{ix:.04,iy:-.065,yaw:54}],['keyway','factory','窄槽精插','Fit a narrow key',{ix:.19,iy:.106,yaw:67,clearance:.002}]],
 seal:[['seal-small','factory','端盖点胶','Seal an end cap',{rx:.055,ry:.078}],['seal-long','factory','长槽密封','Seal a long cover',{rx:.045,ry:.17}]]
};

// Additional layouts vary target volume, geometry, reach and speed.
more.pour.push(['dilute','lab','倒少量水','Pour a little water',{amount:'quarter',rim:.029,cx:.052,cy:-.028}],['rinse','art','准备洗笔水','Prepare water for brushes',{amount:'third',rim:.033,cx:.138,cy:-.010}],['serve','home','给客人倒水','Serve a glass of water',{amount:'full',rim:.026,cx:.13,cy:-.018}]);
more.wipe.push(['splash','art','擦掉蓝颜料','Clean blue paint',{spots:[[.035,-.12,.057],[.11,-.04,.038],[.162,.04,.057],[.215,.15,.036]]}],['grease','factory','清除油渍','Clean a grease stain',{spots:[[.18,.02,.085],[.175,.159,.037],[.09,-.145,.054]]}],['crumbs','kitchen','擦净案板边角','Wipe the corners',{spots:[[.025,-.17,.043],[.221,.178,.045],[.026,.17,.037],[.21,-.17,.041]]}]);
more.fold.push(['cloth','art','对折擦笔布','Fold a brush cloth',{half:.105,width:.088}],['linen','home','折茶巾','Fold a tea towel',{half:.143,width:.125}],['rag','factory','对折无尘布','Fold a lint-free cloth',{half:.115,width:.099}]);
more.drawer.push(['cutlery','kitchen','推回餐具抽屉','Close the cutlery drawer',{shift:-.079,opening:.075,maxSpeed:.2}],['pigment','art','轻关颜料抽屉','Close the pigment drawer',{shift:.047,opening:.136,maxSpeed:.12}],['linen-drawer','laundry','推入衣物抽屉','Push in the linen drawer',{shift:-.025,opening:.11,maxSpeed:.17}]);
more.ink.push(['eight','art','描绘双环','Paint a figure eight',{}],['leaf','art','勾勒叶片','Outline a leaf',{}],['arc','art','画一道拱弧','Draw an arch',{}]);
more.insert.push(['left-key','factory','左侧键槽装配','Seat the left key',{ix:.164,iy:-.092,yaw:-59,clearance:.003}],['sample','lab','放回样品插片','Seat a specimen tab',{ix:.063,iy:.135,yaw:41,clearance:.005}],['stop','bench','插入限位块','Insert the end stop',{ix:.112,iy:-.011,yaw:-72,clearance:.0025}]);
more.seal.push(['seal-square','factory','方盖密封','Seal a square cover',{rx:.076,ry:.076}],['seal-cell','lab','样品池封胶','Seal a sample cell',{rx:.049,ry:.057}],['seal-frame','bench','面框走胶','Seal a faceplate',{rx:.082,ry:.156}]);
for(const t of tasks.slice()){
 t.kind=t.id;t.variant=0;
 for(const [j,[id,room,zh,en,params]] of more[t.kind].entries()){
  const p={...t,variant:j+1,id,room,title:[zh,en],...params};
  if(p.half){
   p.start=[.114+p.half,-p.width,.024];
   p.goal=['提起近侧两角，向远端对折，松手后两边错位不超过 30 mm。','Fold the two near corners onto the far edge and release within 30 mm.'];
   p.hint=['先抬到 '+Math.round(p.half*1000)+' mm，再往远端拖动，降低后松开。','Lift to '+Math.round(p.half*1000)+' mm. Move to the far edge, lower and release.']
  }
  if(p.opening)p.goal=['把缝隙推到 4 mm 以内再撤回。关合速度不超过 '+p.maxSpeed+' m/s。','Leave a gap under 4 mm. Withdraw. Closing speed must stay under '+p.maxSpeed+' m/s.'];
  if(t.id==='ink')p.goal=['沿着淡线运笔。覆盖至少 94%，出界不超过 10%。','Follow the guide. Cover 94% or more with at most 10% outside.'];
  if(p.spots)p.goal=['擦净至少 95% 的痕迹，再抬起清洁垫。','Remove 95% of the marks and lift the pad.'];
  tasks.push(p)
 }
}
for(const t of tasks)if(t.kind==='pour')Object.assign(t,pourTarget(t))
export function classify(c){
 const id=c.id;
 const room=id==='tubes'?'lab':id==='sweep'?'home':c.suite===1||['breakfast','condiments','place-setting','tea-clear','shelf','bins'].includes(id)?'kitchen':
 ['gate','detour','bridge','turn','align','pack','relay','sort','shape-sort','press','unlock','dual-lift'].includes(id)?'factory':'bench';
 const skills=({tubes:['fit','pnp'],press:['precision'],'push-t':['push'],sweep:['push'],'plate-push':['push'],gate:['push'],detour:['push','path'],'dual-lift':['pair'],bridge:['fit','pnp'],unlock:['precision','pnp'],turn:['fit','pnp'],relay:['pnp'],swap:['pnp','precision']})[id]||['pnp'];
 return {...c,room,skills,standard:true}
}
