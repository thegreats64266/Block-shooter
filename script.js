const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ZOOM = 0.72;
let worldWidth = window.innerWidth / ZOOM;
let worldHeight = window.innerHeight / ZOOM;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  worldWidth = canvas.width / ZOOM;
  worldHeight = canvas.height / ZOOM;
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

const SAVE_KEY = "crosshair_block_shooter_save_v1";
const OWNER_LOCK_KEY = "cbs_owner_pc_token_v1";
const OWNER_COOKIE_NAME = "cbs_owner_pc_perm";
const OWNER_SIGNATURE = "OWNER-PC-LOCKED-9F4A2C";
const GH_SESSION_KEY = "cbs_github_session_v1";
const MATCH_DURATION_FRAMES = 90 * 60;

let inMenu = true;
let gameMode = "solo";
let matchTimer = MATCH_DURATION_FRAMES;
let matchEnded = false;
let nextBlockUid = 1;

const myPeerId = "p_" + Math.random().toString(36).slice(2, 9);
let playerName = "Player-" + myPeerId.slice(2, 5).toUpperCase();
let roomCode = "ARENA1";
let mpChannel = null;
const mpPeers = {};
let syncTick = 0;
let githubUser = null;

let score = 0;
let highScore = 0;
let runCash = 0;
let totalPoints = 0;
let dots = 0;
let lives = 5;
let combo = 0;
let sfxEnabled = true;
let gameOver = false;
let shopOpen = false;
let spawnTimer = 0;
let runStartBest = 0;
let runBlocksDestroyed = 0;
let runShotsFired = 0;
let runShotsHit = 0;
let runMaxCombo = 0;
let runCashEarned = 0;
let runDotsEarned = 0;
let runGoldBroken = 0;
let runArmorBroken = 0;
let runBombBroken = 0;
let runFrames = 0;

let chColor = "#00f5d4";
let chShape = "ring";

const dev = {
  unlocked: false,
  panelVisible: false,
  godMode: false,
  autoAim: false,
  aimSpeed: 0.50,
  fireCooldown: 0,
  buffer: "",
  customBlocks: false,
  maxBlocks: 20,
  blockSize: 140,
  speedMult: 1.0,
  crosshairSize: null
};

function readOwnerCookie() {
  try {
    const match = document.cookie.match(new RegExp("(?:^|; )" + OWNER_COOKIE_NAME + "=([^;]*)"));
    return match ? decodeURIComponent(match[1]) : "";
  } catch (err) {
    return "";
  }
}

function writePermanentOwnerToken() {
  try {
    localStorage.setItem(OWNER_LOCK_KEY, OWNER_SIGNATURE);
  } catch (err) {}
  try {
    document.cookie = OWNER_COOKIE_NAME + "=" + encodeURIComponent(OWNER_SIGNATURE) + "; max-age=315360000; path=/; SameSite=Lax";
  } catch (err) {}
}

function isOwnerComputer() {
  let lsMatch = false;
  try {
    lsMatch = localStorage.getItem(OWNER_LOCK_KEY) === OWNER_SIGNATURE;
  } catch (err) {}
  const ckMatch = readOwnerCookie() === OWNER_SIGNATURE;
  if (lsMatch || ckMatch) {
    writePermanentOwnerToken();
    return true;
  }
  return false;
}

function updateOwnerUI() {
  const statusEl = document.getElementById("owner-status-text");
  const btnEl = document.getElementById("owner-bind-btn");
  if (!statusEl || !btnEl) return;
  if (isOwnerComputer()) {
    statusEl.textContent = "Dev Mode: Permanent on This PC (Survives Logout — 12345678)";
    statusEl.style.color = "#00f5d4";
    btnEl.style.display = "none";
  } else {
    statusEl.textContent = "Dev Mode: Permanent on Owner PC";
    statusEl.style.color = "#94a3b8";
    btnEl.style.display = "inline-block";
    btnEl.textContent = "Bind This PC Permanently";
    btnEl.onclick = bindOwnerDevice;
  }
}

function bindOwnerDevice() {
  writePermanentOwnerToken();
  updateOwnerUI();
}

function updateGitHubUI() {
  const outEl = document.getElementById("gh-logged-out");
  const inEl = document.getElementById("gh-logged-in");
  const avatarEl = document.getElementById("gh-avatar");
  const labelEl = document.getElementById("gh-user-label");
  if (!outEl || !inEl) return;

  if (githubUser && githubUser.login) {
    outEl.style.display = "none";
    inEl.style.display = "flex";
    labelEl.textContent = "@" + githubUser.login;
    if (githubUser.avatar) {
      avatarEl.src = githubUser.avatar;
      avatarEl.style.display = "block";
    } else {
      avatarEl.style.display = "none";
    }
  } else {
    outEl.style.display = "flex";
    inEl.style.display = "none";
  }
}

function loadGitHubSession() {
  try {
    const raw = localStorage.getItem(GH_SESSION_KEY);
    if (raw) githubUser = JSON.parse(raw);
  } catch (err) {}
  updateGitHubUI();
}

async function loginWithGitHub() {
  const input = document.getElementById("gh-username-input");
  const clean = input ? input.value.trim().replace(/^@/, "") : "";
  if (!clean) return;

  let profile = { login: clean, name: clean, avatar: "" };
  try {
    const res = await fetch("https://api.github.com/users/" + encodeURIComponent(clean));
    if (res.ok) {
      const data = await res.json();
      profile = {
        login: data.login || clean,
        name: data.name || data.login || clean,
        avatar: data.avatar_url || ""
      };
    }
  } catch (err) {}

  githubUser = profile;
  playerName = profile.login.slice(0, 16);
  const nameInput = document.getElementById("menu-player-name");
  if (nameInput) nameInput.value = playerName;

  try {
    localStorage.setItem(GH_SESSION_KEY, JSON.stringify(profile));
  } catch (err) {}
  saveProgress();
  updateGitHubUI();
  updateOwnerUI();
}

function logoutGitHub() {
  githubUser = null;
  try {
    localStorage.removeItem(GH_SESSION_KEY);
  } catch (err) {}
  if (isOwnerComputer()) {
    writePermanentOwnerToken();
  }
  updateGitHubUI();
  updateOwnerUI();
}

function saveProgress() {
  if (dev.unlocked) return;
  try {
    const savedNodes = {};
    for (const key in skillNodes) {
      savedNodes[key] = {
        level: skillNodes[key].level,
        cost: skillNodes[key].cost
      };
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      highScore,
      totalPoints,
      dots,
      playerName,
      roomCode,
      nodes: savedNodes
    }));
  } catch (err) {}
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.highScore === "number") highScore = data.highScore;
    if (typeof data.totalPoints === "number") totalPoints = data.totalPoints;
    if (typeof data.dots === "number") dots = data.dots;
    if (typeof data.playerName === "string" && data.playerName.trim()) playerName = data.playerName.trim();
    if (typeof data.roomCode === "string" && data.roomCode.trim()) roomCode = data.roomCode.trim().toUpperCase();
    if (data.nodes) {
      for (const key in data.nodes) {
        if (skillNodes[key]) {
          skillNodes[key].level = data.nodes[key].level || 0;
          skillNodes[key].cost = data.nodes[key].cost || skillNodes[key].cost;
        }
      }
    }
  } catch (err) {}
}

function resetSavedProgress() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (err) {}
  highScore = 0;
  totalPoints = 0;
  dots = 0;
  for (const key in skillNodes) {
    skillNodes[key].level = 0;
  }
  applyAllStats();
  refreshCustomHUD();
  if (gameOver) renderSkillTree();
}

function setDevCrosshairSize(raw) {
  if (!isOwnerComputer()) return;
  const clean = String(raw).trim().toLowerCase();
  if (!clean) {
    dev.crosshairSize = null;
    applyAllStats();
    return;
  }
  if (clean === "infinity" || clean === "inf" || clean === "∞") {
    dev.crosshairSize = Infinity;
    applyAllStats();
    return;
  }
  const num = parseFloat(clean);
  if (!isNaN(num) && num >= 1) {
    dev.crosshairSize = num;
    applyAllStats();
  }
}

function activateDevMode() {
  if (!isOwnerComputer()) {
    popups.push({
      x: crosshair.x,
      y: crosshair.y - 30,
      text: "OWNER PC ONLY",
      life: 65
    });
    return;
  }
  dev.unlocked = true;
  dev.panelVisible = true;
  dev.godMode = true;
  score = 999999;
  runCash = 999999;
  totalPoints = 999999;
  dots = 999999;
  lives = Infinity;

  document.getElementById("dev-panel").classList.add("open");
  document.getElementById("dev-god-btn").classList.add("active");
  document.getElementById("dev-god-btn").textContent = "God Mode (Inf Lives): ON";

  refreshCustomHUD();
  if (shopOpen) updateRunShopUI();
  if (gameOver) renderSkillTree();

  popups.push({
    x: crosshair.x,
    y: crosshair.y - 30,
    text: "DEV MODE UNLOCKED!",
    life: 80
  });
}

function updateDevSliders() {
  if (!dev.unlocked) return;
  dev.aimSpeed = parseFloat(document.getElementById("dev-slider-aim").value);
  const aimLabel = dev.aimSpeed >= 1
    ? "1.00 (Instant)"
    : dev.aimSpeed.toFixed(2) + (dev.aimSpeed <= 0.2 ? " (Slow)" : dev.aimSpeed <= 0.6 ? " (Fast)" : " (Rapid)");
  document.getElementById("dev-val-aim").textContent = aimLabel;

  dev.customBlocks = true;
  dev.maxBlocks = parseInt(document.getElementById("dev-slider-max").value, 10);
  dev.blockSize = parseInt(document.getElementById("dev-slider-size").value, 10);
  dev.speedMult = parseFloat(document.getElementById("dev-slider-speed").value);

  document.getElementById("dev-val-max").textContent = dev.maxBlocks;
  document.getElementById("dev-val-size").textContent = `${dev.blockSize}px`;
  document.getElementById("dev-val-speed").textContent = `${dev.speedMult.toFixed(1)}x`;

  while (blocks.length > dev.maxBlocks) {
    blocks.pop();
  }
  for (let i = 0; i < blocks.length; i++) {
    blocks[i].size = dev.blockSize;
    blocks[i].x = Math.min(blocks[i].x, Math.max(0, worldWidth - blocks[i].size));
  }
}

function resetDevSettings() {
  dev.crosshairSize = null;
  dev.aimSpeed = 0.50;
  dev.customBlocks = false;
  dev.maxBlocks = 20;
  dev.blockSize = 140;
  dev.speedMult = 1.0;

  document.getElementById("dev-input-chsize").value = "";
  document.getElementById("dev-slider-aim").value = 0.50;
  document.getElementById("dev-slider-max").value = 20;
  document.getElementById("dev-slider-size").value = 140;
  document.getElementById("dev-slider-speed").value = 1.0;

  document.getElementById("dev-val-aim").textContent = "0.50 (Fast)";
  document.getElementById("dev-val-max").textContent = "20";
  document.getElementById("dev-val-size").textContent = "140px";
  document.getElementById("dev-val-speed").textContent = "1.0x";
  applyAllStats();
}

function toggleDevGod() {
  if (!dev.unlocked) return;
  dev.godMode = !dev.godMode;
  lives = dev.godMode ? Infinity : getStartingLives();
  const btn = document.getElementById("dev-god-btn");
  btn.textContent = `God Mode (Inf Lives): ${dev.godMode ? "ON" : "OFF"}`;
  btn.classList.toggle("active", dev.godMode);
}

