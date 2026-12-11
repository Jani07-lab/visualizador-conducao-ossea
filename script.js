// Visualizador de condução óssea
// Desenha em <canvas> o caminho do som até o ouvido interno em dois modos:
// - condução óssea: vibração sai do aparelho na têmpora e atravessa o crânio
// - condução aérea: o som entra pelo canal auditivo (caminho "normal")
// Também toca o tom escolhido com a Web Audio API.

const canvas = document.getElementById('canvas');
const freq = document.getElementById('freq');
const amp = document.getElementById('amp');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let mode = 'bone';
let phase = 0;

const INFO = {
  bone: {
    title: 'Condução óssea',
    text: 'O aparelho encosta no osso da têmpora e transforma o som em vibração. O crânio leva essa vibração direto até a cóclea, no ouvido interno. Por isso ajuda pessoas com problemas no canal auditivo ou no ouvido médio.',
  },
  air: {
    title: 'Condução aérea',
    text: 'É o caminho comum: o som entra pelo canal auditivo, faz o tímpano e os ossículos vibrarem e só então chega à cóclea. Se alguma dessas partes não funciona bem, o som perde força no caminho.',
  },
};

function draw() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(w * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // Desenha numa área lógica de 400x300 e escala para caber
  const s = Math.min(w / 400, h / 300);
  ctx.save();
  ctx.translate(w / 2 - 200 * s, h / 2 - 150 * s);
  ctx.scale(s, s);

  // Cabeça
  ctx.fillStyle = 'rgba(95,160,230,.15)';
  ctx.strokeStyle = 'rgba(70,130,210,.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(210, 150, 130, 118, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Orelha e canal auditivo
  ctx.fillStyle = 'rgba(70,130,210,.35)';
  ctx.beginPath();
  ctx.ellipse(78, 160, 16, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,130,210,.5)';
  ctx.beginPath();
  ctx.moveTo(90, 160);
  ctx.lineTo(150, 160);
  ctx.stroke();

  // Cóclea (espiral)
  const cx = 170, cy = 165;
  ctx.strokeStyle = '#0f9fae';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let t = 0; t < 12; t += 0.1) {
    const r = 2 + t * 1.3;
    ctx.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r);
  }
  ctx.stroke();

  // Aparelho na têmpora (só no modo ósseo)
  let x0, y0;
  if (mode === 'bone') {
    ctx.fillStyle = '#1a5fb4';
    ctx.beginPath();
    ctx.roundRect(48, 70, 46, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#5fe0e8';
    ctx.beginPath();
    ctx.arc(71, 85, 6, 0, Math.PI * 2);
    ctx.fill();
    x0 = 94; y0 = 90;
  } else {
    x0 = 20; y0 = 160;
  }

  // Onda: senoide ao longo da linha entre a origem e a cóclea
  const f = Number(freq.value);
  const a = Number(amp.value) / 100;
  const x1 = cx - 14, y1 = cy - 4;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const cycles = 2 + f / 600;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(angle);
  ctx.strokeStyle = mode === 'bone' ? '#35c7d3' : '#7fb6ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let d = 0; d <= len; d++) {
    const fade = 0.35 + 0.65 * (1 - d / len);
    ctx.lineTo(d, Math.sin((d / len) * cycles * Math.PI * 2 - phase) * 16 * a * fade);
  }
  ctx.stroke();
  ctx.restore();

  // Rótulos
  ctx.fillStyle = '#0c2340';
  ctx.font = '600 14px system-ui, sans-serif';
  if (mode === 'bone') ctx.fillText('Aparelho', 40, 60);
  else ctx.fillText('Som', 14, 140);
  ctx.fillText('Crânio', 280, 60);
  ctx.fillText('Cóclea', 190, 205);
  ctx.restore();
}

function loop() {
  phase += 0.06 + Number(freq.value) / 25000;
  draw();
  if (!reducedMotion) requestAnimationFrame(loop);
}

function setMode(m) {
  mode = m;
  document.getElementById('mode-bone').setAttribute('aria-pressed', m === 'bone');
  document.getElementById('mode-air').setAttribute('aria-pressed', m === 'air');
  document.getElementById('info-title').textContent = INFO[m].title;
  document.getElementById('info-text').textContent = INFO[m].text;
  draw();
}

// Som com Web Audio API
let audio = null;
const playBtn = document.getElementById('play');

function updateTone() {
  if (!audio) return;
  audio.osc.frequency.setTargetAtTime(Number(freq.value), audio.ctx.currentTime, 0.02);
  audio.gain.gain.setTargetAtTime((Number(amp.value) / 100) * 0.15, audio.ctx.currentTime, 0.02);
}

playBtn.addEventListener('click', () => {
  if (audio) {
    audio.osc.stop();
    audio.ctx.close();
    audio = null;
    playBtn.textContent = '▶ Tocar';
    playBtn.classList.remove('on');
    return;
  }
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain).connect(ctx.destination);
  audio = { ctx, osc, gain };
  updateTone();
  osc.start();
  playBtn.textContent = '■ Parar';
  playBtn.classList.add('on');
});

freq.addEventListener('input', () => {
  document.getElementById('freq-out').textContent = freq.value + ' Hz';
  updateTone();
  if (reducedMotion) draw();
});
amp.addEventListener('input', () => {
  document.getElementById('amp-out').textContent = amp.value + '%';
  updateTone();
  if (reducedMotion) draw();
});
document.getElementById('mode-bone').addEventListener('click', () => setMode('bone'));
document.getElementById('mode-air').addEventListener('click', () => setMode('air'));

new ResizeObserver(draw).observe(canvas);
setMode('bone');
loop();
