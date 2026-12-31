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
  "اطلع من الخيمة باتجاه اللافتة وعبّي غالونين أصفرين من صهريج المي الفضي على شارع الجلاء (يمين).",
  "روّح على موقد الحطب والنار قدامك وجهّز وجبتين أكل.",
  "روّح على صفوف خيام الجيران (يسار) وساعد عائلتين.",
  "روّح على طاولة المبادرة وسط الساحة وافتح توزيع الغالونات للجميع."
];
const spots = [
  { id: "truck", label: "صهريج المي الفضي (شارع الجلاء)", x: 8.6, z: -8.0 },
  { id: "fire", label: "موقد الحطب", x: 0, z: -12.6 },
  { id: "nbr", label: "صفوف خيام الجيران", x: -7.2, z: -9.8 },
  { id: "init", label: "نقطة المبادرة", x: 0, z: -6.4 }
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
  let minDist = 4.9;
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
    setText("log", "طلعت على الدمار قدام مخيم جمعية الشبان المسيحية — الصهريج الفضي واقف على شارع الجلاء يميناً!");
    updateUI();
    return;
  }

  const near = findNearestSpot();
  if (!near) {
    setText("log", "امشِ باتجاه الصهريج الفضي على شارع الجلاء (يمين) أو النار (قدّام) أو صفوف الخيام (يسار).");
    return;
  }

  if (near.id === "truck") {
    state.water += 1;
    playHorn();
    setText("log", "عبّيت غالون أصفر من خرطوم الصهريج الفضي وسط الزحمة.");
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
      setText("log", "تطورت لمرحلة (مساند)! ساعد عائلتين عند صفوف خيام الجيران يساراً.");
    }
  } else if (near.id === "nbr") {
    if (state.stage < 3) {
      setText("log", "كمّل المي والأكل أولاً لفتح مرحلة المساندة.");
      return;
    }
    if (state.water < 1 && state.food < 1) {
      setText("log", "خذ معك غالون مي أو أكل للجيران.");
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
    setText("log", "صحيت من الفرشة على صوت زمور الصهريج الفضي! اطلع من باب الخيمة.");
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

// مجسمات المشهد وفق صورة القمر الصناعي وصورة صهريج المي الفضي
const boxes = [];
function addBox(x, y, z, w, h, d, col, label = "", castShadow = true) {
  boxes.push({ x, y, z, w, h, d, col, label, castShadow });
}

// 1. شريط شارع الجلاء المغبّر (يمين الساحة) وشارع اليرموك (يساراً)
addBox(9.0, 0.01, -8.5, 4.6, 0.02, 26.0, "#68625a", "شارع الجلاء", false);
addBox(-11.2, 0.01, -9.5, 3.8, 0.02, 24.0, "#6f685f", "شارع اليرموك", false);

// 2. خيمة اللاعب (مفتوحة باتجاه -Z) مع الفرشة والغالونات الصفراء والبيضاء
addBox(-2.3, 1.35, 6.2, 0.14, 2.7, 5.2, "#d1c2a7");
addBox(2.3, 1.35, 6.2, 0.14, 2.7, 5.2, "#d1c2a7");
addBox(0, 1.35, 8.8, 4.6, 2.7, 0.14, "#c2b194");
addBox(0, 2.8, 6.2, 4.8, 0.24, 5.4, "#b8a587");
addBox(-1.15, 0.1, 6.9, 1.25, 0.2, 2.1, "#355364", "الفرشة");
addBox(-1.15, 0.25, 7.6, 0.7, 0.14, 0.45, "#e4dac9");
addBox(-1.15, 0.24, 6.5, 1.18, 0.08, 1.2, "#7b3a34");
addBox(1.25, 0.23, 6.25, 0.34, 0.46, 0.34, "#e0b128", "غالون أصفر");
addBox(1.68, 0.21, 6.45, 0.3, 0.42, 0.3, "#ebe8e1");

// 3. بوابة ولافتة مخيم جمعية الشبان المسيحية
addBox(-3.9, 2.15, -1.0, 0.26, 4.3, 0.26, "#473523");
addBox(3.9, 2.15, -1.0, 0.26, 4.3, 0.26, "#473523");
addBox(0, 3.65, -1.0, 7.6, 1.5, 0.18, "#221b14", "مخيم جمعية الشبان المسيحية");

// 4. كتل العمارات الباطون الرمادية والبيج والركام حول تقاطع الجلاء واليرموك
[
  [-15.2, 4.5, -14.8, 6.8, 9.0, 5.2, "#8f8679"],
  [14.2, 3.9, -15.2, 7.8, 7.8, 5.2, "#a39682"],
  [-15.6, 2.8, -3.5, 5.0, 5.6, 6.2, "#787067"],
  [14.8, 3.3, -4.2, 5.8, 6.6, 6.0, "#918574"]
].forEach(([bx, by, bz, bw, bh, bd, col]) => {
  addBox(bx, by, bz, bw, bh, bd, col);
  addBox(bx + 0.45, bh + 0.4, bz, bw * 0.52, 1.05, bd * 0.58, "#5d564e");
});
for (let i = 0; i < 24; i++) {
  const angle = i * 0.88;
  const radius = 10.6 + (i % 4) * 2.1;
  addBox(Math.cos(angle) * radius, 0.22, -8.5 + Math.sin(angle) * radius, 0.82, 0.44, 0.65, "#9c9387");
}

// 5. صفوف خيام متراصة داخل ساحة الجمعية (أبيض وبيج ورمادي مغبّر) + بقعة شجر خضراء غامقة
[
  [-7.2, -7.2, "#ddd6c7", "صفوف خيام الجيران"],
  [-4.6, -7.2, "#c8bead", ""],
  [-7.2, -10.2, "#b8afa0", ""],
  [-4.6, -10.2, "#dcd4c4", ""],
  [-7.2, -13.2, "#cfc6b6", ""],
  [-4.6, -13.2, "#bfb6a7", ""]
].forEach(([tx, tz, col, lbl]) => {
  addBox(tx, 1.08, tz, 2.15, 2.16, 2.25, col, lbl);
});
// بقعة الشجر الصغيرة بطرف الساحة كما في صورة القمر الصناعي
[
  [-2.6, -14.8, 1.6],
  [-1.2, -15.6, 1.35]
].forEach(([tx, tz, sz]) => {
  addBox(tx, 0.75, tz, 0.34, 1.5, 0.34, "#4b3928");
  addBox(tx, 1.95, tz, sz, sz * 0.85, sz, "#2f4a2c");
});

// 6. صهريج المي مطابق لصورة المستخدم: خزان ستانلس فضي لامع، كابينة بيضاء مغبّرة، خرطوم خلفي وغالونات صفراء وبيضاء
addBox(8.6, 1.52, -7.6, 2.05, 1.62, 4.35, "#c5cbd0", "صهريج المي الفضي");
addBox(8.6, 2.38, -7.6, 1.35, 0.14, 3.85, "#dde2e6");
addBox(8.6, 1.42, -4.55, 1.98, 1.68, 1.68, "#e6e2d8"); // الكابينة البيضاء المغبّرة
addBox(8.6, 1.72, -3.69, 1.66, 0.62, 0.08, "#58707d"); // الزجاج الأمامي
// العجلات
[-8.8, -6.5, -4.4].forEach((wz) => {
  addBox(7.52, 0.38, wz, 0.28, 0.76, 0.76, "#24211e");
  addBox(9.68, 0.38, wz, 0.28, 0.76, 0.76, "#24211e");
});
// خرطوم التعبئة الخلفي + غالونات صفراء وبيضاء متجمعة ورا الصهريج
addBox(8.6, 0.95, -9.98, 0.12, 1.25, 0.12, "#2f3336");
addBox(8.05, 0.24, -10.35, 0.34, 0.46, 0.34, "#e0b128");
addBox(8.48, 0.24, -10.52, 0.34, 0.46, 0.34, "#e6b82e");
addBox(9.05, 0.22, -10.35, 0.3, 0.42, 0.3, "#ece9e2");
addBox(7.35, 0.24, -9.45, 0.34, 0.46, 0.34, "#e0b128");
// أشخاص عند مؤخرة الصهريج يعبيّون الغالونات
[
  [7.85, -10.65, "#6b2626"],
  [9.25, -10.6, "#26435c"],
  [7.15, -9.85, "#4c5c38"]
].forEach(([px, pz, shirt]) => {
  addBox(px, 0.82, pz, 0.44, 0.72, 0.28, shirt);
  addBox(px, 1.38, pz, 0.28, 0.28, 0.28, "#c99a74");
});

// 7. موقد الحطب
addBox(0, 0.14, -12.6, 1.15, 0.28, 1.15, "#59524b");
const flameBox = { x: 0, y: 0.62, z: -12.6, w: 0.62, h: 0.88, d: 0.62, col: "#f47f22", label: "موقد الحطب", castShadow: false };
boxes.push(flameBox);
addBox(0, 0.65, -12.6, 0.56, 0.42, 0.56, "#2c3033", "", false);

// 8. طاولة المبادرة مع غالونات صفراء وبيضاء
addBox(0, 0.95, -6.4, 2.25, 0.14, 1.1, "#6d4f30", "نقطة المبادرة");
addBox(-0.9, 0.47, -6.4, 0.14, 0.95, 0.14, "#4a3520");
addBox(0.9, 0.47, -6.4, 0.14, 0.95, 0.14, "#4a3520");
addBox(-0.55, 1.24, -6.4, 0.32, 0.44, 0.32, "#e0b128");
addBox(0.0, 1.24, -6.4, 0.32, 0.44, 0.32, "#ebe8e1");
addBox(0.55, 1.24, -6.4, 0.32, 0.44, 0.32, "#e0b128");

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
  { idx: [0, 1, 2, 3], f: 0.92 },
  { idx: [4, 5, 6, 7], f: 0.7 },
  { idx: [0, 4, 7, 3], f: 0.78 },
  { idx: [1, 5, 6, 2], f: 1.04 },
  { idx: [3, 2, 6, 7], f: 1.1 }
];

function render(now) {
  const w = canvas.width;
  const h = canvas.height;
  // إضاءة شمس العصر المنخفضة الدافئة المطابقة لصورة الصهريج
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.52);
  sky.addColorStop(0, "#7c8894");
  sky.addColorStop(1, "#d9c3a3");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.5);

  const grd = ctx.createLinearGradient(0, h * 0.5, 0, h);
  grd.addColorStop(0, "#a89275");
  grd.addColorStop(1, "#6d5942");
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
      const shiftX = -b.h * 0.65;
      const shiftZ = -b.h * 0.28;
      const sPts = [
        project(b.x - hw, 0.02, b.z + hd, eyeY),
        project(b.x + hw, 0.02, b.z + hd, eyeY),
        project(b.x + hw + shiftX, 0.02, b.z - hd + shiftZ, eyeY),
        project(b.x - hw + shiftX, 0.02, b.z - hd + shiftZ, eyeY)
      ];
      if (sPts.every(Boolean)) {
        const depth = sPts.reduce((s, p) => s + p.rz, 0) / 4 + 0.5;
        faces.push({ pts: sPts, depth, color: "rgba(22,16,10,0.34)" });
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
      if (lp && lp.rz < 32) {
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
    state.x = Math.max(-12, Math.min(12, state.x - Math.sin(state.yaw) * speed));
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