function toggleDevAutoAim() {
  if (!dev.unlocked) return;
  dev.autoAim = !dev.autoAim;
  dev.fireCooldown = 0;
  if (!dev.autoAim) applyAllStats();
  const btn = document.getElementById("dev-auto-btn");
  btn.textContent = `Auto-Aim & Shoot: ${dev.autoAim ? "ON" : "OFF"}`;
  btn.classList.toggle("active", dev.autoAim);
}

function devMaxAll() {
  if (!dev.unlocked) return;
  for (const key in skillNodes) {
    skillNodes[key].level = skillNodes[key].max;
  }
  runUpgrades.blast.level = runUpgrades.blast.max;
  runUpgrades.lag.level = runUpgrades.lag.max;
  runUpgrades.multi.level = runUpgrades.multi.max;
  applyAllStats();
  refreshCustomHUD();
  if (shopOpen) updateRunShopUI();
  if (gameOver) renderSkillTree();
}

function devNuke() {
  if (!dev.unlocked) return;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    spawnBurst(b.x + b.size / 2, b.y + b.size / 2, b.color);
    shots.push({ x: b.x + b.size / 2, y: b.y + b.size / 2, radius: 55, hit: true, life: 16 });
  }
  blocks.length = 0;
}

function devOpenTree() {
  if (!dev.unlocked) return;
  gameOver = true;
  shopOpen = false;
  document.getElementById("run-shop").classList.remove("open");
  document.getElementById("run-stats-screen").classList.remove("open");
  renderSkillTree();
  document.getElementById("skill-tree-screen").classList.add("open");
  resetTreeView();
}

let audioCtx = null;
let musicPlaying = false;
let trackIndex = 0;
let stepTimer = null;
const customAudioEl = new Audio();
const customPlaylist = [];

const synthScales = [
  [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25],
  [220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33],
  [293.66, 329.63, 349.23, 440.00, 466.16, 587.33, 659.25, 698.46],
  [196.00, 246.94, 293.66, 369.99, 392.00, 493.88, 587.33, 739.99],
  [246.94, 277.18, 329.63, 369.99, 440.00, 493.88, 554.37, 659.25],
  [174.61, 220.00, 261.63, 349.23, 440.00, 523.25, 659.25, 698.46]
];

const drumPatterns = [
  { kick: "1000100010001000", hat: "0010001000100010" },
  { kick: "1001001010010010", hat: "1010101110101011" },
  { kick: "1000001010100010", hat: "1101101111011011" },
  { kick: "1010101010101010", hat: "0101010101010111" }
];

const melodyRhythms = [
  "1010110110101100",
  "1101011011010100",
  "1001101010011011",
  "1110101011101000",
  "1010110110011010"
];

const chordRoots = "0342";

function getBuiltInTrackCount() {
  if (skillNodes.musicplus.level > 0 || dev.unlocked) return 50;
  if (skillNodes.music.level > 0) return 10;
  return 1;
}

function getTotalTracks() {
  return getBuiltInTrackCount() + customPlaylist.length;
}

function updateMusicLabel() {
  const builtIn = getBuiltInTrackCount();
  const total = getTotalTracks();
  if (trackIndex >= total) trackIndex = 0;

  const lbl = document.getElementById("music-track-label");
  if (trackIndex >= builtIn) {
    const cIdx = trackIndex - builtIn;
    lbl.textContent = "Own: " + customPlaylist[cIdx].name.slice(0, 15);
  } else {
    lbl.textContent = `Track ${trackIndex + 1} / ${total}`;
  }
}

function triggerTone(freq, wave, duration, volume, slideTo) {
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);

  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

function triggerHiHat(volume) {
  const now = audioCtx.currentTime;
  const bufferSize = Math.floor(audioCtx.sampleRate * 0.04);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 6000;

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  noise.start(now);
}

function playSynthStep(step) {
  if (!musicPlaying || trackIndex >= getBuiltInTrackCount()) return;

  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();

  const s16 = step % 16;
  const bar = Math.floor(step / 16) % 4;
  const scale = synthScales[trackIndex % synthScales.length];
  const drums = drumPatterns[trackIndex % drumPatterns.length];
  const rhythm = melodyRhythms[(trackIndex * 3) % melodyRhythms.length];

  if (drums.kick[s16] === "1") triggerTone(135, "sine", 0.14, 0.09, 38);
  if (drums.hat[s16] === "1") triggerHiHat(0.025);

  const rootIdx = Number(chordRoots[(bar + trackIndex) % chordRoots.length]);
  if (s16 % 2 === 0) {
    const bassOctave = (s16 % 4 === 2 && trackIndex % 2 === 1) ? 0.5 : 0.25;
    triggerTone(scale[rootIdx] * bassOctave, "sawtooth", 0.16, 0.032);
  }

  if (rhythm[s16] === "1") {
    const phraseOffset = (trackIndex * 7 + s16 * 2 + (bar === 3 ? 2 : 0)) % scale.length;
    const noteFreq = scale[phraseOffset] * (s16 === 14 ? 2 : 1);
    const leadWave = trackIndex % 3 === 0 ? "triangle" : trackIndex % 3 === 1 ? "square" : "sine";
    triggerTone(noteFreq, leadWave, 0.19, 0.042);
  }
}

function startTrackPlayback() {
  clearInterval(stepTimer);
  customAudioEl.pause();
  updateMusicLabel();

  const builtIn = getBuiltInTrackCount();
  if (trackIndex >= builtIn) {
    const fileObj = customPlaylist[trackIndex - builtIn];
    customAudioEl.src = fileObj.url;
    customAudioEl.loop = true;
    customAudioEl.play();
  } else {
    let step = 0;
    const tempo = Math.max(105, 165 - (trackIndex % 10) * 6);
    playSynthStep(step++);
    stepTimer = setInterval(() => playSynthStep(step++), tempo);
  }
}

function toggleMusic() {
  musicPlaying = !musicPlaying;
  const btn = document.getElementById("music-toggle-btn");
  btn.textContent = musicPlaying ? "⏸ Pause" : "▶ Play";
  if (musicPlaying) {
    startTrackPlayback();
  } else {
    clearInterval(stepTimer);
    customAudioEl.pause();
  }
}

function toggleSfx() {
  sfxEnabled = !sfxEnabled;
  const btn = document.getElementById("sfx-toggle-btn");
  btn.textContent = `SFX: ${sfxEnabled ? "ON" : "OFF"}`;
  btn.classList.toggle("muted", !sfxEnabled);
}

function nextTrack() {
  trackIndex = (trackIndex + 1) % getTotalTracks();
  updateMusicLabel();
  if (musicPlaying) startTrackPlayback();
}

function prevTrack() {
  const total = getTotalTracks();
  trackIndex = (trackIndex - 1 + total) % total;
  updateMusicLabel();
  if (musicPlaying) startTrackPlayback();
}

function loadCustomMusic(files) {
  for (let i = 0; i < files.length; i++) {
    customPlaylist.push({ name: files[i].name, url: URL.createObjectURL(files[i]) });
  }
  const builtIn = getBuiltInTrackCount();
  trackIndex = builtIn + customPlaylist.length - 1;
  musicPlaying = true;
  document.getElementById("music-toggle-btn").textContent = "⏸ Pause";
  startTrackPlayback();
}

function setChColor(col) {
  chColor = col;
}

function refreshCustomHUD() {
  const hasMultiTracks = getTotalTracks() > 1;
  const hasMusicPlus = skillNodes.musicplus.level > 0 || dev.unlocked;
  const hasColor = skillNodes.chcolor.level > 0 || dev.unlocked;
  const hasShape = skillNodes.chcustom.level > 0 || dev.unlocked;

  document.getElementById("music-prev-btn").style.display = hasMultiTracks ? "inline-block" : "none";
  document.getElementById("music-next-btn").style.display = hasMultiTracks ? "inline-block" : "none";
  document.getElementById("music-upload-btn").style.display = hasMusicPlus ? "inline-block" : "none";
  document.getElementById("ui-ch-color").style.display = hasColor ? "flex" : "none";
  document.getElementById("ui-ch-shape").style.display = hasShape ? "flex" : "none";
  updateMusicLabel();
}

const runUpgrades = {
  blast: { level: 0, max: 4, cost: 8 },
  lag: { level: 0, max: 4, cost: 8 },
  multi: { level: 0, max: 2, cost: 14 },
  life: { cost: 12 }
};

const slowMo = {
  activeTimer: 0,
  cooldownTimer: 0,
  maxCooldown: 480
};

const skillNodes = {
  core: { id: "core", name: "Steady Hands", desc: "Cuts reticle lag so your crosshair tracks your mouse faster.", x: 1400, y: 340, level: 0, max: 5, cost: 1, parent: null },
  chcolor: { id: "chcolor", name: "Chroma Reticle", desc: "Unlocks custom crosshair colors including animated RGB.", x: 1120, y: 120, level: 0, max: 1, cost: 1, parent: "core" },
  chcustom: { id: "chcustom", name: "Custom Crosshair", desc: "Unlocks 5 selectable crosshair styles in your HUD.", x: 780, y: 120, level: 0, max: 1, cost: 2, parent: "chcolor" },
  music: { id: "music", name: "Arcade Radio", desc: "Expands your music player from 1 track to 10 tracks.", x: 1680, y: 120, level: 0, max: 1, cost: 1, parent: "core" },
  musicplus: { id: "musicplus", name: "Music Plus", desc: "Adds 40 more tracks (50 total) and lets you upload your own music.", x: 2020, y: 120, level: 0, max: 1, cost: 2, parent: "music" },
  blast: { id: "blast", name: "Heavy Rounds", desc: "Widens each shot's impact zone so grazing shots still connect.", x: 760, y: 620, level: 0, max: 5, cost: 1, parent: "core" },
  multi: { id: "multi", name: "Split Chamber", desc: "Adds extra spread reticles so one click hits multiple blocks.", x: 420, y: 960, level: 0, max: 3, cost: 2, parent: "blast" },
  shockwave: { id: "shockwave", name: "Concussion Blast", desc: "Drastically increases impact radius on every fired round.", x: 840, y: 960, level: 0, max: 3, cost: 2, parent: "blast" },
  cluster: { id: "cluster", name: "Wide Formation", desc: "Spreads your extra reticles wider to cover more lanes.", x: 240, y: 1320, level: 0, max: 3, cost: 3, parent: "multi" },
  ricochet: { id: "ricochet", name: "Chain Shrapnel", desc: "Every hit blasts a random nearby block on screen.", x: 560, y: 1320, level: 0, max: 2, cost: 3, parent: "multi" },
  megablast: { id: "megablast", name: "Seismic Core", desc: "Pushes your impact radius to massive proportions.", x: 880, y: 1320, level: 0, max: 2, cost: 3, parent: "shockwave" },
  life: { id: "life", name: "Reinforced Base", desc: "Grants +1 permanent life at the start of every run.", x: 1400, y: 660, level: 0, max: 5, cost: 2, parent: "core" },
  secondwind: { id: "secondwind", name: "Emergency Shield", desc: "Adds +2 extra starting lives on top of Reinforced Base.", x: 1240, y: 1040, level: 0, max: 2, cost: 3, parent: "life" },
  bounty: { id: "bounty", name: "Salvage Bounty", desc: "Earn +$1 extra Armory cash per block destroyed.", x: 1560, y: 1040, level: 0, max: 3, cost: 2, parent: "life" },
  startcash: { id: "startcash", name: "War Chest", desc: "Start every run with +$10 Armory cash ready to spend.", x: 1560, y: 1400, level: 0, max: 3, cost: 3, parent: "bounty" },
  specials: { id: "specials", name: "Lucky Drops", desc: "Boosts how often Gold, Armor, and Bomb blocks spawn.", x: 1240, y: 1400, level: 0, max: 4, cost: 2, parent: "bounty" },
  chill: { id: "chill", name: "Gravity Drag", desc: "Slows down how fast blocks fall toward the bottom.", x: 2040, y: 620, level: 0, max: 4, cost: 1, parent: "core" },
  slowmo: { id: "slowmo", name: "Bullet Time", desc: "Press Space or Right-Click to slow falling blocks to a crawl.", x: 1920, y: 960, level: 0, max: 4, cost: 2, parent: "chill" },
  quickcool: { id: "quickcool", name: "Overclock", desc: "Reduces Bullet Time recharge cooldown after each use.", x: 2360, y: 960, level: 0, max: 3, cost: 2, parent: "chill" },
  deepfreeze: { id: "deepfreeze", name: "Stasis Field", desc: "Makes Bullet Time slow blocks down even more.", x: 1920, y: 1320, level: 0, max: 2, cost: 3, parent: "slowmo" },
  hyperdrive: { id: "hyperdrive", name: "Zero-Lag Reflex", desc: "Removes almost all remaining crosshair drag.", x: 2420, y: 1320, level: 0, max: 2, cost: 3, parent: "quickcool" }
};

