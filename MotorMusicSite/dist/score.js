import { parseMidi } from './vendor/midi-parser.js';

// Keep a shared tempo map for simultaneous tracks. Type 2 tracks have independent clocks.
export function readSong(bytes) {
  const {header, tracks} = parseMidi(bytes);
  if (tracks.length !== header.numTracks || header.format > 2) throw Error('Invalid MIDI header.');
  const parts = [];
  const tempoEvents = [];
  tracks.forEach((track, index) => {
    let tick = 0;
    const channels = new Map();
    const title = track.find(e => e.type === 'trackName')?.text.trim() || 'Track ' + (index + 1);
    for (const e of track) {
      tick += e.deltaTime;
      if (e.type === 'setTempo') tempoEvents.push({tick, index, tempo:e.microsecondsPerBeat});
      if (e.type !== 'noteOn' && e.type !== 'noteOff' && e.type !== 'controller') continue;
      if (!channels.has(e.channel)) channels.set(e.channel, []);
      channels.get(e.channel).push({...e, tick});
    }
    for (const [channel, events] of channels) {
      if (events.some(e => e.type === 'noteOn' && e.velocity)) {
        parts.push({index, channel, name:title + ' · Ch ' + (channel + 1), events, end:tick});
      }
    }
  });
  if (!parts.length) throw Error('This MIDI contains no playable notes.');
  const pitched = parts.map((p,i)=>i).filter(i=>parts[i].channel !== 9);
  const melody = pitched.find(i=>/melody|lead|vocal/i.test(parts[i].name))
    ?? pitched.find(i=>parts[i].channel === 0 && !/bass/i.test(parts[i].name))
    ?? pitched.find(i=>!/bass/i.test(parts[i].name)) ?? pitched[0] ?? 0;
  const others = pitched.filter(i=>i !== melody && (header.format !== 2 || parts[i].index === parts[melody].index));
  const bass = others.find(i=>/bass/i.test(parts[i].name))
    ?? others.find(i=>parts[i].channel === 1) ?? others[0] ?? melody;
  return {header, parts, tempoEvents, melody, bass};
}

export function makeScore(song, part, voice = 'melody', shared = false) {
  if (!part) return {changes:[], duration:0};
  const tempos = song.tempoEvents.filter(e => song.header.format !== 2 || e.index === part.index);
  const timeline = [...tempos, ...part.events, {tick:part.end, type:'finish'}].sort((a,b) => a.tick - b.tick);
  let tempo = 500000, tick = 0, ms = 0, lastNote = null, pedal = false;
  const held = new Uint16Array(128), sustained = new Set(), changes = [];
  const {ticksPerBeat, framesPerSecond, ticksPerFrame} = song.header;
  const fps = framesPerSecond === 29 ? 30000/1001 : framesPerSecond;
  if (!ticksPerBeat && !(fps && ticksPerFrame)) throw Error('Invalid MIDI clock.');
  for (let i=0; i<timeline.length;) {
    const next = timeline[i].tick;
    ms += (next-tick) * (ticksPerBeat ? tempo/(1000*ticksPerBeat) : 1000/(fps*ticksPerFrame));
    tick = next;
    while (i<timeline.length && timeline[i].tick === tick) {
      const e = timeline[i++];
      if (e.tempo) tempo = e.tempo;
      if (e.type === 'noteOn' && e.velocity) {
        held[e.noteNumber]++;
        sustained.delete(e.noteNumber);
      } else if (e.type === 'noteOff' || e.type === 'noteOn') {
        if (held[e.noteNumber]) held[e.noteNumber]--;
        if (!held[e.noteNumber] && pedal) sustained.add(e.noteNumber);
      } else if (e.type === 'controller' && e.controllerType === 64) {
        pedal = e.value >= 64;
        if (!pedal) sustained.clear();
      } else if (e.type === 'finish' || (e.type === 'controller' && [120,123].includes(e.controllerType))) {
        held.fill(0); sustained.clear();
      }
    }
    let highest = null, lowest = null;
    for (let n=127;n>=0;n--) {
      if (held[n] || sustained.has(n)) { highest ??= n; lowest=n; }
    }
    let note = voice === 'bass' ? lowest : highest;
    if (shared && voice === 'bass' && highest === lowest) note = null;
    if (note !== lastNote) { changes.push({ms, note}); lastNote=note; }
  }
  const highest = changes.reduce((peak,c)=>Math.max(peak,c.note ?? 0),0);
  const octaves = Math.max(0,Math.ceil((highest-69)/12));
  for (const c of changes) c.hz = c.note === null ? 0 : Math.max(1,Math.round(440*2**((c.note-69)/12-octaves)));
  return {changes, duration:changes.at(-1)?.ms ?? 0, octaves};
}

export function arrange(song, melodyIndex, bassIndex) {
  const shared = melodyIndex === bassIndex;
  const melody = makeScore(song,song.parts[melodyIndex],'melody',shared);
  const bass = makeScore(song,song.parts[bassIndex],'bass',shared);
  const changes = [];
  let m = 0, b = 0, melodyHz = 0, bassHz = 0;
  while (m < melody.changes.length || b < bass.changes.length) {
    const ms = Math.min(melody.changes[m]?.ms ?? Infinity, bass.changes[b]?.ms ?? Infinity);
    if (melody.changes[m]?.ms === ms) melodyHz = melody.changes[m++].hz;
    if (bass.changes[b]?.ms === ms) bassHz = bass.changes[b++].hz;
    changes.push({ms, frame:melodyHz + ',' + bassHz});
  }
  return {melody,bass,changes,duration:Math.max(melody.duration,bass.duration)};
}
