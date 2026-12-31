const $ = (id) => document.getElementById(id);
const view = $("view") || document.body;

let canvas = $("c");
if (!canvas) {
  canvas = document.createElement("canvas");
  canvas.id = "c";
  view.appendChild(canvas);
}
const ctx = canvas.getContext("2d");

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

// صوت زمور صهريج المي من assets/audio/horn.mp3 مع بديل صوتي مدمج
const hornAudio = new Audio("assets/audio/horn.mp3");
hornAudio.preload = "auto";
let audioCtx = null;

function playSynthHorn() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime;
    [0, 0.34].forEach((offset, idx) => {
      const dur = idx === 0 ? 0.42 : 0.24;
      const o1 = audioCtx.createOscillator();
      const o2 = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();
      o1.type = "sawtooth";
      o2.type = "square";
      o1.frequency.setValueAtTime(355, now + offset);
      o2.frequency.setValueAtTime(445, now + offset);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(980, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.11, now + offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      o1.connect(filter);
      o2.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      o1.start(now + offset);
      o2.start(now + offset);
      o1.stop(now + offset + dur + 0.02);
      o2.stop(now + offset + dur + 0.02);
    });
  } catch (e) {}
}

function playHorn() {
  hornAudio.currentTime = 0;
  hornAudio.play().catch(() => playSynthHorn());
}

// تحميل الصور والخامات المحلية من assets/textures/ إن وجدت
const textures = {};
function loadLocalImage(key, src) {
  const img = new Image();
  img.onload = () => {
    textures[key] = img;
  };
  img.src = src;
}
loadLocalImage("asphalt", "assets/textures/asphalt.jpg");
loadLocalImage("concrete", "assets/textures/concrete.jpg");
loadLocalImage("tarp", "assets/textures/tarp.jpg");
loadLocalImage("sign", "assets/textures/sign-ymca.jpg");

// نظام المراحل الأربع: نازح -> متدبّر -> مساند -> مبادر
const titles = ["1 - نازح", "2 - متدبّر", "3 - مساند", "4 - مبادر"];
const goals = [
  "اطلع من الخيمة باتجاه اللافتة وعبّي غالونين من صهريج المي (على اليمين).",
  "روّح على موقد الحطب والنار قدامك وجهّز وجبتين أكل.",
  "روّح على خيام الجيران (على اليسار) وساعد عائلتين.",
  "روّح على طاولة المبادرة وسط الساحة وافتح التوزيع للجميع."
];
const spots = [
  { id: "truck", label: "صهريج المي", x: 7.8, z: -8 },
  { id: "fire", label: "موقد الحطب", x: 0, z: -12.5 },
  { id: "nbr", label: "خيام الجيران", x: -7, z: -9.5 },
  { id: "init", label: "نقطة المبادرة", x: 0, z: -6.5 }
];

const state = {
  started: false,
  stage: 1,
  water: 0,
  food: 0,
  helped: 0,
  x: 0,
  z: 6.5,
  yaw: 0,
  exited: false
};
const keys = {};

function findNearestSpot() {
  let closest = null;
  let minDist = 4.6;
  for (const spot of spots) {
    const d = Math.hypot(state.x - spot.x, state.z - spot.z);
    if (d < minDist) {
      minDist = d;
      closest = spot;
    }
  }
  return closest;
}

function setText(id, value) {
  const el = $(id);
  if (el) el.textContent = value;
}

function updateUI() {
  setText("st", titles[state.stage - 1]);
  setText("w", state.water);
  setText("f", state.food);
  setText("h", state.helped);
  setText("g", "الهدف: " + goals[state.stage - 1]);
  const near = findNearestSpot();
  setText("act", !state.exited ? "اطلع من الخيمة" : near ? "نفّذ: " + near.label : "نفّذ");
}