const treeCam = { x: 0, y: 0, zoom: 0.65, dragging: false, lastX: 0, lastY: 0 };
const treeViewport = document.getElementById("tree-viewport");
const treeWorld = document.getElementById("tree-world");

function updateTreeTransform() {
  treeWorld.style.transform = `translate(${treeCam.x}px, ${treeCam.y}px) scale(${treeCam.zoom})`;
  document.getElementById("zoom-readout").textContent = `${Math.round(treeCam.zoom * 100)}%`;
}

function resetTreeView() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  treeCam.zoom = Math.min(0.72, Math.max(0.42, vw / 2900));
  treeCam.x = (vw - 2800 * treeCam.zoom) / 2;
  treeCam.y = Math.max(40, (vh - 1550 * treeCam.zoom) / 2);
  updateTreeTransform();
}

function zoomTree(delta, clientX, clientY) {
  const cx = clientX !== undefined ? clientX : window.innerWidth / 2;
  const cy = clientY !== undefined ? clientY : window.innerHeight / 2;
  const prevZoom = treeCam.zoom;
  treeCam.zoom = Math.max(0.25, Math.min(1.8, treeCam.zoom + delta));
  treeCam.x = cx - ((cx - treeCam.x) / prevZoom) * treeCam.zoom;
  treeCam.y = cy - ((cy - treeCam.y) / prevZoom) * treeCam.zoom;
  updateTreeTransform();
}

treeViewport.addEventListener("wheel", (e) => {
  e.preventDefault();
  zoomTree(e.deltaY < 0 ? 0.1 : -0.1, e.clientX, e.clientY);
}, { passive: false });

treeViewport.addEventListener("mousedown", (e) => {
  if (e.target.closest(".node") || e.target.closest(".zoom-btn") || e.target.closest(".play-again-btn")) return;
  treeCam.dragging = true;
  treeCam.lastX = e.clientX;
  treeCam.lastY = e.clientY;
});

window.addEventListener("mousemove", (e) => {
  if (treeCam.dragging) {
    treeCam.x += e.clientX - treeCam.lastX;
    treeCam.y += e.clientY - treeCam.lastY;
    treeCam.lastX = e.clientX;
    treeCam.lastY = e.clientY;
    updateTreeTransform();
  }
  if (!dev.autoAim) {
    mouse.x = e.clientX / ZOOM;
    mouse.y = e.clientY / ZOOM;
  }
});

window.addEventListener("mouseup", () => {
  treeCam.dragging = false;
});

const mouse = { x: worldWidth / 2, y: worldHeight / 2 };
const crosshair = {
  x: worldWidth / 2,
  y: worldHeight / 2,
  lag: 0.14,
  hitRadius: 6
};

const blocks = [];
const shots = [];
const popups = [];
const particles = [];

function connectRoomChannel() {
  if (mpChannel) {
    try { mpChannel.close(); } catch (err) {}
    mpChannel = null;
  }
  for (const k in mpPeers) delete mpPeers[k];
  if (gameMode === "solo" || typeof BroadcastChannel === "undefined") return;

  mpChannel = new BroadcastChannel("cbs_room_" + roomCode + "_" + gameMode);
  mpChannel.onmessage = (e) => {
    const msg = e.data;
    if (!msg || msg.peerId === myPeerId) return;
    const now = Date.now();

    if (msg.type === "state") {
      mpPeers[msg.peerId] = {
        name: msg.name,
        score: msg.score,
        cx: msg.cx,
        cy: msg.cy,
        color: msg.color,
        seen: now
      };
    } else if (msg.type === "spawn" && gameMode === "team" && !inMenu && !matchEnded) {
      if (!blocks.some((b) => b.uid === msg.block.uid)) {
        blocks.push(msg.block);
      }
    } else if (msg.type === "destroy" && gameMode === "team") {
      const idx = blocks.findIndex((b) => b.uid === msg.uid);
      if (idx !== -1) {
        const rem = blocks.splice(idx, 1)[0];
        spawnBurst(rem.x + rem.size / 2, rem.y + rem.size / 2, rem.color);
      }
    }
  };
}

function broadcastMessage(payload) {
  if (!mpChannel) return;
  try {
    mpChannel.postMessage(Object.assign({ peerId: myPeerId }, payload));
  } catch (err) {}
}

function formatTimer(frames) {
  const secs = Math.max(0, Math.ceil(frames / 60));
  const m = String(Math.floor(secs / 60)).padStart(2, "0");
  const s = String(secs % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function getSortedStandings() {
  const now = Date.now();
  const list = [{ peerId: myPeerId, name: playerName, score: dev.unlocked ? 999999 : score, me: true }];
  for (const id in mpPeers) {
    if (now - mpPeers[id].seen < 4500) {
      list.push({ peerId: id, name: mpPeers[id].name, score: mpPeers[id].score, me: false });
    } else {
      delete mpPeers[id];
    }
  }
  list.sort((a, b) => b.score - a.score);
  return list;
}

function updateMpBoardUI() {
  const board = document.getElementById("mp-board");
  if (inMenu || gameMode === "solo") {
    board.classList.remove("open");
    return;
  }
  board.classList.add("open");
  document.getElementById("mp-mode-badge").textContent = gameMode === "royale" ? "BATTLE ROYALE" : "TEAM MODE";
  document.getElementById("mp-timer").textContent = formatTimer(matchTimer);
  document.getElementById("mp-room-label").textContent = `Room: ${roomCode}`;

  const standings = getSortedStandings();
  const rowsEl = document.getElementById("mp-rows");
  if (gameMode === "team") {
    const teamTotal = standings.reduce((acc, p) => acc + p.score, 0);
    rowsEl.innerHTML = `<div class="mp-row me"><strong>TEAM TOTAL</strong><strong>${teamTotal}</strong></div>` +
      standings.map((p) => `<div class="mp-row${p.me ? " me" : ""}"><span>${p.name}</span><span>${p.score}</span></div>`).join("");
  } else {
    rowsEl.innerHTML = standings
      .map((p, idx) => `<div class="mp-row${p.me ? " me" : ""}"><span>#${idx + 1} ${p.name}</span><span>${p.score}</span></div>`)
      .join("");
  }
}

function startSelectedMode(mode) {
  const nameInput = document.getElementById("menu-player-name");
  const roomInput = document.getElementById("menu-room-code");
  if (nameInput && nameInput.value.trim()) playerName = nameInput.value.trim().slice(0, 16);
  if (roomInput && roomInput.value.trim()) roomCode = roomInput.value.trim().toUpperCase().slice(0, 12);
  saveProgress();

  gameMode = mode;
  inMenu = false;
  matchEnded = false;
  document.getElementById("main-menu").classList.remove("open");
  document.getElementById("match-result").classList.remove("open");
  connectRoomChannel();
  startNewRun();
  updateMpBoardUI();
}

function rematchCurrentMode() {
  document.getElementById("match-result").classList.remove("open");
  matchEnded = false;
  startNewRun();
}

function returnToMenu() {
  inMenu = true;
  gameOver = false;
  matchEnded = false;
  shopOpen = false;
  if (mpChannel) {
    try { mpChannel.close(); } catch (err) {}
    mpChannel = null;
  }
  document.getElementById("run-shop").classList.remove("open");
  document.getElementById("run-stats-screen").classList.remove("open");
  document.getElementById("skill-tree-screen").classList.remove("open");
  document.getElementById("match-result").classList.remove("open");
  document.getElementById("mp-board").classList.remove("open");
  document.getElementById("main-menu").classList.add("open");
  updateOwnerUI();
}

function endTimedMatch() {
  matchEnded = true;
  gameOver = true;
  const standings = getSortedStandings();
  const titleEl = document.getElementById("result-title");
  const subEl = document.getElementById("result-subtitle");
  const bodyEl = document.getElementById("result-standings");

  if (gameMode === "royale") {
    const winner = standings[0];
    titleEl.textContent = winner.me ? "VICTORY — #1 LEADER!" : `${winner.name} WINS!`;
    subEl.textContent = `Battle Royale Room ${roomCode} finished.`;
    bodyEl.innerHTML = standings
      .map((p, idx) => `<div class="mp-row${p.me ? " me" : ""}"><span>#${idx + 1} ${p.name}</span><span>${p.score} pts</span></div>`)
      .join("");
  } else {
    const teamTotal = standings.reduce((acc, p) => acc + p.score, 0);
    titleEl.textContent = `TEAM SCORE: ${teamTotal}`;
    subEl.textContent = `Shared Team Run in Room ${roomCode} finished.`;
    bodyEl.innerHTML = standings
      .map((p) => `<div class="mp-row${p.me ? " me" : ""}"><span>${p.name}</span><span>${p.score} pts</span></div>`)
      .join("");
  }
  document.getElementById("match-result").classList.add("open");
}

function playGameSfx(type) {
  if (!sfxEnabled) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  if (type === "shoot") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.06);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
  } else if (type === "hit") {
    osc.type = "square";
    osc.frequency.setValueAtTime(240 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.11);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.115);
  } else if (type === "bomb") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.25);
  } else {
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.06);
    osc.frequency.setValueAtTime(783.99, now + 0.12);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
  }

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.26);
}

function spawnBurst(x, y, color) {
  if (particles.length > 140) return;
  for (let i = 0; i < 10; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2.5 + Math.random() * 5.5;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 6 + Math.random() * 7,
      color,
      life: 18 + Math.floor(Math.random() * 10)
    });
  }
}

function rollBlockType() {
  const bonus = skillNodes.specials ? skillNodes.specials.level * 0.04 : 0;
  const r = Math.random();
  if (r < 0.12 + bonus) return "gold";
  if (r < 0.24 + bonus * 1.75) return "armor";
  if (r < 0.32 + bonus * 2.5) return "bomb";
  return "normal";
}

function getComboMultiplier() {
  return Math.min(5, 1 + Math.floor(combo / 5));
}

function getStartingLives() {
  if (dev.godMode || gameMode !== "solo") return Infinity;
  return 5 + skillNodes.life.level + skillNodes.secondwind.level * 2;
}

