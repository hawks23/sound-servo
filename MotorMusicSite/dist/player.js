import {readSong, arrange} from './score.js';

const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(el => [el.id, el]));
const encoder = new TextEncoder();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let port, writer, connected = false, connecting = false;
let song, score, running = false, runId = 0, fileId = 0;
const tell = message => { ui.status.textContent = message; };
const clock = ms => Math.floor(ms/60000) + ':' + String(Math.floor(ms/1000)%60).padStart(2,'0');

function controls() {
  ui.connect.textContent = connected ? 'Disconnect board' : 'Connect board';
  ui.connect.disabled = connecting || !navigator.serial;
  ui.board.textContent = connected ? 'USB connected' : 'USB disconnected';
  ui.play.disabled = !connected || !score?.duration || running;
  ui.stop.disabled = !running;
}

function progress(ms) {
  ui.time.textContent = clock(ms) + ' / ' + clock(score?.duration || 0);
  ui.cursor.style.display = score ? 'block' : 'none';
  ui.cursor.style.left = (score?.duration ? Math.min(100,100*ms/score.duration) : 0) + '%';
}

function draw() {
  const c = ui.roll;
  c.width = Math.max(1,c.clientWidth*devicePixelRatio);
  c.height = Math.max(1,c.clientHeight*devicePixelRatio);
  const ctx = c.getContext('2d');
  if (!score) return;
  const tones = [...score.melody.changes, ...score.bass.changes].filter(x=>x.hz);
  const low = tones.reduce((n,x)=>Math.min(n,x.note),127);
  const high = tones.reduce((n,x)=>Math.max(n,x.note),0);
  for (const [voice,color] of [[score.bass,'#ffb078'],[score.melody,'#b7ea83']]) {
    ctx.fillStyle = color;
    voice.changes.forEach((s,i) => {
      if (!s.hz) return;
      const end = voice.changes[i+1]?.ms ?? voice.duration;
      ctx.fillRect(s.ms/score.duration*c.width, (4+(high-s.note)/(high-low || 1)*85)*c.height/100,
        Math.max(1,(end-s.ms)/score.duration*c.width-1), Math.max(3, c.height*.04));
    });
  }
}

async function send(line) { if (writer) await writer.write(encoder.encode(line+'\n')); }
async function stop() {
  ++runId;
  running = false;
  controls();
  if (connected) await send('0,0');
}

async function disconnect(message) {
  connected = false;
  ++runId;
  running = false;
  const oldWriter = writer, oldPort = port;
  writer = port = null;
  try { if (oldWriter) await oldWriter.write(encoder.encode('0,0\n')); } catch {}
  oldWriter?.releaseLock();
  try { await oldPort?.close(); } catch {}
  controls(); tell(message);
}

async function verifyBoard() {
  const reader = port.readable.getReader();
  let reply = '', expired = false;
  const timeout = setTimeout(()=>{ expired=true; reader.cancel().catch(()=>{}); },6000);
  const probe = setInterval(()=>send('?').catch(()=>{}),350);
  try {
    await send('?');
    while (!expired) {
      const {value,done} = await reader.read();
      if (done) break;
      reply = (reply + new TextDecoder().decode(value)).slice(-1024);
      if (reply.includes('MIDI-MOTOR-2')) return;
      if (reply.includes('MIDI-MOTOR-1')) throw Error('This board has the one-motor sketch. Upload the updated MidiMotorPlayer.ino and reconnect.');
    }
    throw Error('Board did not answer. Upload MidiMotorPlayer.ino, then reconnect.');
  } finally {
    clearInterval(probe); clearTimeout(timeout); reader.releaseLock();
  }
}

ui.connect.onclick = async () => {
  if (connected) { await disconnect('Disconnected.'); return; }
  connecting = true; controls();
  try {
    port = await navigator.serial.requestPort();
    await port.open({baudRate:115200});
    writer = port.writable.getWriter();
    tell('Checking the motor board…');
    await verifyBoard();
    connected = true; tell('Connected. Drop a MIDI file to play.');
    if (score) void play();
  } catch (e) {
    const msg = e.name === 'NotFoundError' ? 'No board selected.' :
      (e.name === 'NetworkError' ? 'USB port unavailable. Close Arduino Serial Monitor and retry.' : e.message);
    await disconnect(msg);
  } finally { connecting=false; controls(); }
};