function handleAction() {
  if (!state.started) return;
  if (!state.exited) {
    state.x = 0;
    state.z = 1.2;
    state.yaw = 0;
    state.exited = true;
    playHorn();
    setText("log", "طلعت على الدمار قدام مخيم جمعية الشبان المسيحية — الصهريج على اليمين!");
    updateUI();
    return;
  }

  const near = findNearestSpot();
  if (!near) {
    setText("log", "امشِ باتجاه الصهريج (يمين) أو النار (قدّام) أو الجيران (يسار) أو الطاولة.");
    return;
  }

  if (near.id === "truck") {
    state.water += 1;
    playHorn();
    setText("log", "عبّيت غالون مي من الصهريج.");
    if (state.stage === 1 && state.water >= 2) {
      state.stage = 2;
      setText("log", "تطورت لمرحلة (متدبّر)! روح لموقد الحطب واطبخ وجبتين.");
    }
  } else if (near.id === "fire") {
    if (state.water < 1) {
      setText("log", "بدك غالون مي واحد للطبخ.");
      return;
    }
    state.food += 1;
    setText("log", "جهّزت وجبة سخنة على الحطب.");
    if (state.stage === 2 && state.food >= 2) {
      state.stage = 3;
      setText("log", "تطورت لمرحلة (مساند)! ساعد عائلتين عند خيام الجيران يساراً.");
    }
  } else if (near.id === "nbr") {
    if (state.stage < 3) {
      setText("log", "كمّل المي والأكل أولاً لفتح مرحلة المساندة.");
      return;
    }
    if (state.water < 1 && state.food < 1) {
      setText("log", "خذ معك مي أو أكل للجيران.");
      return;
    }
    if (state.water > 0) state.water -= 1;
    else state.food -= 1;
    state.helped += 1;
    setText("log", "ساندت عائلة من جيران المخيم.");
    if (state.stage === 3 && state.helped >= 2) {
      state.stage = 4;
      setText("log", "تطورت لمرحلة (مبادر)! روح لطاولة المبادرة وسط الساحة.");
    }
  } else if (near.id === "init") {
    if (state.stage < 4) {
      setText("log", "طاولة المبادرة بتفتح بالمرحلة الرابعة (مبادر).");
      return;
    }
    const winOverlay = $("ov2");
    if (winOverlay) winOverlay.style.display = "flex";
  }
  updateUI();
}

const wakeBtn = $("wake");
if (wakeBtn) {
  wakeBtn.onclick = () => {
    state.started = true;
    const startOverlay = $("ov1");
    if (startOverlay) startOverlay.style.display = "none";
    playHorn();
    setText("log", "صحيت من الفرشة على صوت زمور المي! اطلع من باب الخيمة.");
    updateUI();
  };
}
if ($("hb")) $("hb").onclick = playHorn;
if ($("act")) $("act").onclick = handleAction;
if ($("re")) {
  $("re").onclick = () => {
    Object.assign(state, { stage: 1, water: 0, food: 0, helped: 0, x: 0, z: 6.5, yaw: 0, exited: false });
    if ($("ov2")) $("ov2").style.display = "none";
    playHorn();
    updateUI();
  };
}

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === " " || k === "enter") handleAction();
});
window.addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
});
document.querySelectorAll("[data-m]").forEach((btn) => {
  const m = btn.dataset.m;
  btn.onpointerdown = () => { keys[m] = true; };
  btn.onpointerup = btn.onpointerleave = () => { keys[m] = false; };
});

let dragging = false;
let lastX = 0;
canvas.onpointerdown = (e) => {
  dragging = true;
  lastX = e.clientX;
};
window.addEventListener("pointerup", () => {
  dragging = false;
});
window.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  state.yaw -= (e.clientX - lastX) * 0.006;
  lastX = e.clientX;
});

// مجسمات المشهد ثلاثي الأبعاد مع إضاءة وظلال أرضية
const boxes = [];
function addBox(x, y, z, w, h, d, col, label = "", castShadow = true) {
  boxes.push({ x, y, z, w, h, d, col, label, castShadow });
}

// خيمة اللاعب (مفتوحة باتجاه -Z)
addBox(-2.3, 1.35, 6.2, 0.14, 2.7, 5.2, "#d1c2a7");
addBox(2.3, 1.35, 6.2, 0.14, 2.7, 5.2, "#d1c2a7");
addBox(0, 1.35, 8.8, 4.6, 2.7, 0.14, "#c2b194");
addBox(0, 2.8, 6.2, 4.8, 0.24, 5.4, "#b8a587");
// الفرشة والمخدة والبطانية وغالون المي داخل الخيمة
addBox(-1.15, 0.1, 6.9, 1.25, 0.2, 2.1, "#355364", "الفرشة");
addBox(-1.15, 0.25, 7.6, 0.7, 0.14, 0.45, "#e4dac9");
addBox(-1.15, 0.24, 6.5, 1.18, 0.08, 1.2, "#7b3a34");
addBox(1.3, 0.23, 6.25, 0.36, 0.46, 0.36, "#227fb3", "غالون");

// بوابة ولافتة مدخل مخيم جمعية الشبان المسيحية
addBox(-3.9, 2.15, -1.0, 0.26, 4.3, 0.26, "#473523");
addBox(3.9, 2.15, -1.0, 0.26, 4.3, 0.26, "#473523");
addBox(0, 3.65, -1.0, 7.6, 1.5, 0.18, "#221b14", "مخيم جمعية الشبان المسيحية");

