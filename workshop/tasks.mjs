// All distances inside the simulation use metres. The UI uses millimetres.
export const rooms={
 kitchen:['厨房','Kitchen'], home:['起居室','Living room'], laundry:['洗衣房','Laundry'], lab:['实验室','Laboratory'], art:['画室','Studio'], factory:['工厂','Factory'], bench:['工作台','Workbench']
};
export const skills={
 pnp:['抓取放置','Pick & place'],fluid:['倾倒','Pouring'],flex:['柔性操作','Deformables'],contact:['擦拭','Wiping'],path:['轨迹跟随','Path following'],joint:['开合推拉','Articulated'],fit:['精密装配','Assembly'],pair:['双臂协同','Bimanual'],push:['推移','Pushing'],precision:['按压','Pressing']
};
export const tasks=[
 {id:'pour',room:'kitchen',skills:['fluid'],title:['倒一杯水','Pour water'],goal:['倒入 120 ± 12 mL，洒出不超过 5 mL，再把壶扶正。','Pour 120 ± 12 mL, spill at most 5 mL and return upright.'],hint:['把橙圈拖到杯口中央。按住倾倒，约 103 mL 时松开，等水流停下。','Center the orange ring on the cup. Hold Pour and release near 103 mL. Let the stream stop.'],start:[.045,-.115,.193]},
 {id:'wipe',room:'home',skills:['contact'],title:['擦掉咖啡渍','Wipe up coffee'],goal:['擦净至少 95% 的污渍。抬起清洁垫再结束。','Clean at least 95% of the stain, then lift the pad.'],hint:['点「压下」，在污渍上来回拖动。需要移动到别处时先抬起。','Lower the pad. Drag back and forth across the stains. Lift to move.'],start:[.08,-.203,.1]},
 {id:'fold',room:'laundry',skills:['flex','pair'],title:['对折短袖','Fold a T-shirt'],goal:['双臂提起衣摆，对齐肩线后松手。对齐误差不超过 30 mm，衣服要铺平。','Lift the hem, bring it to the shoulders and release. Keep alignment within 30 mm and lay the shirt flat.'],hint:['双臂已夹住衣摆。先升至 150 mm，向上拖过虚线，再放低、松开。','Both arms hold the hem. Lift to 150 mm, drag past the dashed line toward the shoulders, lower and release.'],start:[.264,-.105,.024]},
 {id:'drawer',room:'home',skills:['joint','push'],title:['推合抽屉','Close a drawer'],goal:['平稳推到缝隙小于 4 mm，撤回推头。关合速度不得超过 0.24 m/s。','Close to less than 4 mm and withdraw. Keep the closing speed below 0.24 m/s.'],hint:['拖到抽屉正面，缓慢向里推。快关上时减速，最后向自己拉回推头。','Push inward from the front. Slow near the stop, then pull the tool back.'],start:[.284,-.047,.066]},
 {id:'ink',room:'art',skills:['path'],title:['毛笔描圆','Trace a brush circle'],goal:['沿纸上淡线画一圈。覆盖至少 94%，出界不超过 10%。','Trace the faint circle. Cover 94% or more with at most 10% outside.'],hint:['用俯视图对准淡线。落笔后沿线拖动，抬笔可暂停。高度决定笔画粗细。','Line up in top view. Lower the brush, drag along the line and lift to pause. Height sets stroke width.'],start:[.13,-.117,.101]},
 {id:'insert',room:'factory',skills:['fit'],title:['插装定位键','Seat a machine key'],goal:['将矩形定位键插入钢座至少 44 mm，角度偏差不超过 5°。','Seat the rectangular key at least 44 mm into the fixture within 5° of alignment.'],hint:['切俯视图，转动手腕使长边平行。对准槽心再下压，卡住时抬起重试。','Use top view. Rotate parallel to the slot. Center the key and press down. Lift if blocked.'],start:[.09,-.123,.18]},
 {id:'seal',room:'factory',skills:['path'],title:['法兰密封点胶','Seal a flange'],goal:['沿凹槽铺胶至少 97%，槽外胶量少于 8%，最大断点小于 12 mm。','Cover 97% of the groove with less than 8% off-track and no gap over 12 mm.'],hint:['把针头降到 57 mm。打开出胶，沿密封槽拖一圈，再关闭。停留太久会堆胶。','Lower to 57 mm. Open the valve, trace the groove and close it. Pauses cause pooling.'],start:[.143,-.167,.11]}
];
export const fmt=(a,en)=>a[en?1:0];