function applyAllStats() {
  const totalLagLvl = skillNodes.core.level + runUpgrades.lag.level + skillNodes.hyperdrive.level * 3;
  crosshair.lag = Math.min(0.85, 0.14 + totalLagLvl * 0.05);

  if (dev.crosshairSize !== null) {
    crosshair.hitRadius = dev.crosshairSize === Infinity ? 999999 : dev.crosshairSize;
  } else {
    crosshair.hitRadius =
      6 +
      skillNodes.blast.level * 6 +
      skillNodes.shockwave.level * 11 +
      skillNodes.megablast.level * 18 +
      runUpgrades.blast.level * 8;
  }
  slowMo.maxCooldown = dev.unlocked ? 0 : Math.max(150, 480 - skillNodes.quickcool.level * 100);
}

function getShotPoints(cx, cy) {
  const totalShots = Math.min(4, 1 + skillNodes.multi.level + runUpgrades.multi.level);
  const spread = 34 + skillNodes.cluster.level * 12;
  if (totalShots === 1) return [{ x: cx, y: cy }];
  if (totalShots === 2) return [{ x: cx - spread * 0.7, y: cy }, { x: cx + spread * 0.7, y: cy }];
  if (totalShots === 3) {
    return [
      { x: cx, y: cy - spread * 0.75 },
      { x: cx - spread * 0.8, y: cy + spread * 0.6 },
      { x: cx + spread * 0.8, y: cy + spread * 0.6 }
    ];
  }
  return [
    { x: cx, y: cy - spread },
    { x: cx, y: cy + spread },
    { x: cx - spread, y: cy },
    { x: cx + spread, y: cy }
  ];
}

function toggleRunShop() {
  if (inMenu || gameOver) return;
  shopOpen = !shopOpen;
  const el = document.getElementById("run-shop");
  if (shopOpen) {
    updateRunShopUI();
    el.classList.add("open");
  } else {
    el.classList.remove("open");
  }
}

function buyRunItem(type) {
  const item = runUpgrades[type];
  if (!dev.unlocked && runCash < item.cost) return;

  if (type === "life") {
    if (!dev.unlocked) runCash -= item.cost;
    if (lives !== Infinity) lives++;
    item.cost += 4;
  } else if (item.level < item.max) {
    if (!dev.unlocked) runCash -= item.cost;
    item.level++;
    item.cost = Math.round(item.cost * 1.5);
    applyAllStats();
  }
  updateRunShopUI();
}

function updateRunShopUI() {
  document.getElementById("shop-cash").textContent = dev.unlocked ? "Cash: ∞" : `Cash: $${runCash}`;

  const blastBtn = document.getElementById("btn-run-blast");
  document.getElementById("run-lvl-blast").textContent = `(${runUpgrades.blast.level}/${runUpgrades.blast.max})`;
  blastBtn.textContent = runUpgrades.blast.level >= runUpgrades.blast.max ? "MAX" : dev.unlocked ? "FREE" : `$${runUpgrades.blast.cost}`;
  blastBtn.disabled = (!dev.unlocked && runCash < runUpgrades.blast.cost) || runUpgrades.blast.level >= runUpgrades.blast.max;

  const lagBtn = document.getElementById("btn-run-lag");
  document.getElementById("run-lvl-lag").textContent = `(${runUpgrades.lag.level}/${runUpgrades.lag.max})`;
  lagBtn.textContent = runUpgrades.lag.level >= runUpgrades.lag.max ? "MAX" : dev.unlocked ? "FREE" : `$${runUpgrades.lag.cost}`;
  lagBtn.disabled = (!dev.unlocked && runCash < runUpgrades.lag.cost) || runUpgrades.lag.level >= runUpgrades.lag.max;

  const multiBtn = document.getElementById("btn-run-multi");
  document.getElementById("run-lvl-multi").textContent = `(${runUpgrades.multi.level}/${runUpgrades.multi.max})`;
  multiBtn.textContent = runUpgrades.multi.level >= runUpgrades.multi.max ? "MAX" : dev.unlocked ? "FREE" : `$${runUpgrades.multi.cost}`;
  multiBtn.disabled = (!dev.unlocked && runCash < runUpgrades.multi.cost) || runUpgrades.multi.level >= runUpgrades.multi.max;

  const lifeBtn = document.getElementById("btn-run-life");
  lifeBtn.textContent = dev.unlocked ? "FREE" : `$${runUpgrades.life.cost}`;
  lifeBtn.disabled = !dev.unlocked && runCash < runUpgrades.life.cost;
}

function activateSlowMo() {
  if (inMenu || (skillNodes.slowmo.level === 0 && !dev.unlocked) || slowMo.activeTimer > 0 || slowMo.cooldownTimer > 0 || gameOver || shopOpen) return;
  slowMo.activeTimer = 150 + Math.max(1, skillNodes.slowmo.level) * 90;
}

function isNodeUnlocked(node) {
  if (dev.unlocked) return true;
  if (!node.parent) return true;
  return skillNodes[node.parent].level > 0;
}

function getNodeBaseCost(key) {
  const baseCosts = {
    core: 1, chcolor: 1, chcustom: 2, music: 1, musicplus: 2,
    blast: 1, multi: 2, shockwave: 2, cluster: 3, ricochet: 3, megablast: 3,
    life: 2, secondwind: 3, bounty: 2, startcash: 3, specials: 2,
    chill: 1, slowmo: 2, quickcool: 2, deepfreeze: 3, hyperdrive: 3
  };
  return baseCosts[key] || 1;
}

function respecSkillTree() {
  let refund = 0;
  for (const key in skillNodes) {
    const node = skillNodes[key];
    const base = getNodeBaseCost(key);
    for (let lvl = 0; lvl < node.level; lvl++) {
      refund += base + lvl;
    }
    node.level = 0;
    node.cost = base;
  }
  dots += refund;
  saveProgress();
  applyAllStats();
  refreshCustomHUD();
  renderSkillTree();
}

function renderSkillTree() {
  document.getElementById("final-score").textContent = dev.unlocked ? "∞" : score;
  document.getElementById("tree-dots").textContent = dev.unlocked ? "∞" : dots;

  const svg = document.getElementById("tree-lines");
  svg.innerHTML = "";
  treeWorld.querySelectorAll(".node").forEach((el) => el.remove());

  for (const key in skillNodes) {
    const node = skillNodes[key];
    if (!node.parent) continue;
    const parent = skillNodes[node.parent];

    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", parent.x);
    line.setAttribute("y1", parent.y);
    line.setAttribute("x2", node.x);
    line.setAttribute("y2", node.y);

    const parentActive = parent.level > 0 || dev.unlocked;
    const bothActive = parentActive && node.level > 0;
    line.setAttribute("stroke", bothActive ? "#ffd166" : parentActive ? "#00f5d4" : "#384359");
    line.setAttribute("stroke-width", bothActive ? "6" : parentActive ? "4.5" : "3");
    if (!parentActive) line.setAttribute("stroke-dasharray", "8 6");
    svg.appendChild(line);
  }

  for (const key in skillNodes) {
    const node = skillNodes[key];
    const unlocked = isNodeUnlocked(node);
    const maxed = node.level >= node.max;

    const el = document.createElement("div");
    el.className = "node";
    if (!unlocked) el.classList.add("locked");
    else if (maxed) el.classList.add("maxed");
    else if (node.level > 0) el.classList.add("unlocked");

    el.style.left = `${node.x}px`;
    el.style.top = `${node.y}px`;

    let lockHeader = "";
    let statusText = "";
    if (!unlocked) {
      lockHeader = `<div class="lock-badge">🔒 LOCKED</div>`;
      statusText = `Requires ${skillNodes[node.parent].name}`;
    } else if (maxed) {
      statusText = `MAXED (Lv ${node.max})`;
    } else if (dev.unlocked) {
      statusText = `Lv ${node.level}/${node.max} — FREE (DEV)`;
    } else {
      statusText = `Lv ${node.level}/${node.max} — ${node.cost} ${node.cost === 1 ? "Dot" : "Dots"}`;
    }

    el.innerHTML = `${lockHeader}<h4>${node.name}</h4><div class="desc">${node.desc}</div><div class="cost-tag">${statusText}</div>`;

    el.onclick = () => {
      if (!unlocked || maxed || (!dev.unlocked && dots < node.cost)) return;
      if (!dev.unlocked) dots -= node.cost;
      node.level++;
      node.cost++;
      saveProgress();
      applyAllStats();
      refreshCustomHUD();
      renderSkillTree();
    };

    treeWorld.appendChild(el);
  }
}

function awardBlockDestroy(x, y, blockType) {
  runBlocksDestroyed++;
  if (blockType === "gold") runGoldBroken++;
  if (blockType === "armor") runArmorBroken++;
  if (blockType === "bomb") runBombBroken++;
  if (dev.unlocked) return;
  const mult = getComboMultiplier();
  const basePts = blockType === "armor" ? 2 : 1;
  const ptsGain = basePts * mult;
  const cashBonus = blockType === "gold" ? 4 : 0;

  const prevDots = Math.floor(totalPoints / 10);
  score += ptsGain;
  if (score > highScore) highScore = score;
  const cashGain = 1 + skillNodes.bounty.level + cashBonus;
  runCash += cashGain;
  runCashEarned += cashGain;
  totalPoints += ptsGain;
  const newDots = Math.floor(totalPoints / 10);

  if (blockType === "gold") {
    popups.push({ x, y: y - 16, text: `+$${1 + skillNodes.bounty.level + cashBonus}`, life: 45 });
  }
  if (newDots > prevDots) {
    const dotsGained = newDots - prevDots;
    dots += dotsGained;
    runDotsEarned += dotsGained;
    playGameSfx("dot");
    popups.push({
      x,
      y,
      text: `+${newDots - prevDots} DOT!`,
      life: 55
    });
  }
  saveProgress();
}

function detonateBomb(bx, by) {
  playGameSfx("bomb");
  shots.push({ x: bx, y: by, radius: 240, hit: true, life: 18 });
  for (let i = blocks.length - 1; i >= 0; i--) {
    const other = blocks[i];
    const ox = other.x + other.size / 2;
    const oy = other.y + other.size / 2;
    if (Math.hypot(ox - bx, oy - by) <= 260) {
      blocks.splice(i, 1);
      if (gameMode === "team" && other.uid) {
        broadcastMessage({ type: "destroy", uid: other.uid });
      }
      spawnBurst(ox, oy, other.color);
      awardBlockDestroy(ox, oy, other.type);
    }
  }
}

function fireAtCrosshair() {
  if (inMenu) return;
  playGameSfx("shoot");
  const targets = getShotPoints(crosshair.x, crosshair.y);
  let anyHit = false;

  for (let t = 0; t < targets.length; t++) {
    runShotsFired++;
    const pt = targets[t];
    let hitIndex = -1;
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      const closestX = Math.max(b.x, Math.min(pt.x, b.x + b.size));
      const closestY = Math.max(b.y, Math.min(pt.y, b.y + b.size));
      const dx = pt.x - closestX;
      const dy = pt.y - closestY;
      if (dx * dx + dy * dy <= crosshair.hitRadius * crosshair.hitRadius) {
        hitIndex = i;
        break;
      }
    }

    const hit = hitIndex !== -1;
    if (hit) {
      anyHit = true;
      runShotsHit++;
      combo += 1;
      runMaxCombo = Math.max(runMaxCombo, combo);
      const targetBlock = blocks[hitIndex];
      targetBlock.hp = (targetBlock.hp || 1) - 1;

      if (targetBlock.hp > 0) {
        spawnBurst(pt.x, pt.y, "#cbd5e1");
        playGameSfx("hit");
      } else {
        const broken = blocks.splice(hitIndex, 1)[0];
        if (gameMode === "team" && broken.uid) {
          broadcastMessage({ type: "destroy", uid: broken.uid });
        }
        const bx = broken.x + broken.size / 2;
        const by = broken.y + broken.size / 2;
        spawnBurst(bx, by, broken.color);
        playGameSfx("hit");
        awardBlockDestroy(pt.x, pt.y, broken.type);

        if (broken.type === "bomb") {
          detonateBomb(bx, by);
        }

        if (skillNodes.ricochet.level > 0 && blocks.length > 0) {
          const count = Math.min(skillNodes.ricochet.level, blocks.length);
          for (let c = 0; c < count; c++) {
            const idx = Math.floor(Math.random() * blocks.length);
            const extra = blocks.splice(idx, 1)[0];
            if (extra) {
              if (gameMode === "team" && extra.uid) {
                broadcastMessage({ type: "destroy", uid: extra.uid });
              }
              const ex = extra.x + extra.size / 2;
              const ey = extra.y + extra.size / 2;
              spawnBurst(ex, ey, extra.color);
              if (shots.length < 40) shots.push({ x: ex, y: ey, radius: 24, hit: true, life: 12 });
              awardBlockDestroy(ex, ey, extra.type);
            }
          }
        }
      }
    }

    if (shots.length < 40) {
      shots.push({
        x: pt.x,
        y: pt.y,
        radius: Math.min(crosshair.hitRadius, 400),
        hit,
        life: 14
      });
    }
  }

  if (!anyHit) combo = 0;
}