async function play() {
  if (!connected || !score?.duration) return;
  const id = ++runId, current = score;
  running = true; controls(); tell('Playing on the motors.');
  try {
    await send('0,0');
    const start = performance.now();
    let next = 0, frame = '0,0', previous = '', lastWrite = -Infinity;
    while (runId === id) {
      const ms = performance.now()-start;
      while (next < current.changes.length && current.changes[next].ms <= ms) frame=current.changes[next++].frame;
      if (ms >= current.duration) break;
      if (frame !== previous || (frame !== '0,0' && ms-lastWrite > 400)) {
        await send(frame); previous=frame; lastWrite=ms;
      }
      if (id !== runId) return;
      progress(ms);
      const nextMs = current.changes[next]?.ms ?? current.duration;
      await sleep(Math.max(1,Math.min(30,nextMs-(performance.now()-start))));
    }
    if (id !== runId) return;
    await send('0,0');
    if (id !== runId) return;
    progress(current.duration); running=false; controls(); tell('Finished playing.');
  } catch {
    if (id === runId) await disconnect('USB connection lost. Reconnect the board to play.');
  }
}

function selectPart() {
  score=arrange(song,Number(ui.part.value),Number(ui.bass.value));
  progress(0); draw(); controls();
  if (!score.duration) { tell('Select a part with notes for at least one motor.'); return; }
  if (connected) void play();
  else tell('Song ready. Connect your board to play.');
}

async function loadFile(file) {
  if (!file) return;
  const id = ++fileId;
  try {
    await stop();
    if (id !== fileId) return;
    score=song=null;
    for (const list of [ui.part,ui.bass]) { list.replaceChildren(); list.disabled=true; }
    ui.song.textContent='No song loaded'; draw(); progress(0); controls();
    if (file.size > 8*1024*1024) throw Error('Choose a MIDI file smaller than 8 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (id !== fileId) return;
    if (String.fromCharCode(...bytes.slice(0,4)) !== 'MThd') throw Error('Choose a standard .mid or .midi file.');
    song=readSong(bytes);
    for (const [list,selected] of [[ui.part,song.melody],[ui.bass,song.bass]]) {
      list.add(new Option('Off',-1));
      for (const [i,p] of song.parts.entries()) list.add(new Option(p.name,i));
      list.value=String(selected); list.disabled=false;
    }
    ui.song.textContent=file.name; selectPart();
  } catch(e) { if (id===fileId) tell('Could not load this file. '+(e.message || e)); }
}

ui.choose.onclick=()=>ui.file.click();
ui.file.onchange=()=>{ const file=ui.file.files[0]; ui.file.value=''; void loadFile(file); };
ui.drop.ondragover=e=>{ e.preventDefault(); ui.drop.classList.add('over'); };
ui.drop.ondragleave=()=>ui.drop.classList.remove('over');
ui.drop.ondrop=e=>{ e.preventDefault(); ui.drop.classList.remove('over'); void loadFile(e.dataTransfer.files[0]); };
ui.part.onchange=ui.bass.onchange=async()=>{ try {await stop(); selectPart();} catch(e){tell(e.message);} };
ui.play.onclick=play;
ui.stop.onclick=async()=>{ try { await stop(); tell('Stopped.'); } catch {await disconnect('Board disconnected.');} };
navigator.serial?.addEventListener('disconnect',e=>{ if(e.target===port || e.port===port) void disconnect('Board disconnected.'); });
document.addEventListener('visibilitychange',()=>{ if (document.hidden && running) ui.stop.click(); });
window.addEventListener('resize',draw);
controls(); draw();
if (!navigator.serial) tell('Open this page in desktop Chrome or Edge to connect a motor.');
