// Standard layout only. The two ways to step left or right share a logical key.
const keys = ['a', 'b', 'x', 'y', 'left', 'right', 'start']
const buttons = [0, 1, 2, 3, 4, 5, 9]
const levers = ['lb','rb','lt','rt']
const noop = () => {}

export function bindPad({press = noop, change = noop, testing = ()=>false, travel = noop,
                         sticks = ()=>false, axes = noop} = {}) {
  const w = globalThis.window, doc = w?.document
  if (!doc || !w.requestAnimationFrame) return noop
  try {
    if (typeof w.navigator?.getGamepads !== 'function') return noop
  } catch { return noop }

  // Retain action levels only. Never keep a device object or identifier.
  let held = 0, connected = false, frame = null, disposed = false
  let wasTesting = false
  const levels = [0,0,0,0], readings = [0,0,0,0]
  const positions = [0,0,0,0], vectors = [0,0,0,0]
  function readSticks(raw) {
    if (!raw) return
    // A circular dead zone preserves directions at diagonals. Keep each
    // vector from one device even when two controllers are connected.
    const dead = .12
    for (let i = 0; i < 4; i += 2) {
      const x = raw[i], y = -raw[i+1]
      const length = Math.hypot(x,y)
      if (!Number.isFinite(length) || length <= dead) continue
      const magnitude = (Math.min(1,length) - dead) / (1-dead)
      if (magnitude <= Math.hypot(vectors[i],vectors[i+1])) continue
      vectors[i] = x/length*magnitude
      vectors[i+1] = y/length*magnitude
    }
  }
  function updateSticks(active) {
    for (let i = 0; i < 4; i += 2) {
      const x = active && vectors[i] || 0, y = active && vectors[i+1] || 0
      if (x === positions[i] && y === positions[i+1]) continue
      positions[i] = x
      positions[i+1] = y
      axes(i ? 1 : -1,x,y)
    }
  }
  function stop() {
    if (frame !== null) w.cancelAnimationFrame(frame)
    frame = null
  }
  function suspend() {
    stop()
    updateSticks(false)
    for(let i=0;i<levels.length;i++)if(levels[i]){
      levels[i]=0
      travel(levers[i],0)
    }
  }
  function sample(emit) {
    if (disposed) return
    let current = 0, available = false
    const focused = !doc.hidden && doc.hasFocus()
    const test = focused && testing(), steer = focused && sticks()
    readings.fill(0)
    if (steer) vectors.fill(0)
    try {
      const pads = w.navigator.getGamepads()
      for (const pad of pads) {
        if (!pad?.connected || pad.mapping !== 'standard') continue
        available = true
        if (steer) readSticks(pad.axes)
        const b = pad.buttons
        for (let i = 0; i < buttons.length; i++) {
          if(test && (i===4||i===5))continue
          if (b[buttons[i]]?.pressed) current |= 1 << i
        }
        if(test)for(let i=0;i<4;i++){
          const btn=b[i+4]
          const level=i<2?Number(!!btn?.pressed):(btn?.value??Number(!!btn?.pressed))
          readings[i]=Math.max(readings[i],Math.min(1,level))
        }
        if (b[14]?.pressed) current |= 1 << 4
        if (b[15]?.pressed) current |= 1 << 5
      }
    } catch {
      // A browser or embedding policy can disable access after startup.
      available = false
      current = 0
    }
    // Keeping a shoulder held when leaving the demo must not change step.
    const block = wasTesting && !test ? (1<<4)|(1<<5) : 0
    const down = available && connected && emit ? current & ~(held|block) : 0
    wasTesting=test
    held = current
    updateSticks(available && steer)
    for(let i=0;i<4;i++){
      const level=available?readings[i]:0
      if(level===levels[i])continue
      levels[i]=level
      travel(levers[i],level)
    }
    if (connected !== available) {
      connected = available
      change(connected)
    }
    if (disposed || !available || doc.hidden || !doc.hasFocus()) return
    frame = w.requestAnimationFrame(tick)
    for (let i = 0; i < keys.length && !disposed; i++) {
      if (down & (1 << i)) press(keys[i])
    }
  }
  function tick() {
    frame = null
    sample(true)
  }
  // Connecting or resuming always establishes a fresh baseline, even if
  // the user is already holding the button that woke the controller.
  function sync() {
    stop()
    sample(false)
  }
  const wake = ['gamepadconnected', 'gamepaddisconnected', 'focus', 'pageshow']
  const sleep = ['blur', 'pagehide']
  for (const event of wake) w.addEventListener(event, sync)
  for (const event of sleep) w.addEventListener(event, suspend)
  doc.addEventListener('visibilitychange', sync)
  sync()
  return () => {
    disposed = true
    suspend()
    for (const event of wake) w.removeEventListener(event, sync)
    for (const event of sleep) w.removeEventListener(event, suspend)
    doc.removeEventListener('visibilitychange', sync)
  }
}