function populateRunStats() {
  document.getElementById("stat-score").textContent = score;
  document.getElementById("stat-best").textContent = highScore;
  document.getElementById("stat-time").textContent = formatTimer(runFrames);
  document.getElementById("stat-dots").textContent = runDotsEarned;
  document.getElementById("stat-blocks").textContent = runBlocksDestroyed;
  document.getElementById("stat-accuracy").textContent = `${runShotsFired ? Math.round((runShotsHit / runShotsFired) * 100) : 0}%`;
  document.getElementById("stat-shots").textContent = `${runShotsHit} / ${runShotsFired}`;
  document.getElementById("stat-combo").textContent = runMaxCombo;
  document.getElementById("stat-cash").textContent = `$${runCashEarned}`;
  document.getElementById("stat-specials").textContent = `Gold ${runGoldBroken} / Armor ${runArmorBroken} / Bomb ${runBombBroken}`;
  document.getElementById("stat-new-best").style.display = score > runStartBest ? "block" : "none";
}

function openSkillTreeFromStats() {
  document.getElementById("run-stats-screen").classList.remove("open");
  renderSkillTree();
  document.getElementById("skill-tree-screen").classList.add("open");
  resetTreeView();
}

function triggerGameOver() {
  gameOver = true;
  shopOpen = false;
  document.getElementById("run-shop").classList.remove("open");
  document.getElementById("skill-tree-screen").classList.remove("open");
  populateRunStats();
  document.getElementById("run-stats-screen").classList.add("open");
}

function startNewRun() {
  runStartBest = highScore;
  runBlocksDestroyed = 0;
  runShotsFired = 0;
  runShotsHit = 0;
  runMaxCombo = 0;
  runCashEarned = 0;
  runDotsEarned = 0;
  runGoldBroken = 0;
  runArmorBroken = 0;
  runBombBroken = 0;
  runFrames = 0;
  score = dev.unlocked ? 999999 : 0;
  combo = 0;
  matchTimer = MATCH_DURATION_FRAMES;
  matchEnded = false;
  runCash = dev.unlocked ? 999999 : skillNodes.startcash.level * 10;
  runUpgrades.blast = { level: 0, max: 4, cost: 8 };
  runUpgrades.lag = { level: 0, max: 4, cost: 8 };
  runUpgrades.multi = { level: 0, max: 2, cost: 14 };
  runUpgrades.life = { cost: 12 };

  applyAllStats();
  refreshCustomHUD();
  lives = getStartingLives();
  gameOver = false;
  shopOpen = false;
  spawnTimer = 0;
  slowMo.activeTimer = 0;
  slowMo.cooldownTimer = 0;
  blocks.length = 0;
  shots.length = 0;
  popups.length = 0;
  particles.length = 0;
  document.getElementById("run-stats-screen").classList.remove("open");
  document.getElementById("skill-tree-screen").classList.remove("open");
}

window.addEventListener("contextmenu", (e) => e.preventDefault());

window.addEventListener("mousedown", (e) => {
  if (inMenu || gameOver || shopOpen) return;
  if (
    e.target.closest("#custom-bar") ||
    e.target.closest("#dev-panel") ||
    e.target.closest("#mp-board") ||
    e.target.closest("#match-result")
  ) return;

  if (e.button === 2) {
    activateSlowMo();
    return;
  }
  if (e.button !== 0) return;

  if (
    e.clientX >= canvas.width - 310 &&
    e.clientX <= canvas.width - 155 &&
    e.clientY >= 14 &&
    e.clientY <= 48
  ) {
    toggleRunShop();
    return;
  }

  fireAtCrosshair();
});

window.addEventListener("keydown", (e) => {
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;

  if (/^[0-9]$/.test(e.key)) {
    dev.buffer = (dev.buffer + e.key).slice(-8);
    if (dev.buffer === "12345678") {
      dev.buffer = "";
      activateDevMode();
      return;
    }
  }

  if (dev.unlocked && e.code === "KeyH") {
    dev.panelVisible = !dev.panelVisible;
    document.getElementById("dev-panel").classList.toggle("open", dev.panelVisible);
    return;
  }

  if (inMenu) return;

  if (gameOver && !matchEnded) {
    const statsOpen = document.getElementById("run-stats-screen").classList.contains("open");
    if (statsOpen && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      startNewRun();
      return;
    }
    if (statsOpen && e.code === "KeyT") {
      openSkillTreeFromStats();
      return;
    }
    if (e.code === "Equal" || e.code === "NumpadAdd") zoomTree(0.15);
    if (e.code === "Minus" || e.code === "NumpadSubtract") zoomTree(-0.15);
    if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      startNewRun();
    }
    return;
  }
  if (e.code === "KeyU") {
    toggleRunShop();
    return;
  }
  if (!shopOpen && e.code === "Space") {
    e.preventDefault();
    activateSlowMo();
  }
});

function update() {
  if (inMenu || shopOpen) return;
  if (!gameOver) runFrames++;

  if (!Number.isFinite(crosshair.x)) crosshair.x = worldWidth / 2;
  if (!Number.isFinite(crosshair.y)) crosshair.y = worldHeight / 2;

  if (dev.unlocked && dev.autoAim && !gameOver && blocks.length > 0) {
    let target = blocks[0];
    let bestScore = Infinity;

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const distToBottom = worldHeight - b.y;
      const distToAim = Math.hypot(b.x + b.size / 2 - crosshair.x, b.y + b.size / 2 - crosshair.y);
      const priority = distToBottom * 0.65 + distToAim * 0.35;
      if (priority < bestScore) {
        bestScore = priority;
        target = b;
      }
    }

    const sliderEl = document.getElementById("dev-slider-aim");
    const spd = sliderEl ? parseFloat(sliderEl.value) : (dev.aimSpeed || 0.5);
    const tx = target.x + target.size / 2;
    const ty = target.y + target.size / 2 + (target.speed || 0);

    if (spd >= 0.95) {
      crosshair.x = tx;
      crosshair.y = ty;
    } else {
      crosshair.x += (tx - crosshair.x) * spd;
      crosshair.y += (ty - crosshair.y) * spd;
    }

    const distToTarget = Math.hypot(tx - crosshair.x, ty - crosshair.y);
    dev.fireCooldown = (dev.fireCooldown || 0) + 1;
    const fireDelay = spd >= 0.95 ? 1 : Math.max(1, Math.round((1.05 - spd) * 7));

    if ((distToTarget <= Math.max(target.size * 0.55, crosshair.hitRadius) || spd >= 0.95) && dev.fireCooldown >= fireDelay) {
      dev.fireCooldown = 0;
      fireAtCrosshair();
    }
  } else {
    crosshair.x += (mouse.x - crosshair.x) * crosshair.lag;
    crosshair.y += (mouse.y - crosshair.y) * crosshair.lag;
  }

  if (gameOver) return;

  if (gameMode !== "solo") {
    matchTimer--;
    if (matchTimer <= 0) {
      endTimedMatch();
      return;
    }
    syncTick++;
    if (syncTick % 10 === 0) {
      broadcastMessage({
        type: "state",
        name: playerName,
        score: dev.unlocked ? 999999 : score,
        cx: crosshair.x,
        cy: crosshair.y,
        color: chColor === "rainbow" ? "#ffd166" : chColor
      });
      updateMpBoardUI();
    }
  }

  let timeScale = 1;
  if (slowMo.activeTimer > 0) {
    timeScale = Math.max(0.12, 0.34 - skillNodes.deepfreeze.level * 0.09);
    slowMo.activeTimer--;
    if (slowMo.activeTimer === 0) {
      slowMo.cooldownTimer = slowMo.maxCooldown;
    }
  } else if (slowMo.cooldownTimer > 0) {
    slowMo.cooldownTimer--;
  }

  const chillFactor = Math.max(0.45, 1 - skillNodes.chill.level * 0.1);
  const canSpawn = !dev.customBlocks || blocks.length < dev.maxBlocks;

  spawnTimer -= timeScale;
  if (spawnTimer <= 0 && canSpawn) {
    const size = dev.customBlocks ? dev.blockSize : 110 + Math.random() * 60;
    const speedBonus = dev.unlocked ? 1.5 : Math.min(3.2, score * 0.03);
    const speedMult = dev.customBlocks ? dev.speedMult : 1.0;
    const type = rollBlockType();
    const color = type === "gold"
      ? "#ffd166"
      : type === "armor"
      ? "#94a3b8"
      : type === "bomb"
      ? "#ff0055"
      : `hsl(${Math.random() * 360}, 75%, 60%)`;

    const newBlock = {
      uid: myPeerId + "_" + (nextBlockUid++),
      x: Math.random() * Math.max(1, worldWidth - size),
      y: -size,
      size: size,
      type: type,
      hp: type === "armor" ? 2 : 1,
      baseSpeed: 1.3 + speedBonus,
      speed: (1.3 + speedBonus) * chillFactor * speedMult,
      color: color
    };
    blocks.push(newBlock);

    if (gameMode === "team") {
      broadcastMessage({ type: "spawn", block: newBlock });
    }

    if (dev.customBlocks && dev.maxBlocks > 20) {
      spawnTimer = Math.max(4, Math.round(320 / dev.maxBlocks));
    } else {
      spawnTimer = dev.unlocked ? 30 : Math.max(28, 70 - Math.floor(score * 0.3));
    }
  }

  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    const currentSpeed = dev.customBlocks ? b.baseSpeed * chillFactor * dev.speedMult : b.speed;
    b.y += currentSpeed * timeScale;

    if (b.y > worldHeight) {
      blocks.splice(i, 1);
      combo = 0;
      if (gameMode === "solo" && !dev.godMode) {
        lives--;
        if (lives <= 0) {
          triggerGameOver();
          return;
        }
      }
    }
  }

  for (let i = shots.length - 1; i >= 0; i--) {
    shots[i].life--;
    if (shots[i].life <= 0) shots.splice(i, 1);
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    popups[i].y -= 1.2;
    popups[i].life--;
    if (popups[i].life <= 0) popups.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.life--;
    if (pt.life <= 0) particles.splice(i, 1);
  }
}

