// Keep old ids resolvable. Only this ordered set feeds default evaluation.
export const mainIDs=Object.freeze([
 'pipette','sorter','diagnosis','handover','recall','probe','jam','hanoi',
 'pour','fold','gpu-insert','seal','keyway','wipe','spiral','vise-clamp',
 'valve-turn','spring-test','cafe-offset','cover','desk-exchange','desk-cleanup',
 'table-breakfast','push-t','bridge','unlock','relay','detour'
])
export function primary(rows){
 const byID=new Map(rows.map(t=>[t.id,t]))
 return mainIDs.map(id=>byID.get(id)).filter(Boolean)
}
const designs=[
 ['pipette','lab','dosing','微量分液','Dose a well plate',
  '用 S 中的模拟色水分装 A1、B2、A3，分别为 10、20、30 μL。其余孔留空，枪头排空后抬过 85 mm。','Transfer simulated dye from S into A1, B2 and A3 at 10, 20 and 30 μL. Keep other wells dry. Finish above 85 mm with an empty tip.',
  '左臂枪头容量 30 μL。吸取高度 31–49 mm，排液高度 46–64 mm。横移前抬高，结束时抬过 85 mm。','The left tip holds 30 μL. Draw at 31–49 mm and dispense at 46–64 mm. Travel high and finish above 85 mm.'],
 ['sorter','factory','timing','传送带分拣','Sort moving parcels',
  '启动输送带。只在橙色包裹经过白线时按下分流键，放行灰色包裹。','Start the belt. Tap the diverter only as each orange parcel crosses the white line. Let grey parcels pass.',
  '先将左臂对准圆键。每次点按后抬至 65 mm，再次下压才算下一次操作。','Align the left tool over the button first. Lift to 65 mm between presses.'],
 ['diagnosis','bench','diagnostics','电路板排障','Diagnose a circuit board',
  '四个测点各稳定测量 0.3 秒，将低于 1 V 的唯一故障通道隔离，抬起探针。','Hold on each of the four pads for 0.3 s. Isolate the one channel below 1 V and withdraw.',
  '用左臂探针接触金色测点，稳定 0.3 秒读数。撤离后读数清空，每次换点先抬高。','Hold the left probe on a gold pad for 0.3 s. Readings disappear on withdrawal. Lift between pads.'],
 ['handover','home','handoff','辅助递送','Assist a recipient',
  '将左侧物品送到右侧托盘。托盘上方低于 80 mm 时需亮起 READY，限速 40 mm/s。停稳轻放，再抬起。','Deliver the item to the right tray. Below 80 mm over the tray, wait for READY and stay under 40 mm/s. Stop, release and withdraw.',
  '用左磁头在 35 mm 高度吸取或释放，抬过 100 mm 再横移。','Use the left magnet at 35 mm to pick up and release. Lift above 100 mm before moving across.'],
 ['recall','bench','memory','盲按记忆盘','Recall the keypad',
  '隐藏编号后按记忆依次触碰 1 至 5。每次抬过 65 mm，不得触碰空键。','Hide the digits and tap 1 through 5 from memory. Lift above 65 mm each time. Avoid the blank key.',
  '左臂点按后抬到 65 mm 以上。重试保留原布局，重新开始一轮会打乱。','Lift the left tool above 65 mm between taps. Retry preserves the pattern. A new run reshuffles it.'],
 ['probe','factory','tracking','精密槽道巡检','Trace a precision channel',
  '从 S 连续走到 E 并抬起。探针距中心线不超过 3 mm，高度 35 ± 2.5 mm，全程不得断开。','Trace from S to E without lifting. Stay within 3 mm of center at 35 ± 2.5 mm high. Withdraw at E.',
  '左臂先在 S 落针。用 2 mm 步长修正，在每个拐角停稳再转向。','Lower the left probe at S. Trim with 2 mm steps. Settle at each corner before turning.'],
 ['jam','factory','interlock','联锁清障','Clear a jam',
  '按下 STOP，等转子停稳后把卡件移到右侧回收座。撤出后按 RUN 复机。','Press STOP. After the rotor stops, transfer the obstruction to the right cradle. Withdraw and press RUN.',
  '左臂磁头可点按开关和拾取卡件。停稳前不可低位进入护栏内。','The left magnet also presses switches. Stay above the guard until the rotor stands still.'],
 ['hanoi','bench','planning','三层换垛','Rebuild the stack',
  '借助 B 将 A 上的三层盘移到 C。每次只取顶盘，大盘不得压小盘，最多 7 次。','Move the stack from A to C via B in at most 7 transfers. Lift only the top disc. Never put a larger disc on a smaller one.',
  '底座高 15 mm，每层 20 mm。左磁头贴近盘心吸取，抬过 100 mm 再移动，落稳后释放。','Bases are 15 mm high. Each disc adds 20 mm. Center the left magnet, lift above 100 mm, then move, lower and release.']
]
export function challenges(en){
 return designs.map(([id,room,skill,zh,title,a,b,c,d])=>({
  id,room,skills:[skill],title:en?title:zh,rule:en?b:a,hint:[c,d],
  source:'challenge',family:id,mountedTool:true
 }))
}
