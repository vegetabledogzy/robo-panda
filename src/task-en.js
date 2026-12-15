// Keep the canonical task IDs, layouts, sampling and success checks unchanged.
if(en){
 const englishTasks={
  breakfast:['Pack breakfast','Selective picking','Put the blue milk carton and orange juice carton in the gray basket. Leave the purple pudding cup in place.'],
  condiments:['Sort the sauces','Two bins','Place the green dressing bottle in the green bin and the red ketchup bottle in the red bin. Leave both upright.'],
  'place-setting':['Set the table','Left and right','Place the black bowl on the left plate and the yellow cup on the right plate. Keep both upright.'],
  'tea-clear':['Clear the cups','Tray packing','Place both the white cup and the yellow cup upright in the gray tray and release them.'],
  'shape-sort':['Sort by shape','Shape recognition','Put the two cylinders in the yellow tray and both cubes in the green tray.'],
  shelf:['Stock the shelf','Alignment','Center the orange soup can, red tomato can and purple pudding cup in the matching colored squares.'],
  stack:['Three-color stack','Layer alignment','Keep the base block in place. Stack the other two on it in the requested color order.'],
  swap:['Swap blocks','Sequencing','Swap the red and blue blocks via the spare pad. Lift over 3 cm per move. Press and release the yellow button once after each stable placement, three times in total.'],
  cover:['Hidden colors','Spatial memory','Cover the blocks from left to right. Uncover red, green, then blue. Leave the blocks in place and set the cups upside down away from them.'],
  tubes:['Load the rack','Insertion','Grip the colored caps. Insert the three tubes fully into separate holes. They must stand upright after release.'],
  'push-t':['Align the T','Pushing','Slide the purple T along the table until it matches the teal outline in position and orientation. Do not lift it.'],
  sweep:['Sweep blocks','Pushing','Push all three blocks across the table into the teal zone without lifting them.'],
  align:['Line up blocks','Arrangement','Place the red, green and blue blocks on the matching marks in a row.'],
  sort:['Sort by color','Sorting','Put both red blocks in the red tray and both blue blocks in the blue tray.'],
  pack:['Pack a box','Pick and place','Pick up the yellow cylinder and blue block and put both in the gray box.'],
  press:['Button sequence','Sequencing','Press and release the buttons in order.'],
  'space-center':['Center bowl','Spatial','Put the black bowl at the center of the table on the white plate. Leave the other bowl in place.'],
  'space-beside':['Nearest to plate','Spatial','Put the black bowl nearest the white plate on it. Leave the other bowl in place.'],
  'space-between':['Bowl in between','Spatial','Put the black bowl between the white plate and the brown ramekin on the plate. Leave the other bowl in place.'],
  'space-cookie':['By the cookie box','Spatial','Put the black bowl nearest the orange cookie box on the white plate. Leave the other bowl in place.'],
  'bowl-plate':['Bowl on plate','Goal','Pick up the black bowl, center it on the white plate and release it upright.'],
  'bowl-stove':['Bowl on stove','Goal','Set the black bowl upright in the orange ring on the dark stove.'],
  'plate-push':['Slide the plate','Goal','Slide the white plate to the teal ring in front of the stove without lifting it.'],
  'cheese-bowl':['Cheese in bowl','Goal','Pick up the pale yellow cheese box with the blue band and place it upright in the dark bowl.'],
  cups:['Pair cups and plates','Long','Place the white cup upright on the left plate and the yellow cup upright on the right plate.'],
  lift:['Lift a block','Lift','Grip the red block, raise it at least 8 cm and hold it steady for half a second. Keep holding it as you submit.'],
  'stack-two':['Two-block stack','Stack','Stack the red block on the center of the green one. Release and let it settle. Keep the green block in place.'],
  'dual-lift':['Lift the tray','Two Arm Lift','Grip the two handles with both arms. Lift the tray 6 cm and hold it level and steady for half a second.'],
  bins:['Sort into bins','Pick Place','Put the blue milk carton into the left blue bin and the red tomato can into the right red bin.'],
  gate:['Through the gate','Path constraints','Push the orange block between the two posts into the green outline. Do not lift it or go around the gate.'],
  detour:['Around the barrier','Path planning','Push the orange block around the divider into the green outline. Do not lift it.'],
  turn:['Quarter turn','Rotation','Pick up the orange bar and rotate it to fit the center of the green outline with the long edges parallel.'],
  bridge:['Build a bridge','Balance','Rest the gold beam across both piers. Both ends must stay supported after release.'],
  unlock:['Button then platform','Sequencing','Press and release the yellow button once before picking up the blue block and placing it at the center of the teal platform.'],
  relay:['Two-stop transfer','Regrasp','Pick up the blue block and set it on the yellow platform. Let go and let it settle. Pick it up again and place it at the center of the teal platform.']
 };
 const grocery=[
  ['Soup can','orange soup can with a white band'],['Cheese box','pale yellow cheese box with a blue band'],
  ['Salad dressing','green dressing bottle with a white cap'],['BBQ sauce','dark brown BBQ sauce bottle with a yellow cap'],
  ['Ketchup','red ketchup bottle with a white cap'],['Tomato can','red tomato can with a yellow band'],
  ['Butter','gold butter box with a red band'],['Milk','blue milk carton with a white band'],
  ['Pudding','purple pudding cup with a white band'],['Orange juice','orange juice carton with a green band']
 ];
 for(const c of catalog){
  if(c.type==='object'){
   const [name,feature]=grocery[c.pick];c.title=name+' into basket';c.rule='Pick up the '+feature+' and put it in the gray basket. Leave the other two items in place.';
  }else if(c.type==='pair'&&!c.variant){
   const [a,b]=c.pair.map(k=>grocery[k]);c.title=a[0]+' + '+b[0];
   c.rule='Put the '+a[1]+' and the '+b[1]+' in the basket. Leave the purple pudding cup in place.';
  }else [c.title,c.group,c.rule]=englishTasks[c.id];
 }
}