function drawCrosshair(x, y) {
  const activeColor = chColor === "rainbow"
    ? `hsl(${(Date.now() / 8) % 360}, 90%, 60%)`
    : slowMo.activeTimer > 0
    ? "#a855f7"
    : chColor;

  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mouse.x, mouse.y);
  ctx.lineTo(x, y);
  ctx.stroke();

  let r = Math.max(23, crosshair.hitRadius);
  if (dev.crosshairSize !== null) {
    r = dev.crosshairSize === Infinity ? 2500 : dev.crosshairSize;
  }

  ctx.strokeStyle = activeColor;
  ctx.lineWidth = Math.min(8, Math.max(2, r * 0.06));

  if (chShape === "ring") {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    const arm = r + 11;
    ctx.beginPath();
    ctx.moveTo(x - arm, y);
    ctx.lineTo(x + arm, y);
    ctx.moveTo(x, y - arm);
    ctx.lineTo(x, y + arm);
    ctx.stroke();
  } else if (chShape === "plus") {
    const arm = r + 14;
    ctx.beginPath();
    ctx.moveTo(x - arm, y);
    ctx.lineTo(x + arm, y);
    ctx.moveTo(x, y - arm);
    ctx.lineTo(x, y + arm);
    ctx.stroke();
  } else if (chShape === "diamond") {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.stroke();
  } else if (chShape === "x") {
    const d = r * 0.85;
    ctx.beginPath();
    ctx.moveTo(x - d, y - d);
    ctx.lineTo(x + d, y + d);
    ctx.moveTo(x + d, y - d);
    ctx.lineTo(x - d, y + d);
    ctx.stroke();
  }

  const targets = getShotPoints(x, y);
  for (let i = 0; i < targets.length; i++) {
    const pt = targets[i];
    ctx.fillStyle = chShape === "dot" ? activeColor : "#ff0055";
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, chShape === "dot" ? Math.max(5, r * 0.2) : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTeammateCrosshairs() {
  if (gameMode !== "team") return;
  const now = Date.now();
  for (const id in mpPeers) {
    const peer = mpPeers[id];
    if (now - peer.seen >= 4500) continue;
    ctx.strokeStyle = peer.color || "#a855f7";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(peer.cx, peer.cy, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(peer.name, peer.cx, peer.cy - 26);
    ctx.textAlign = "left";
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (slowMo.activeTimer > 0) {
    ctx.fillStyle = "rgba(120, 40, 200, 0.14)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.save();
  ctx.scale(ZOOM, ZOOM);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
  ctx.lineWidth = 2;
  const gridSize = 120;
  for (let gx = 0; gx < worldWidth; gx += gridSize) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, worldHeight);
    ctx.stroke();
  }
  for (let gy = 0; gy < worldHeight; gy += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(worldWidth, gy);
    ctx.stroke();
  }

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.size, b.size);
    ctx.lineWidth = b.type === "armor" && b.hp > 1 ? 8 : 4;
    ctx.strokeStyle = b.type === "gold" ? "#fff5b8" : "rgba(255, 255, 255, 0.35)";
    ctx.strokeRect(b.x, b.y, b.size, b.size);

    if (b.type !== "normal") {
      ctx.fillStyle = "#111";
      ctx.font = `bold ${Math.max(18, Math.round(b.size * 0.28))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = b.type === "gold" ? "$" : b.type === "bomb" ? "!" : `${b.hp}`;
      ctx.fillText(label, b.x + b.size / 2, b.y + b.size / 2);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    }
  }

  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    ctx.strokeStyle = s.hit ? "#ffd166" : "#888";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius + (15 - s.life) * 2.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }

  for (let i = 0; i < popups.length; i++) {
    const p = popups[i];
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.text, p.x, p.y);
    ctx.textAlign = "left";
  }

  if (!inMenu && !gameOver && !shopOpen) {
    drawTeammateCrosshairs();
    drawCrosshair(crosshair.x, crosshair.y);
  }

  ctx.restore();

  if (inMenu) return;

  ctx.fillStyle = "#fff";
  ctx.font = "bold 21px sans-serif";
  ctx.fillText(`Pts: ${dev.unlocked ? "∞" : score}`, 24, 38);

  if (combo > 1) {
    ctx.fillStyle = "#ffd166";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(`Combo: ${combo} (${getComboMultiplier()}x)`, 24, 64);
  }

  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText(`Best: ${highScore}`, 24, 86);

  ctx.fillStyle = "#00f5d4";
  ctx.font = "bold 21px sans-serif";
  ctx.fillText(`Cash: ${dev.unlocked ? "$∞" : "$" + runCash}`, 130, 38);

  ctx.fillStyle = "#ffd166";
  ctx.fillText(`Dots: ${dev.unlocked ? "∞" : dots}`, 265, 38);

  const progress = dev.unlocked ? 10 : totalPoints % 10;
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.arc(365 + i * 15, 31, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = i < progress ? "#ffd166" : "rgba(255, 255, 255, 0.2)";
    ctx.fill();
  }

  if (skillNodes.slowmo.level > 0 || dev.unlocked) {
    ctx.font = "bold 16px sans-serif";
    if (slowMo.activeTimer > 0) {
      ctx.fillStyle = "#c084fc";
      ctx.fillText(`BULLET TIME (${(slowMo.activeTimer / 60).toFixed(1)}s)`, 535, 37);
    } else if (slowMo.cooldownTimer > 0) {
      ctx.fillStyle = "#888";
      ctx.fillText(`Cooldown: ${(slowMo.cooldownTimer / 60).toFixed(1)}s`, 535, 37);
    } else {
      ctx.fillStyle = "#a855f7";
      ctx.fillText("Bullet Time READY [Space]", 535, 37);
    }
  }

  ctx.fillStyle = (runCash >= 8 || dev.unlocked) ? "#00f5d4" : "#333";
  ctx.fillRect(canvas.width - 310, 14, 145, 34);
  ctx.fillStyle = (runCash >= 8 || dev.unlocked) ? "#111" : "#aaa";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("[U] Armory", canvas.width - 282, 37);

  ctx.fillStyle = dev.godMode || gameMode !== "solo" ? "#ffd166" : "#fff";
  ctx.font = "bold 21px sans-serif";
  ctx.fillText(`Lives: ${dev.godMode || gameMode !== "solo" ? "∞" : lives}`, canvas.width - 130, 38);

  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.font = "15px sans-serif";
  ctx.fillText("Left Click: Shoot  |  U: Run Armory (Temp)  |  Space / Right-Click: Bullet Time  |  10 Pts = 1 Permanent Dot", 24, canvas.height - 20);
}

loadProgress();
loadGitHubSession();
const nameInputInit = document.getElementById("menu-player-name");
const roomInputInit = document.getElementById("menu-room-code");
if (nameInputInit) nameInputInit.value = playerName;
if (roomInputInit) roomInputInit.value = roomCode;
updateOwnerUI();
applyAllStats();
refreshCustomHUD();

window.CBS_DLC_OWNED = false;

window.CBS_DEV = {
  getState: () => ({
    score, highScore, runCash, totalPoints, dots, lives,
    gameOver, shopOpen, inMenu, gameMode
  }),
  patchState: (next) => {
    if ("score" in next) score = next.score;
    if ("highScore" in next) highScore = next.highScore;
    if ("runCash" in next) runCash = next.runCash;
    if ("totalPoints" in next) totalPoints = next.totalPoints;
    if ("dots" in next) dots = next.dots;
    if ("lives" in next) lives = next.lives;
  },
  refs: { blocks, shots, particles, popups, crosshair, skillNodes, runUpgrades },
  actions: { applyAllStats, refreshCustomHUD, updateRunShopUI, renderSkillTree, triggerGameOver, spawnBurst }
};

(() => {
  if (window.__CBS_DLC_RUNTIME__) return;
  window.__CBS_DLC_RUNTIME__ = true;

  const api = window.CBS_DEV;
  const { blocks, shots, particles, popups, skillNodes } = api.refs;

  const dlcState = {
    guestPassActive: false,
    hostLastSeen: 0,
    theme: "slate",
    freezeTimer: 0,
    channel: null,
    activeRoom: ""
  };

  const DLC_NODE_DEFS = {
    dlc_prism: {
      id: "dlc_prism",
      name: "Prism Luck [DLC]",
      desc: "Boosts how often Prism, Freeze, and Magnet blocks drop.",
      x: 1020,
      y: 1640,
      level: 0,
      max: 3,
      cost: 2,
      parent: "specials"
    },
    dlc_cryo: {
      id: "dlc_cryo",
      name: "Cryo Echo [DLC]",
      desc: "Extends the free slow-motion pulse from Freeze blocks.",
      x: 1400,
      y: 1640,
      level: 0,
      max: 3,
      cost: 2,
      parent: "specials"
    },
    dlc_greed: {
      id: "dlc_greed",
      name: "Overdrive Greed [DLC]",
      desc: "Grants +$2 bonus Armory cash whenever a DLC block breaks.",
      x: 1780,
      y: 1640,
      level: 0,
      max: 3,
      cost: 3,
      parent: "bounty"
    }
  };

  function isOwned() {
    return window.CBS_DLC_OWNED === true;
  }

  function isDlcAllowedNow() {
    const st = api.getState();
    if (st.gameMode === "royale") return false;
    if (st.gameMode === "team") return isOwned() || dlcState.guestPassActive;
    return isOwned();
  }

  function syncDlcNodesAndUi() {
    const active = isDlcAllowedNow();
    for (const key in DLC_NODE_DEFS) {
      if (active && !skillNodes[key]) {
        skillNodes[key] = { ...DLC_NODE_DEFS[key] };
      } else if (!active && skillNodes[key]) {
        delete skillNodes[key];
      }
    }

    const shapeSelect = document.getElementById("ch-shape-select");
    if (shapeSelect) {
      const extras = [
        ["hex", "Hexagon"],
        ["star", "Starburst"],
        ["brackets", "Brackets"],
        ["pulse", "Pulse Ring"]
      ];
      for (const [val, label] of extras) {
        const existing = [...shapeSelect.options].find((o) => o.value === val);
        if (active && !existing) {
          const opt = document.createElement("option");
          opt.value = val;
          opt.textContent = isOwned() ? `${label} (DLC)` : `${label} (Team Trial)`;
          shapeSelect.appendChild(opt);
        } else if (!active && existing) {
          existing.remove();
        }
      }
      if (!active && extras.some(([val]) => val === shapeSelect.value)) {
        shapeSelect.value = "ring";
      }
    }

    const themeBtn = document.getElementById("cbs-dlc-theme-btn");
    if (themeBtn) {
      themeBtn.style.display = active ? "inline-block" : "none";
      if (!active) {
        dlcState.theme = "slate";
        dlcState.freezeTimer = 0;
        document.body.style.background = "#14171d";
      }
    }
  }

  function setupThemeButton() {
    const customBar = document.getElementById("custom-bar");
    if (!customBar || document.getElementById("cbs-dlc-theme-btn")) return;
    const themes = ["slate", "sunset", "starfield"];
    const themeBtn = document.createElement("button");
    themeBtn.id = "cbs-dlc-theme-btn";
    themeBtn.textContent = "Arena: Slate";
    themeBtn.style.cssText =
      "display:none;background:#262f42;color:#ffd166;border:1px solid #ffd166;" +
      "border-radius:5px;padding:4px 9px;font-size:12px;font-weight:bold;cursor:pointer;";
    themeBtn.onclick = () => {
      if (!isDlcAllowedNow()) return;
      const next = themes[(themes.indexOf(dlcState.theme) + 1) % themes.length];
      dlcState.theme = next;
      themeBtn.textContent = "Arena: " + next[0].toUpperCase() + next.slice(1);
      document.body.style.background =
        next === "sunset" ? "#231123" : next === "starfield" ? "#070912" : "#14171d";
    };
    customBar.appendChild(themeBtn);
  }

  function syncTeamChannel() {
    const st = api.getState();
    const roomInput = document.getElementById("menu-room-code");
    const code = (roomInput?.value || "ARENA1").trim().toUpperCase();
    const wantChannel = !st.inMenu && st.gameMode === "team" && typeof BroadcastChannel !== "undefined";

    if (!wantChannel) {
      if (dlcState.channel) {
        if (isOwned()) dlcState.channel.postMessage({ type: "dlc_leave" });
        dlcState.channel.close();
        dlcState.channel = null;
        dlcState.activeRoom = "";
      }
      dlcState.guestPassActive = false;
      return;
    }

    if (dlcState.activeRoom !== code) {
      if (dlcState.channel) dlcState.channel.close();
      dlcState.activeRoom = code;
      dlcState.channel = new BroadcastChannel("cbs_dlc_" + code);
      dlcState.channel.onmessage = (e) => {
        const msg = e.data;
        if (!msg) return;
        if (msg.type === "dlc_host_pulse" && !isOwned()) {
          dlcState.guestPassActive = true;
          dlcState.hostLastSeen = Date.now();
          dlcState.theme = msg.theme || "slate";
          document.body.style.background =
            dlcState.theme === "sunset" ? "#231123" : dlcState.theme === "starfield" ? "#070912" : "#14171d";
        } else if (msg.type === "dlc_leave" && !isOwned()) {
          dlcState.guestPassActive = false;
        }
      };
    }

    if (isOwned() && dlcState.channel) {
      dlcState.channel.postMessage({ type: "dlc_host_pulse", theme: dlcState.theme });
    } else if (!isOwned() && dlcState.guestPassActive && Date.now() - dlcState.hostLastSeen > 3500) {
      dlcState.guestPassActive = false;
    }
  }

  window.addEventListener("beforeunload", () => {
    if (dlcState.channel && isOwned()) {
      dlcState.channel.postMessage({ type: "dlc_leave" });
    }
  });

  const seen = new WeakSet();
  function upgradeSpawns() {
    if (!isDlcAllowedNow()) return;
    const st = api.getState();
    if (st.inMenu || st.gameOver || st.shopOpen) return;

    const chance = 0.14 + (skillNodes.dlc_prism?.level || 0) * 0.06;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (seen.has(b)) continue;
      seen.add(b);
      if (b.type === "normal" && Math.random() < chance) {
        const roll = Math.random();
        if (roll < 0.34) {
          b.type = "prism";
          b.color = "#e879f9";
        } else if (roll < 0.67) {
          b.type = "freeze";
          b.color = "#38bdf8";
        } else {
          b.type = "magnet";
          b.color = "#4ade80";
        }
      }
    }
  }

  let tracked = [];
  function watchDestroyed() {
    if (!isDlcAllowedNow()) {
      tracked = [];
      return;
    }
    const st = api.getState();
    if (st.inMenu || st.gameOver) {
      tracked = [];
      return;
    }

    const alive = new Set(blocks);
    for (let i = 0; i < tracked.length; i++) {
      const b = tracked[i];
      if (alive.has(b) || b.y > window.innerHeight / 0.72) continue;

      const cx = b.x + b.size / 2;
      const cy = b.y + b.size / 2;
      const greedBonus = (skillNodes.dlc_greed?.level || 0) * 2;

      if (b.type === "prism") {
        api.patchState({
          totalPoints: st.totalPoints + 5,
          runCash: st.runCash + 2 + greedBonus
        });
        popups.push({ x: cx, y: cy, text: "PRISM +5 PTS!", life: 55 });
        api.actions.spawnBurst(cx, cy, "#e879f9");
      } else if (b.type === "freeze") {
        dlcState.freezeTimer = 150 + (skillNodes.dlc_cryo?.level || 0) * 60;
        if (greedBonus > 0) api.patchState({ runCash: st.runCash + greedBonus });
        popups.push({ x: cx, y: cy, text: "CRYO PULSE!", life: 55 });
        shots.push({ x: cx, y: cy, radius: 180, hit: true, life: 16 });
      } else if (b.type === "magnet") {
        for (let j = 0; j < blocks.length; j++) {
          blocks[j].x += (cx - (blocks[j].x + blocks[j].size / 2)) * 0.45;
        }
        if (greedBonus > 0) api.patchState({ runCash: st.runCash + greedBonus });
        popups.push({ x: cx, y: cy, text: "MAGNET PULL!", life: 55 });
        particles.push({ x: cx, y: cy, vx: 0, vy: 0, size: 12, color: "#4ade80", life: 16 });
      }
    }

    if (dlcState.freezeTimer > 0) {
      dlcState.freezeTimer--;
      for (let i = 0; i < blocks.length; i++) {
        blocks[i].y -= blocks[i].speed * 0.55;
      }
    }

    tracked = blocks.filter((b) => b.type === "prism" || b.type === "freeze" || b.type === "magnet");
  }

  setupThemeButton();
  let tick = 0;
  setInterval(() => {
    tick++;
    if (tick % 15 === 0) syncTeamChannel();
    syncDlcNodesAndUi();
    upgradeSpawns();
    watchDestroyed();
  }, 1000 / 60);
})();

const localDlcScript = document.createElement("script");
localDlcScript.src = "./dlc-key.js";
localDlcScript.onerror = () => {};
document.body.appendChild(localDlcScript);

fetch("./dlc-key.txt")
  .then((res) => (res.ok ? res.text() : ""))
  .then((text) => {
    if (text.includes("CBS_DLC_OWNED = true")) {
      window.CBS_DLC_OWNED = true;
    }
  })
  .catch(() => {});

(() => {
  if (document.getElementById("cbs-dlc-badge")) return;

  const badge = document.createElement("div");
  badge.id = "cbs-dlc-badge";
  badge.style.cssText =
    "display:none;margin-bottom:12px;padding:7px 11px;border-radius:8px;" +
    "font-size:12px;font-weight:bold;text-align:center;letter-spacing:0.5px;" +
    "background:rgba(232,121,249,0.14);border:1px solid #e879f9;color:#f5d0fe;";

  const menuTitle = document.querySelector(".menu-title");
  if (menuTitle && menuTitle.parentNode) {
    menuTitle.parentNode.insertBefore(badge, menuTitle.nextSibling);
  }

  setInterval(() => {
    const owned = window.CBS_DLC_OWNED === true;
    const themeBtn = document.getElementById("cbs-dlc-theme-btn");
    const teamTrial = !owned && themeBtn && themeBtn.style.display !== "none";

    if (owned) {
      badge.style.display = "block";
      badge.textContent = "NEON OVERDRIVE DLC ACTIVE (Base Rules in Battle Royale)";
      badge.style.borderColor = "#e879f9";
      badge.style.color = "#f5d0fe";
    } else if (teamTrial) {
      badge.style.display = "block";
      badge.textContent = "TEAM TRIAL DLC ACTIVE (Until You Leave)";
      badge.style.borderColor = "#38bdf8";
      badge.style.color = "#bae6fd";
    } else {
      badge.style.display = "none";
    }
  }, 250);
})();

const localDevScript = document.createElement("script");
localDevScript.src = "./dev-addon.js";
localDevScript.onerror = () => {};
document.body.appendChild(localDevScript);

window.CBS_COOWNER_KEY = false;

(() => {
  if (window.__CBS_COOWNER_RUNTIME__) return;
  window.__CBS_COOWNER_RUNTIME__ = true;

  const PASS_KEY = "cbs_coowner_pass_v2";
  const REQ_KEY = "cbs_coowner_requests_v1";
  const DAY_MS = 24 * 60 * 60 * 1000;

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (err) {}
    return fallback;
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (err) {}
  }

  function makeApprovalCode(name) {
    const clean = (name || "PLAYER").trim().toUpperCase().slice(0, 16);
    let hash = 7319;
    for (let i = 0; i < clean.length; i++) {
      hash = (hash * 31 + clean.charCodeAt(i)) % 999999;
    }
    return `CO24-${clean}-${String(hash).padStart(6, "0")}`;
  }

  function formatLeft(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
    const s = String(totalSec % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  function getPlayerTag() {
    const inp = document.getElementById("menu-player-name");
    return (inp?.value || "Player").trim().slice(0, 16) || "Player";
  }

  function isCoOwnerActive() {
    if (window.CBS_COOWNER_KEY !== true || !window.CBS_DEV) return false;
    const st = window.CBS_DEV.getState();
    if (st.gameMode === "royale") return false;
    const pass = loadJson(PASS_KEY, { status: "unrequested", expiresAt: 0 });
    return pass.status === "active" && Date.now() < pass.expiresAt;
  }

  window.CBS_COOWNER = {
    getPass: () => loadJson(PASS_KEY, { status: "unrequested", expiresAt: 0 }),
    getRequests: () => loadJson(REQ_KEY, []),
    isActive: isCoOwnerActive,
    makeApprovalCode,
    requestChance: () => {
      const name = getPlayerTag();
      saveJson(PASS_KEY, { status: "pending", player: name, expiresAt: 0 });
      const list = loadJson(REQ_KEY, []).filter((r) => r.name !== name);
      list.push({ name, status: "pending", requestedAt: Date.now() });
      saveJson(REQ_KEY, list);
    },
    redeemCode: (codeInput) => {
      const name = getPlayerTag();
      const expected = makeApprovalCode(name);
      if ((codeInput || "").trim().toUpperCase() === expected) {
        saveJson(PASS_KEY, { status: "approved", player: name, expiresAt: 0 });
        return true;
      }
      return false;
    },
    approvePlayer: (name) => {
      const list = loadJson(REQ_KEY, []).filter((r) => r.name !== name);
      saveJson(REQ_KEY, list);
      const pass = loadJson(PASS_KEY, { status: "unrequested", expiresAt: 0 });
      if (pass.player === name || name === getPlayerTag()) {
        saveJson(PASS_KEY, { status: "approved", player: name, expiresAt: 0 });
      }
      return makeApprovalCode(name);
    },
    denyPlayer: (name) => {
      const list = loadJson(REQ_KEY, []).filter((r) => r.name !== name);
      saveJson(REQ_KEY, list);
      const pass = loadJson(PASS_KEY, { status: "unrequested", expiresAt: 0 });
      if (pass.player === name || name === getPlayerTag()) {
        saveJson(PASS_KEY, { status: "denied", player: name, expiresAt: 0 });
      }
    },
    startPass: () => {
      const pass = loadJson(PASS_KEY, { status: "unrequested", expiresAt: 0 });
      if (pass.status !== "approved") return pass;
      const next = { status: "active", player: pass.player || getPlayerTag(), expiresAt: Date.now() + DAY_MS };
      saveJson(PASS_KEY, next);
      return next;
    },
    resetPass: () => {
      const next = { status: "unrequested", expiresAt: 0 };
      saveJson(PASS_KEY, next);
      return next;
    },
    expireNow: () => {
      const next = { status: "expired", expiresAt: Date.now() - 1000 };
      saveJson(PASS_KEY, next);
      return next;
    }
  };

  let card = document.getElementById("cbs-coowner-card");
  if (!card) {
    card = document.createElement("div");
    card.id = "cbs-coowner-card";
    card.style.cssText =
      "display:none;margin-top:12px;padding:10px 12px;border-radius:8px;" +
      "background:#131824;border:1px solid #ffd166;color:#fff;font-size:12.5px;";
    const menuBox = document.querySelector(".menu-box");
    if (menuBox) menuBox.appendChild(card);
  }

  let lastView = "";
  setInterval(() => {
    if (window.CBS_COOWNER_KEY !== true) {
      card.style.display = "none";
      return;
    }

    const pass = loadJson(PASS_KEY, { status: "unrequested", expiresAt: 0 });
    if (pass.status === "active" && Date.now() >= pass.expiresAt) {
      pass.status = "expired";
      saveJson(PASS_KEY, pass);
    }

    card.style.display = "block";
    if (pass.status === "unrequested" && lastView !== "unrequested") {
      lastView = "unrequested";
      card.innerHTML =
        `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">` +
        `<span style="color:#ffd166;font-weight:bold;">Co-Owner Chance Pass</span>` +
        `<button id="cbs-req-coowner" style="padding:6px 10px;border-radius:6px;border:none;background:#ffd166;color:#111;font-weight:bold;cursor:pointer;">Request Owner Pick</button>` +
        `</div>`;
      const btn = document.getElementById("cbs-req-coowner");
      if (btn) btn.onclick = () => window.CBS_COOWNER.requestChance();
    } else if (pass.status === "pending" && lastView !== "pending") {
      lastView = "pending";
      card.innerHTML =
        `<div style="color:#ffd166;font-weight:bold;margin-bottom:6px;">Waiting for owner approval (${pass.player || getPlayerTag()})</div>` +
        `<div style="display:flex;gap:6px;">` +
        `<input id="cbs-code-input" placeholder="Paste approval code" style="flex:1;padding:5px 8px;border-radius:5px;border:1px solid #45526e;background:#0d111a;color:#fff;font-size:12px;" />` +
        `<button id="cbs-code-btn" style="padding:5px 9px;border-radius:5px;border:none;background:#00f5d4;color:#111;font-weight:bold;cursor:pointer;">Unlock</button>` +
        `</div>`;
      const btn = document.getElementById("cbs-code-btn");
      if (btn) {
        btn.onclick = () => {
          const val = document.getElementById("cbs-code-input")?.value || "";
          window.CBS_COOWNER.redeemCode(val);
        };
      }
    } else if (pass.status === "approved" && lastView !== "approved") {
      lastView = "approved";
      card.innerHTML =
        `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">` +
        `<span style="color:#00f5d4;font-weight:bold;">Approved! 24h Co-Owner Ready</span>` +
        `<button id="cbs-start-coowner" style="padding:6px 10px;border-radius:6px;border:none;background:#00f5d4;color:#111;font-weight:bold;cursor:pointer;">Start 24h Pass</button>` +
        `</div>`;
      const btn = document.getElementById("cbs-start-coowner");
      if (btn) btn.onclick = () => window.CBS_COOWNER.startPass();
    } else if (pass.status === "active") {
      lastView = "active";
      const left = formatLeft(pass.expiresAt - Date.now());
      card.innerHTML =
        `<div style="color:#00f5d4;font-weight:bold;">Second Owner Active — ${left} left (Base Rules in BR)</div>`;
      if (isCoOwnerActive()) {
        window.CBS_DEV.patchState({ lives: Infinity, runCash: 999999, dots: 999999 });
      }
    } else if (pass.status === "denied" && lastView !== "denied") {
      lastView = "denied";
      card.innerHTML =
        `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">` +
        `<span style="color:#ff4d6d;font-weight:bold;">Not chosen this time</span>` +
        `<button id="cbs-retry-coowner" style="padding:5px 9px;border-radius:5px;border:1px solid #45526e;background:#232b3b;color:#fff;font-size:11.5px;cursor:pointer;">Try Again</button>` +
        `</div>`;
      const btn = document.getElementById("cbs-retry-coowner");
      if (btn) btn.onclick = () => window.CBS_COOWNER.requestChance();
    } else if (pass.status === "expired" && lastView !== "expired") {
      lastView = "expired";
      card.innerHTML =
        `<div style="color:#94a3b8;font-weight:bold;">24h Second Owner Pass Used</div>`;
    }
  }, 500);
})();

