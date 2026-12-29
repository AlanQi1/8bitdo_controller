// Short contact impulses. Each excites a plastic housing and a smaller,
// brighter rattle, with a second impact a few milliseconds later.
//                 body Hz, rattle Hz, decay ms, grit, peak
const impacts = {
  click:         [1240, 3850,  5, .38, .18],
  release:       [1570, 4570,  4, .33, .12],
  friction:      [ 430, 1760, 14, .96, .06],
  stop:          [ 560, 2310,  8, .45, .14],
  return:        [ 850, 2790,  9, .47, .15],
  latch:         [ 670, 3420, 12, .35, .23]
}

function sample(context,kind) {
  const [body,rattle,decay,grit,peak] = impacts[kind]
  const rate = context.sampleRate
  const buffer = context.createBuffer(1,Math.ceil(rate*decay*.007),rate)
  const data = buffer.getChannelData(0)
  let low = 0
  for (let i=0; i<data.length; i++) {
    const t = i/rate, u = t*1000/decay
    const noise = Math.random()*2-1
    low += .28*(noise-low)
    const impact = (1-grit)*(Math.sin(2*Math.PI*body*t) +
                   .58*Math.sin(2*Math.PI*rattle*t)*Math.exp(-1.6*u))
    const grain = grit*(low + .55*(noise-low)*Math.exp(-u))
    const onset = kind==='friction' ? Math.min(1,u*.9) : Math.min(1,t*6500)
    data[i] = peak*onset*Math.exp(-u)*(impact+grain)
  }
  if (kind!=='friction') {
    const lag = Math.round(rate*(kind==='latch' ? .013 : .004))
    for (let i=data.length-1; i>=lag; i--) data[i] += .35*data[i-lag]
  }
  return buffer
}

export function mechanicalSound() {
  let context, enabled = false, separated = false
  const buffers = new Map(), voices = new Set()
  const keys = new Map(['lt','lb','rb','rt'].map(k=>[k,{down:false,end:false,last:{}}]))
  const clip = {last:{}}

  // Called from the sound toggle. No context, samples, timers or permission
  // prompts are created on page load.
  function enable(on) {
    if (!on) {
      enabled = false
      for (const voice of voices) voice.stop()
      voices.clear()
      context?.suspend().catch(()=>{})
      return false
    }
    try {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Audio) return false
      context ??= new Audio()
      if (context.state!=='running') context.resume().catch(()=>{})
      enabled = true
    } catch { enabled = false }
    return enabled
  }

  function play(state,kind) {
    if (!enabled || context.state==='closed') return
    const now = context.currentTime
    if (now - state.last[kind] < .065) return
    state.last[kind] = now
    if (!buffers.has(kind)) buffers.set(kind,sample(context,kind))
    const voice = context.createBufferSource()
    voice.buffer = buffers.get(kind)
    voice.playbackRate.value = .97 + Math.random()*.06
    voice.connect(context.destination)
    voices.add(voice)
    voice.onended = () => voices.delete(voice)
    voice.start()
  }

  function travel(key,level) {
    const state = keys.get(key)
    if (!state) return
    // The shoulder pad takes up 36% free play before touching the plunger.
    // Separate release thresholds keep slider jitter from retriggering.
    if (key[1]==='b') {
      if (!state.down && level>=.36) {state.down=true; play(state,'click')}
      if (state.down && level<=.24) {state.down=false; play(state,'release')}
    } else {
      if (!state.down && level>=.12) {state.down=true; play(state,'friction')}
      if (!state.end && level>=.94) {state.end=true; play(state,'stop')}
      if (level<=.72) state.end=false
      if (state.down && level<=.04) {state.down=false; play(state,'return')}
    }
  }

  function joint(f) {
    if (f>=.25) separated=true
    if (separated && f<=.02) {separated=false; play(clip,'latch')}
  }
  return {enable,travel,joint}
}