// العمارات المدمرة والركام حول الساحة
[
  [-12.5, 4.5, -14.5, 7.2, 9.0, 5.2],
  [12.5, 3.8, -15.0, 8.0, 7.6, 5.2],
  [-15.0, 2.7, -3.2, 5.2, 5.4, 6.2],
  [15.0, 3.2, -4.0, 6.0, 6.4, 6.2]
].forEach(([bx, by, bz, bw, bh, bd]) => {
  addBox(bx, by, bz, bw, bh, bd, "#766d63");
  addBox(bx + 0.5, bh + 0.4, bz, bw * 0.55, 1.1, bd * 0.6, "#575049");
});
for (let i = 0; i < 22; i++) {
  const angle = i * 0.88;
  const radius = 9.4 + (i % 5) * 2.2;
  addBox(Math.cos(angle) * radius, 0.22, -8 + Math.sin(angle) * radius, 0.85, 0.45, 0.65, "#6e6458");
}

// خيام الجيران
addBox(-7, 1.25, -8.2, 2.9, 2.5, 2.9, "#d1c2a7", "خيام الجيران");
addBox(-7, 1.25, -12.0, 2.9, 2.5, 2.9, "#c4b496");

// صهريج المي
addBox(7.5, 1.48, -8, 4.3, 1.75, 2.15, "#eef2f3", "صهريج المي");
addBox(10.35, 1.38, -8, 1.65, 1.65, 2.05, "#2f5369");
[6.2, 8.8, 10.35].forEach((wx) => addBox(wx, 0.36, -8, 0.72, 0.72, 2.35, "#1e1b18"));

// موقد الحطب
addBox(0, 0.14, -12.5, 1.15, 0.28, 1.15, "#59524b");
const flameBox = { x: 0, y: 0.62, z: -12.5, w: 0.62, h: 0.88, d: 0.62, col: "#f47f22", label: "موقد الحطب", castShadow: false };
boxes.push(flameBox);
addBox(0, 0.65, -12.5, 0.56, 0.42, 0.56, "#2c3033", "", false);

// طاولة المبادرة
addBox(0, 0.95, -6.5, 2.25, 0.14, 1.1, "#6d4f30", "نقطة المبادرة");
addBox(-0.9, 0.47, -6.5, 0.14, 0.95, 0.14, "#4a3520");
addBox(0.9, 0.47, -6.5, 0.14, 0.95, 0.14, "#4a3520");
addBox(-0.5, 1.23, -6.5, 0.32, 0.42, 0.32, "#227eb2");
addBox(0.4, 1.23, -6.5, 0.32, 0.42, 0.32, "#227eb2");

function project(px, py, pz, eyeY) {
  const dx = px - state.x;
  const dy = py - eyeY;
  const dz = pz - state.z;
  const cos = Math.cos(state.yaw);
  const sin = Math.sin(state.yaw);
  const rx = dx * cos - dz * sin;
  const rz = -(dx * sin + dz * cos);
  if (rz <= 0.2) return null;
  const fov = Math.min(canvas.width, canvas.height) * 0.92;
  return {
    sx: canvas.width * 0.5 + (rx / rz) * fov,
    sy: canvas.height * 0.5 - (dy / rz) * fov,
    rz
  };
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return "rgb(" + r + "," + g + "," + b + ")";
}

const faceDefs = [
  { idx: [0, 1, 2, 3], f: 0.94 },
  { idx: [4, 5, 6, 7], f: 0.72 },
  { idx: [0, 4, 7, 3], f: 0.8 },
  { idx: [1, 5, 6, 2], f: 0.98 },
  { idx: [3, 2, 6, 7], f: 1.06 }
];