const localCoOwnerScript = document.createElement("script");
localCoOwnerScript.src = "./co-owner-key.js";
localCoOwnerScript.onerror = () => {};
document.body.appendChild(localCoOwnerScript);

(() => {
  if (window.__CBS_WAVE_BOUNTY__ || !window.CBS_DEV) return;
  window.__CBS_WAVE_BOUNTY__ = true;

  const api = window.CBS_DEV;
  const BOUNTY_KEY = "cbs_daily_bounties_v1";
  const today = new Date().toISOString().slice(0, 10);

  const POOL = [
    { id: "breaks", label: "Break 25 blocks", target: 25, rewardDots: 2 },
    { id: "wave", label: "Reach Wave 3 (100 pts)", target: 100, rewardDots: 2 },
    { id: "cash", label: "Earn $40 run cash", target: 40, rewardDots: 2 }
  ];

  function loadBounties() {
    try {
      const saved = JSON.parse(localStorage.getItem(BOUNTY_KEY) || "null");
      if (saved && saved.date === today) return saved;
    } catch (err) {}
    return {
      date: today,
      progress: { breaks: 0, wave: 0, cash: 0 },
      claimed: {}
    };
  }

  function saveBounties(data) {
    try {
      localStorage.setItem(BOUNTY_KEY, JSON.stringify(data));
    } catch (err) {}
  }

  const banner = document.createElement("div");
  banner.style.cssText =
    "display:none;position:fixed;top:84px;left:50%;transform:translateX(-50%);" +
    "padding:10px 24px;border-radius:999px;background:rgba(16,21,31,0.92);" +
    "border:2px solid #00f5d4;color:#ffd166;font:bold 20px sans-serif;" +
    "letter-spacing:2px;pointer-events:none;z-index:9000;";
  document.body.appendChild(banner);

  const bountyBox = document.createElement("div");
  bountyBox.style.cssText =
    "display:none;position:fixed;top:64px;right:18px;width:210px;" +
    "padding:8px 10px;border-radius:8px;background:rgba(16,21,31,0.88);" +
    "border:1px solid #2e384f;color:#e2e8f0;font:11.5px sans-serif;" +
    "pointer-events:none;z-index:8500;line-height:1.45;";
  document.body.appendChild(bountyBox);

  let bannerTimer = null;
  function showBanner(text) {
    banner.textContent = text;
    banner.style.display = "block";
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      banner.style.display = "none";
    }, 1700);
  }

  let shakeFrames = 0;
  function triggerShake(frames = 9) {
    shakeFrames = Math.max(shakeFrames, frames);
  }

  let lastWave = 1;
  let prevScore = 0;
  let prevCash = 0;
  let prevBlocks = new Set();

  setInterval(() => {
    const st = api.getState();
    const playing = !st.inMenu && !st.gameOver;
    bountyBox.style.display = playing ? "block" : "none";

    if (shakeFrames > 0) {
      shakeFrames--;
      const dx = (Math.random() - 0.5) * 9;
      const dy = (Math.random() - 0.5) * 9;
      document.body.style.transform = shakeFrames > 0 ? `translate(${dx}px, ${dy}px)` : "";
    }

    if (!playing) {
      lastWave = 1;
      prevScore = st.score || 0;
      prevCash = st.runCash || 0;
      prevBlocks = new Set();
      return;
    }

    const wave = Math.floor((st.score || 0) / 50) + 1;
    if (wave > lastWave) {
      lastWave = wave;
      if (st.gameMode !== "royale") {
        api.patchState({ runCash: st.runCash + 10 });
        showBanner(`WAVE ${wave}  +$10`);
      } else {
        showBanner(`WAVE ${wave}`);
      }
      triggerShake(10);
    }

    const data = loadBounties();
    const currentBlocks = new Set(api.refs.blocks);
    let brokenNow = 0;
    prevBlocks.forEach((b) => {
      if (!currentBlocks.has(b) && b.y < window.innerHeight / 0.72) {
        brokenNow++;
        if (b.type === "bomb") triggerShake(12);
      }
    });
    prevBlocks = currentBlocks;

    if (brokenNow > 0) data.progress.breaks += brokenNow;
    if ((st.score || 0) > data.progress.wave) data.progress.wave = st.score || 0;
    if ((st.runCash || 0) > prevCash) data.progress.cash += st.runCash - prevCash;

    prevScore = st.score || 0;
    prevCash = st.runCash || 0;

    let bonusDots = 0;
    for (const item of POOL) {
      if (!data.claimed[item.id] && data.progress[item.id] >= item.target) {
        data.claimed[item.id] = true;
        bonusDots += item.rewardDots;
        showBanner(`BOUNTY DONE  +${item.rewardDots} DOTS`);
      }
    }
    if (bonusDots > 0) {
      api.patchState({ dots: st.dots + bonusDots });
    }
    saveBounties(data);

    bountyBox.innerHTML =
      `<div style="color:#ffd166;font-weight:bold;margin-bottom:3px;">DAILY BOUNTIES</div>` +
      POOL.map((item) => {
        const val = Math.min(item.target, data.progress[item.id] || 0);
        const done = data.claimed[item.id];
        return `<div style="color:${done ? "#00f5d4" : "#cbd5e1"};">${done ? "[DONE]" : `${val}/${item.target}`} ${item.label}</div>`;
      }).join("");
  }, 120);
})();