// Fixed layouts have independent IDs for sharing.
const more={
 pour:[['measure','lab','量取 60 mL','Measure 60 mL',{ml:60,rim:.025,cx:.084,cy:.048}],['refill','kitchen','加水到 160 mL','Fill to 160 mL',{ml:160,rim:.042,cx:.171,cy:.152}]],
 wipe:[['rings','kitchen','擦除杯底水印','Wipe cup rings',{spots:[[.045,.113,.055],[.202,-.112,.054]]}],['spill','lab','清理实验台','Clean a lab spill',{spots:[[.027,-.165,.04],[.202,.14,.052],[.134,-.026,.081],[.04,.125,.04]]}]],
 fold:[['napkin','kitchen','折方餐巾','Fold a napkin',{half:.128,width:.122}],['towel','laundry','对折长毛巾','Fold a towel',{half:.161,width:.078}]],
 drawer:[['cabinet','lab','合上样品抽屉','Close a sample drawer',{shift:.077,opening:.09,maxSpeed:.18}],['tools','factory','推回工具抽屉','Close a tool drawer',{shift:-.081,opening:.13,maxSpeed:.15}]],
 ink:[['wave','art','画一条波浪线','Trace a brush wave',{}],['spiral','art','描绘螺旋','Paint a spiral',{}]],
 insert:[['gauge','lab','矩形量规入槽','Fit a gauge block',{ix:.04,iy:-.065,yaw:54}],['keyway','factory','窄槽精插','Fit a narrow key',{ix:.19,iy:.106,yaw:67,clearance:.002}]],
 seal:[['seal-small','factory','端盖点胶','Seal an end cap',{rx:.055,ry:.078}],['seal-long','factory','长槽密封','Seal a long cover',{rx:.045,ry:.17}]]
};

// Additional layouts vary target volume, geometry, reach and speed.
more.pour.push(['dilute','lab','小量取样 40 mL','Dispense 40 mL',{ml:40,rim:.029,cx:.052,cy:.14}],['rinse','art','倒入 90 mL 洗笔水','Measure 90 mL for brushes',{ml:90,rim:.033,cx:.162,cy:.035}],['serve','home','续水 140 mL','Top up 140 mL',{ml:140,rim:.032,cx:.091,cy:.17}]);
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
  if(p.ml){
   const tol=p.ml<=60?6:10;
   p.tol=tol;p.goal=['倒入 '+p.ml+' ± '+tol+' mL，洒出不超过 5 mL，再把壶扶正。','Pour '+p.ml+' ± '+tol+' mL. Spill at most 5 mL and return upright.'];
   const cut=Math.round(p.ml*1.082-27);
   p.hint=['把橙圈对准杯口。按住倾倒，约 '+cut+' mL 时松开，等水流停下。','Center the orange ring on the cup. Hold Pour and release near '+cut+' mL.']
  }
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
export function classify(c){
 const id=c.id;
 const room=id==='tubes'?'lab':id==='sweep'?'home':c.suite===1||['breakfast','condiments','place-setting','tea-clear','shelf','bins'].includes(id)?'kitchen':
 ['gate','detour','bridge','turn','align','pack','relay','sort','shape-sort','press','unlock','dual-lift'].includes(id)?'factory':'bench';
 const skills=({tubes:['fit','pnp'],press:['precision'],'push-t':['push'],sweep:['push'],'plate-push':['push'],gate:['push'],detour:['push','path'],'dual-lift':['pair'],bridge:['fit','pnp'],unlock:['precision','pnp'],turn:['fit','pnp'],relay:['pnp'],swap:['pnp','precision']})[id]||['pnp'];
 return {...c,room,skills,standard:true}
}


