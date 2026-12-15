// Only the four operations below cross the policy boundary.
export const viewport = Object.freeze({width:1440, height:900});
const fields = new Map([
  ['click', ['x','y']], ['drag', ['x','y','toX','toY']],
  ['wait', ['ms']], ['done', []]
]);

export function validate(action) {
  if (!action || typeof action !== 'object' || Array.isArray(action)
      || !Object.hasOwn(action,'type') || !fields.has(action.type))
    throw Error('Expected click, drag, wait or done');
  const keys = fields.get(action.type);
  if (Object.keys(action).length !== keys.length + 1) throw Error('Unexpected fields');
  for (const key of keys) {
    const max = key==='ms' ? 5000 : (key==='x'||key==='toX') ? viewport.width-1 : viewport.height-1;
    if (!Object.hasOwn(action,key) || !Number.isInteger(action[key]) ||
        action[key] < (key==='ms'?100:0) || action[key] > max)
      throw Error('Invalid '+key);
  }
  if (action.type==='drag' && Math.hypot(action.toX-action.x,action.toY-action.y)<2)
    throw Error('Drag at least 2 pixels');
  return action;
}

export async function perform(mouse, action, sleep = ms => new Promise(r=>setTimeout(r,ms))) {
  const {type,x,y,toX,toY,ms} = validate(action);
  if (type==='done') return false;
  if (type==='wait') await sleep(ms);
  else {
    if (type==='click') await mouse.click(x,y,{button:'left'});
    else {
      await mouse.move(x,y);
      await mouse.down({button:'left'});
      try {
        const n = Math.min(40, Math.ceil(Math.hypot(toX-x,toY-y)/8));
        for (let i=1;i<=n;i++) {
          await mouse.move(x+(toX-x)*i/n, y+(toY-y)*i/n);
          await sleep(16);
        }
      } finally {
        await mouse.up({button:'left'});
      }
    }
    await sleep(450);
  }
  return true;
}