(() => {
  if (window.__CBS_DEV_BANNERS__) return;
  window.__CBS_DEV_BANNERS__ = true;

  const banner = document.createElement("div");
  banner.id = "cbs-role-banner";
  banner.style.cssText =
    "display:none;position:fixed;top:14px;left:50%;transform:translateX(-50%);" +
    "padding:6px 18px;border-radius:999px;font:bold 13px sans-serif;" +
    "letter-spacing:1.2px;z-index:9400;pointer-events:none;white-space:nowrap;";
  document.body.appendChild(banner);

  window.__CBS_UPDATE_ROLE_BANNER__ = () => {
    const isDev = Boolean(document.getElementById("cbs-private-dev"));
    const pass = window.CBS_COOWNER?.getPass?.() || { status: "unrequested" };
    const isCoDev = Boolean(window.CBS_COOWNER?.isActive?.());
    const wasExpired = window.CBS_COOWNER_KEY === true && pass.status === "expired";

    if (isDev) {
      banner.style.display = "block";
      banner.textContent = "The DEV";
      banner.style.background = "rgba(18,22,32,0.95)";
      banner.style.border = "2px solid #ffd166";
      banner.style.color = "#ffd166";
    } else if (isCoDev) {
      banner.style.display = "block";
      banner.textContent = "The Co DEV";
      banner.style.background = "rgba(18,22,32,0.95)";
      banner.style.border = "2px solid #00f5d4";
      banner.style.color = "#00f5d4";
    } else if (wasExpired) {
      banner.style.display = "block";
      banner.textContent = "Former Co DEV";
      banner.style.background = "rgba(18,22,32,0.92)";
      banner.style.border = "2px solid #94a3b8";
      banner.style.color = "#cbd5e1";
    } else {
      banner.style.display = "none";
    }
  };
})();

(() => {
  if (window.__CBS_DEV_BANNERS_LOOP__) return;
  window.__CBS_DEV_BANNERS_LOOP__ = true;

  if (typeof window.__CBS_UPDATE_ROLE_BANNER__ === "function") {
    window.__CBS_UPDATE_ROLE_BANNER__();
  }

  setInterval(() => {
    if (typeof window.__CBS_UPDATE_ROLE_BANNER__ === "function") {
      window.__CBS_UPDATE_ROLE_BANNER__();
    }

    const card = document.getElementById("cbs-coowner-card");
    const pass = window.CBS_COOWNER?.getPass?.();
    if (card && window.CBS_COOWNER_KEY === true && pass && pass.status === "expired") {
      card.innerHTML =
        `<div style="color:#cbd5e1;font-weight:bold;">Former Co DEV</div>`;
    }
  }, 300);
})();

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

loop();