function render(now) {
  const w = canvas.width;
  const h = canvas.height;
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.52);
  sky.addColorStop(0, "#8d8478");
  sky.addColorStop(1, "#cabca6");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.5);

  const grd = ctx.createLinearGradient(0, h * 0.5, 0, h);
  grd.addColorStop(0, "#9f8b70");
  grd.addColorStop(1, "#6c5a44");
  ctx.fillStyle = grd;
  ctx.fillRect(0, h * 0.5, w, h * 0.5);

  flameBox.h = 0.78 + Math.sin(now / 90) * 0.16;
  const eyeY = state.exited ? 1.65 : 0.85;

  const faces = [];
  const labels = [];

  for (const b of boxes) {
    const hw = b.w / 2;
    const hh = b.h / 2;
    const hd = b.d / 2;

    if (b.castShadow && b.y - hh < 1.2) {
      const shiftX = -b.h * 0.42;
      const shiftZ = -b.h * 0.25;
      const sPts = [
        project(b.x - hw, 0.02, b.z + hd, eyeY),
        project(b.x + hw, 0.02, b.z + hd, eyeY),
        project(b.x + hw + shiftX, 0.02, b.z - hd + shiftZ, eyeY),
        project(b.x - hw + shiftX, 0.02, b.z - hd + shiftZ, eyeY)
      ];
      if (sPts.every(Boolean)) {
        const depth = sPts.reduce((s, p) => s + p.rz, 0) / 4 + 0.5;
        faces.push({ pts: sPts, depth, color: "rgba(24,19,13,0.28)" });
      }
    }

    const verts = [
      [b.x - hw, b.y - hh, b.z + hd],
      [b.x + hw, b.y - hh, b.z + hd],
      [b.x + hw, b.y + hh, b.z + hd],
      [b.x - hw, b.y + hh, b.z + hd],
      [b.x - hw, b.y - hh, b.z - hd],
      [b.x + hw, b.y - hh, b.z - hd],
      [b.x + hw, b.y + hh, b.z - hd],
      [b.x - hw, b.y + hh, b.z - hd]
    ];
    for (const fd of faceDefs) {
      const pts = fd.idx.map((i) => project(verts[i][0], verts[i][1], verts[i][2], eyeY));
      if (pts.some((p) => !p)) continue;
      const depth = pts.reduce((s, p) => s + p.rz, 0) / 4;
      faces.push({ pts, depth, color: shade(b.col, fd.f) });
    }
    if (b.label) {
      const lp = project(b.x, b.y + (b.label.length > 15 ? 0 : hh + 0.35), b.z, eyeY);
      if (lp && lp.rz < 30) {
        labels.push({
          text: b.label,
          sx: lp.sx,
          sy: lp.sy,
          rz: lp.rz,
          banner: b.label.length > 15
        });
      }
    }
  }

  faces.sort((a, b) => b.depth - a.depth);
  for (const f of faces) {
    ctx.beginPath();
    ctx.moveTo(f.pts[0].sx, f.pts[0].sy);
    for (let i = 1; i < f.pts.length; i++) ctx.lineTo(f.pts[i].sx, f.pts[i].sy);
    ctx.closePath();
    ctx.fillStyle = f.color;
    ctx.fill();
    ctx.strokeStyle = "rgba(25,20,14,0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  labels.sort((a, b) => b.rz - a.rz);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const lb of labels) {
    const sz = Math.max(
      11,
      Math.min(lb.banner ? 21 : 15, Math.round((lb.banner ? 165 : 120) / Math.max(2, lb.rz)))
    );
    ctx.font = "bold " + sz + "px system-ui, sans-serif";
    const padX = lb.banner ? 12 : 7;
    const tw = ctx.measureText(lb.text).width + padX * 2;
    const th = sz + 10;
    ctx.fillStyle = lb.banner ? "rgba(30,22,15,0.94)" : "rgba(22,18,13,0.78)";
    ctx.fillRect(lb.sx - tw / 2, lb.sy - th / 2, tw, th);
    if (lb.banner) {
      ctx.strokeStyle = "#d9b272";
      ctx.lineWidth = 2;
      ctx.strokeRect(lb.sx - tw / 2, lb.sy - th / 2, tw, th);
    }
    ctx.fillStyle = "#f7e8cb";
    ctx.fillText(lb.text, lb.sx, lb.sy);
  }
}

let lastTime = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.started) {
    if (keys.arrowleft || keys.a || keys.l) state.yaw += 1.8 * dt;
    if (keys.arrowright || keys.d || keys.r) state.yaw -= 1.8 * dt;
    let speed = 0;
    if (keys.arrowup || keys.w || keys.f) speed += 5.5 * dt;
    if (keys.arrowdown || keys.s || keys.b) speed -= 4.5 * dt;
    state.x = Math.max(-11, Math.min(11, state.x - Math.sin(state.yaw) * speed));
    state.z = Math.max(-16, Math.min(7.8, state.z - Math.cos(state.yaw) * speed));
    if (!state.exited && state.z < 3.2) {
      state.exited = true;
      playHorn();
      setText("log", "طلعت من الخيمة على مخيم جمعية الشبان المسيحية!");
      updateUI();
    }
  }

  render(now);
  if (state.started) updateUI();
  requestAnimationFrame(animate);
}

updateUI();
requestAnimationFrame(animate);
