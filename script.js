const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");
const comboEl = document.getElementById("combo");
const targetEl = document.getElementById("target");
const arenaEl = document.getElementById("arena");
const hitTextEl = document.getElementById("hitText");
const msgEl = document.getElementById("message");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");
const toolOptionsEl = document.getElementById("toolOptions");
const toolVisualEl = document.getElementById("toolVisual");
const toolVisualIconEl = document.getElementById("toolVisualIcon");
const gameTitleEl = document.getElementById("gameTitle");
const soundBtn = document.getElementById("soundBtn");
const r18Btn = document.getElementById("r18Btn");
const arenaFlashEl = document.getElementById("arenaFlash");
const teaseBubbleEl = document.getElementById("teaseBubble");
const comboFxEl = document.getElementById("comboFx");
const particleLayerEl = document.getElementById("particleLayer");
const endBadgeEl = document.getElementById("endBadge");
const achievementToastEl = document.getElementById("achievementToast");
const prestartOverlayEl = document.getElementById("prestartOverlay");
const prestartLineEl = document.getElementById("prestartLine");
const countdownNumEl = document.getElementById("countdownNum");
const authOverlayEl = document.getElementById("authOverlay");
const nameInputEl = document.getElementById("nameInput");
const authBtnEl = document.getElementById("authBtn");
const authLinesEl = document.getElementById("authLines");
const authFooterEl = document.getElementById("authFooter");
const authPanelEl = document.getElementById("authPanel");
const authHintEl = document.getElementById("authHint");
const leaderboardListEl = document.getElementById("leaderboardList");
const GIFT_NAME = "屁屁";

let score = 0;
let timeLeft = 30;
let combo = 0;
let running = false;
let timerId = null;
let moveId = null;
let best = Number(localStorage.getItem("spank_best") || 0);
let currentTool = "hand";
let audioCtx = null;
let isMuted = localStorage.getItem("spank_muted") === "1";
let isR18Lite = localStorage.getItem("spank_r18_lite") === "1";
let isBerserkMode = false;
let titleTapCount = 0;
let titleTapResetTimer = null;
let prestartTimers = [];
let authTimers = [];
let isAuthenticated = false;
let playerName = "";
let displayName = "";
const LEADERBOARD_KEY = "spank_leaderboard_v1";
const EXTERNAL_SFX = {
  caneHit: "https://opengameart.org/sites/default/files/whip.wav",
};
const caneHitAudio = new Audio(EXTERNAL_SFX.caneHit);
caneHitAudio.preload = "auto";
caneHitAudio.volume = 0.8;
caneHitAudio.playbackRate = 1.06;

const TOOLS = {
  hand: { label: "手掌", icon: "🖐️", text: "啪", multiplier: 1 },
  cane: { label: "藤条", icon: "🦯", text: "笞", multiplier: 1.75 },
};
const TEASE_WORDS = ["呀！", "哎呀", "轻点~", "再来！", "不要~"];
const TEASE_WORDS_R18 = ["还要~", "再用力点", "别停~", "嗯哼~", "好调皮"];
const PARTICLES = ["💗", "✨", "•"];
const PARTICLES_R18 = ["💗", "💞", "✨", "✦"];
const SPECIAL_COMBO_LINES = {
  5: "「哎呀！」",
  10: "「轻点啦！」",
  15: "「你是不是很熟练？」",
  20: "「屁屁要红了！」",
};
const HIT_TEXT_R18 = {
  hand: ["啪~", "轻拍~", "嗯~"],
  cane: ["笞~", "抽~", "啪嗒~"],
};
const HAND_VARIANTS = [
  { noise: [0.08, 0.12, 310], tone: [220, 0.11, "triangle", 0.05, 0.008] },
  { noise: [0.09, 0.11, 360], tone: [260, 0.1, "sawtooth", 0.04, 0.004] },
  { noise: [0.07, 0.13, 280], tone: [185, 0.12, "triangle", 0.055, 0.006] },
];

let targetMoodTimer = null;

function setupAudioContext() {
  if (audioCtx) return audioCtx;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  audioCtx = new AudioCtx();
  return audioCtx;
}

function resumeAudioContext() {
  const ctx = setupAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

function playTone(freq, duration, type, volume, timeOffset = 0) {
  if (isMuted) return;
  const ctx = setupAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + timeOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playNoise(duration, volume, hpFreq = 300) {
  if (isMuted) return;
  const ctx = setupAudioContext();
  if (!ctx) return;
  const bufferSize = Math.max(256, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = hpFreq;
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(hp);
  hp.connect(gain);
  gain.connect(ctx.destination);
  source.start(now);
  source.stop(now + duration + 0.02);
}

function playCaneSample() {
  if (isMuted) return;
  try {
    caneHitAudio.playbackRate = 1 + Math.random() * 0.08;
    caneHitAudio.currentTime = 0;
    const playPromise = caneHitAudio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        playNoise(0.08, 0.14, 450);
        playTone(540, 0.11, "square", 0.06, 0.01);
      });
    }
  } catch {
    playNoise(0.08, 0.14, 450);
    playTone(540, 0.11, "square", 0.06, 0.01);
  }
}

function playHitSound(toolKey) {
  if (toolKey === "cane") {
    caneHitAudio.volume = isR18Lite ? 0.95 : 0.8;
    playCaneSample();
    if (isR18Lite) {
      playTone(720, 0.055, "triangle", 0.03, 0.01);
    }
    return;
  }
  const selected = HAND_VARIANTS[Math.floor(Math.random() * HAND_VARIANTS.length)];
  if (isR18Lite) {
    playNoise(selected.noise[0], selected.noise[1] * 0.8, selected.noise[2] + 130);
    playTone(selected.tone[0] + 110, selected.tone[1], "sine", selected.tone[3] * 0.85, 0.01);
  } else {
    playNoise(...selected.noise);
    playTone(...selected.tone);
  }
}

function playMissSound() {
  playTone(140, 0.07, "sine", 0.035);
}

function playStartSound() {
  playTone(420, 0.09, "triangle", 0.045);
  playTone(560, 0.1, "triangle", 0.045, 0.09);
}

function playEndSound() {
  playTone(440, 0.1, "sine", 0.04);
  playTone(330, 0.14, "sine", 0.04, 0.1);
}

function syncSoundButton() {
  soundBtn.textContent = isMuted ? "🔇 音效关" : "🔊 音效开";
  soundBtn.classList.toggle("muted", isMuted);
}

function syncR18Button() {
  r18Btn.textContent = isR18Lite ? "🩷 R18-lite 开" : "🩷 R18-lite 关";
  r18Btn.classList.toggle("active", isR18Lite);
  document.body.classList.toggle("r18-lite", isR18Lite);
}

function syncBerserkMode() {
  document.body.classList.toggle("berserk-mode", isBerserkMode);
}

function showAchievement(message) {
  achievementToastEl.textContent = message;
  achievementToastEl.classList.remove("show");
  void achievementToastEl.offsetWidth;
  achievementToastEl.classList.add("show");
}

function clearAuthTimers() {
  authTimers.forEach((id) => clearTimeout(id));
  authTimers = [];
}

function normalizePlayerName(name) {
  return name === "屁屁" ? "世界级屁屁" : name;
}

function appendAuthLine(text) {
  const line = document.createElement("p");
  line.className = "auth-line";
  line.textContent = text;
  authLinesEl.appendChild(line);
}

function setAuthUiDisabled(disabled) {
  nameInputEl.disabled = disabled;
  authBtnEl.disabled = disabled;
}

function syncAuthDetectionPreview() {
  const isSpecial = nameInputEl.value.trim() === "屁屁";
  authPanelEl.classList.toggle("detected", isSpecial);
  authHintEl.innerHTML = isSpecial
    ? "检测到高等级屁屁<br />系统正在重新校准…"
    : "系统将验证你的屁屁身份<br />认证通过后即可开始挑战";
}

function loadLeaderboard() {
  try {
    return JSON.parse(localStorage.getItem(LEADERBOARD_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveLeaderboard(entryName, entryScore) {
  const board = loadLeaderboard();
  board.push({ name: entryName, score: entryScore, ts: Date.now() });
  board.sort((a, b) => b.score - a.score || a.ts - b.ts);
  const next = board.slice(0, 30);
  localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(next));
  return next;
}

function renderLeaderboard(list = loadLeaderboard()) {
  leaderboardListEl.innerHTML = "";
  const top = list.slice(0, 3);
  if (top.length === 0) {
    const li = document.createElement("li");
    li.textContent = "暂无成绩";
    leaderboardListEl.appendChild(li);
    return;
  }
  top.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = `${item.name}  ${item.score}`;
    leaderboardListEl.appendChild(li);
  });
}

function completeAuth(name) {
  playerName = name;
  displayName = normalizePlayerName(name);
  isAuthenticated = true;
  setAuthUiDisabled(false);
  authOverlayEl.classList.add("hidden");
  startBtn.disabled = false;
  restartBtn.disabled = true;
  msgEl.textContent = `认证完成：${displayName}。点击“开始游戏”后，追着🍑打！`;
}

function startAuthFlow() {
  const raw = nameInputEl.value.trim();
  const name = raw || "匿名玩家";
  clearAuthTimers();
  authLinesEl.innerHTML = "";
  authFooterEl.textContent = "";
  syncAuthDetectionPreview();
  setAuthUiDisabled(true);

  if (name === "屁屁") {
    const lines = [
      "目标屁屁已被我锁定",
      "秘密模式解锁",
      "检测到玩家身份：\n屁屁",
      "认证完成：\n世界级屁屁",
    ];
    lines.forEach((line, index) => {
      const id = setTimeout(() => appendAuthLine(line), index * 900);
      authTimers.push(id);
    });
    const footerId = setTimeout(() => {
      authFooterEl.textContent = "本游戏专为屁屁制作";
    }, 3 * 900 + 260);
    authTimers.push(footerId);
    const doneId = setTimeout(() => {
      completeAuth(name);
    }, 4 * 900 + 1000);
    authTimers.push(doneId);
    return;
  }

  const id = setTimeout(() => {
    appendAuthLine(`认证完成：\n${name}`);
  }, 220);
  authTimers.push(id);
  const doneId = setTimeout(() => {
    completeAuth(name);
  }, 1400);
  authTimers.push(doneId);
}

function setStartGreeting() {
  msgEl.textContent = `准备好了吗，${displayName || GIFT_NAME}？`;
}

function clearPrestartTimers() {
  prestartTimers.forEach((id) => clearTimeout(id));
  prestartTimers = [];
}

function showPrestartSequence(onDone) {
  clearPrestartTimers();
  prestartLineEl.textContent = `准备好了吗，${displayName || GIFT_NAME}？`;
  prestartOverlayEl.classList.add("show");

  const steps = ["3", "2", "1"];
  steps.forEach((num, index) => {
    const t = setTimeout(() => {
      countdownNumEl.textContent = num;
      countdownNumEl.classList.remove("countdown-pop");
      void countdownNumEl.offsetWidth;
      countdownNumEl.classList.add("countdown-pop");
    }, index * 800);
    prestartTimers.push(t);
  });

  const endTimer = setTimeout(() => {
    prestartOverlayEl.classList.remove("show");
    onDone();
  }, 3 * 800 + 120);
  prestartTimers.push(endTimer);
}

function startActiveRound() {
  running = true;
  msgEl.textContent = `开打！当前工具 ${TOOLS[currentTool].label}${isR18Lite ? "（R18-lite）" : ""}${isBerserkMode ? "（屁屁暴走）" : ""}，历史最高 ${best} 分。`;
  updateUI();
  randomPos();
  clearInterval(timerId);
  clearTimeout(moveId);

  timerId = setInterval(() => {
    timeLeft -= 1;
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateUI();
      endGame();
      return;
    }
    updateUI();
  }, 1000);

  moveLoop();
}

function getTargetCenter() {
  return {
    x: parseFloat(targetEl.style.left || "50"),
    y: parseFloat(targetEl.style.top || "50"),
  };
}

function triggerArenaShake() {
  arenaEl.classList.remove("shake");
  void arenaEl.offsetWidth;
  arenaEl.classList.add("shake");
}

function triggerArenaFlash() {
  arenaFlashEl.classList.remove("show");
  void arenaFlashEl.offsetWidth;
  arenaFlashEl.classList.add("show");
}

function showTeaseBubble() {
  const { x, y } = getTargetCenter();
  teaseBubbleEl.style.left = `${x}px`;
  teaseBubbleEl.style.top = `${y}px`;
  const wordPool = isR18Lite ? TEASE_WORDS_R18 : TEASE_WORDS;
  teaseBubbleEl.textContent = wordPool[Math.floor(Math.random() * wordPool.length)];
  teaseBubbleEl.classList.remove("show");
  void teaseBubbleEl.offsetWidth;
  teaseBubbleEl.classList.add("show");
}

function showComboFx() {
  if (SPECIAL_COMBO_LINES[combo]) {
    comboFxEl.textContent = SPECIAL_COMBO_LINES[combo];
    comboFxEl.classList.remove("show");
    void comboFxEl.offsetWidth;
    comboFxEl.classList.add("show");
    return;
  }
  let label = "";
  if (combo > 0 && combo % 20 === 0) {
    label = isR18Lite ? "💘 Ecstasy Chain" : "✨ Master Slap";
  } else if (combo > 0 && combo % 10 === 0) {
    label = isR18Lite ? "💞 Sweet Tempo!" : "💗 Perfect!";
  } else if (combo > 0 && combo % 5 === 0) {
    label = isR18Lite ? `🌙 夜色连击 x${combo}` : `🔥 连击 x${combo}`;
  }
  if (!label) return;
  comboFxEl.textContent = label;
  comboFxEl.classList.remove("show");
  void comboFxEl.offsetWidth;
  comboFxEl.classList.add("show");
}

function spawnParticles() {
  const { x, y } = getTargetCenter();
  const baseCount = 2 + Math.floor(Math.random() * 3);
  const count = baseCount + (isBerserkMode ? 6 : 0);
  const particlePool = isR18Lite ? PARTICLES_R18 : PARTICLES;
  for (let i = 0; i < count; i += 1) {
    const p = document.createElement("span");
    p.className = "particle";
    p.textContent = particlePool[Math.floor(Math.random() * particlePool.length)];
    const dx = (Math.random() * 34 - 17).toFixed(1);
    const dy = (Math.random() * 24 - 12).toFixed(1);
    const ex = (Math.random() * 64 - 32).toFixed(1);
    const ey = (-36 - Math.random() * 34).toFixed(1);
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.setProperty("--x0", "-50%");
    p.style.setProperty("--y0", "-50%");
    p.style.setProperty("--x1", `calc(-50% + ${dx}px)`);
    p.style.setProperty("--y1", `calc(-50% + ${dy}px)`);
    p.style.setProperty("--x2", `calc(-50% + ${ex}px)`);
    p.style.setProperty("--y2", `calc(-50% + ${ey}px)`);
    particleLayerEl.appendChild(p);
    p.addEventListener("animationend", () => p.remove(), { once: true });
  }
}

function updateTargetMoodOnHit() {
  clearTimeout(targetMoodTimer);
  if (isR18Lite) {
    targetEl.textContent = combo >= 12 ? "🍑💞" : "🍑💗";
  } else {
    targetEl.textContent = combo >= 12 ? "🍑✨" : "🍑💢";
  }
  targetMoodTimer = setTimeout(() => {
    if (isR18Lite) {
      targetEl.textContent = combo >= 10 ? "🍑💞" : "🍑";
      return;
    }
    targetEl.textContent = combo >= 10 ? "🍑✨" : "🍑";
  }, 220);
}

function resetTargetMood() {
  clearTimeout(targetMoodTimer);
  targetEl.textContent = "🍑";
}

function getEndBadgeText() {
  if (isR18Lite) {
    return `评价：调皮指数：${Math.min(99, score)}\n结论：欠打`;
  }
  if (score <= 10) return "今天很温柔";
  if (score <= 30) return "有点坏";
  if (score <= 50) return "专业打屁屁选手";
  return "屁屁克星";
}

function setToolVisual(toolKey) {
  const tool = TOOLS[toolKey];
  toolVisualIconEl.textContent = tool.icon;
  toolVisualEl.className = `tool-visual tool-${toolKey}`;
}

function placeToolOnTarget() {
  const x = parseFloat(targetEl.style.left || "50");
  const y = parseFloat(targetEl.style.top || "50");
  toolVisualEl.style.left = `${x}px`;
  toolVisualEl.style.top = `${y}px`;
}

function playToolStrike() {
  placeToolOnTarget();
  toolVisualEl.classList.remove("strike");
  void toolVisualEl.offsetWidth;
  toolVisualEl.classList.add("strike");
}

function randomPos() {
  const rect = arenaEl.getBoundingClientRect();
  const size = targetEl.offsetWidth;
  const padding = Math.max(10, size * 0.08);
  const maxX = Math.max(1, rect.width - size - padding * 2);
  const maxY = Math.max(1, rect.height - size - padding * 2);
  const x = Math.random() * maxX + size / 2 + padding;
  const y = Math.random() * maxY + size / 2 + padding;
  targetEl.style.left = `${x}px`;
  targetEl.style.top = `${y}px`;
}

function showHitText(text) {
  hitTextEl.textContent = text;
  hitTextEl.classList.remove("show");
  void hitTextEl.offsetWidth;
  hitTextEl.classList.add("show");
}

function updateUI() {
  scoreEl.textContent = String(score);
  timeEl.textContent = String(timeLeft);
  comboEl.textContent = String(combo);
}

function updateTargetScaleByCombo() {
  const isLite = isR18Lite ? 1 : 0;
  const maxScale = 1.24 + isLite * 0.08;
  const scale = Math.min(maxScale, 1 + combo * (0.012 + isLite * 0.002));
  targetEl.style.setProperty("--target-scale", scale.toFixed(3));
}

function moveLoop() {
  if (!running) return;
  randomPos();
  const baseSpeed = Math.max(300, 900 - score * 8);
  const speed = isBerserkMode ? Math.max(120, Math.floor(baseSpeed * 0.52)) : baseSpeed;
  moveId = setTimeout(moveLoop, speed);
}

function endGame() {
  running = false;
  clearPrestartTimers();
  prestartOverlayEl.classList.remove("show");
  clearInterval(timerId);
  clearTimeout(moveId);
  startBtn.disabled = false;
  restartBtn.disabled = false;
  targetEl.disabled = true;

  if (score > best) {
    best = score;
    localStorage.setItem("spank_best", String(best));
    msgEl.textContent = `时间到！新纪录 ${score} 分！本局工具：${TOOLS[currentTool].label}。本游戏由：${GIFT_NAME}专属开发者 制作`;
    showAchievement("🎉 记录被打破\n\n看来你真的很会打屁屁。\n\n我认输。");
  } else {
    msgEl.textContent = `时间到！本局 ${score} 分，历史最高 ${best} 分。工具：${TOOLS[currentTool].label}。本游戏由：${GIFT_NAME}专属开发者 制作`;
  }
  if (score >= 50) {
    showAchievement("🏆 隐藏成就解锁\n\n「屁屁女王」\n\n看来你很擅长这个。");
  }
  endBadgeEl.textContent = isR18Lite
    ? getEndBadgeText()
    : `本局表现：${getEndBadgeText()} · 调皮指数 ${Math.min(99, score)}`;
  renderLeaderboard(saveLeaderboard(displayName || "匿名玩家", score));
  resetTargetMood();
  targetEl.style.setProperty("--target-scale", "1");
  playEndSound();
}

function startGame() {
  if (!isAuthenticated) return;
  resumeAudioContext();
  score = 0;
  timeLeft = 30;
  combo = 0;
  running = false;
  startBtn.disabled = true;
  restartBtn.disabled = false;
  targetEl.disabled = false;
  setStartGreeting();
  endBadgeEl.textContent = "";
  targetEl.style.setProperty("--target-scale", "1");
  playStartSound();
  updateUI();
  clearInterval(timerId);
  clearTimeout(moveId);
  showPrestartSequence(startActiveRound);
}

targetEl.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  resumeAudioContext();
  if (!running) return;
  combo += 1;
  const base = 1 + Math.floor(combo / 5);
  const gain = Math.max(1, Math.round(base * TOOLS[currentTool].multiplier));
  score += gain;
  updateUI();
  updateTargetScaleByCombo();
  triggerArenaShake();
  triggerArenaFlash();
  playToolStrike();
  playHitSound(currentTool);
  showTeaseBubble();
  showComboFx();
  spawnParticles();
  updateTargetMoodOnHit();
  const hitWord = isR18Lite
    ? HIT_TEXT_R18[currentTool][Math.floor(Math.random() * HIT_TEXT_R18[currentTool].length)]
    : `${TOOLS[currentTool].text}!`;
  showHitText(`${isBerserkMode ? "暴走!" : hitWord} +${gain}`);
  randomPos();
});

arenaEl.addEventListener("pointerdown", (event) => {
  if (!running || event.target === targetEl) return;
  event.preventDefault();
  resumeAudioContext();
  if (combo > 0) {
    playMissSound();
  }
  combo = 0;
  resetTargetMood();
  targetEl.style.setProperty("--target-scale", "1");
  updateUI();
});

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);
window.addEventListener("resize", randomPos);
window.addEventListener("orientationchange", randomPos);

toolOptionsEl.addEventListener("click", (event) => {
  const button = event.target.closest(".tool-btn");
  if (!button) return;
  const selectedTool = button.dataset.tool;
  if (!TOOLS[selectedTool]) return;
  currentTool = selectedTool;
  setToolVisual(currentTool);
  toolOptionsEl.querySelectorAll(".tool-btn").forEach((btn) => {
    btn.classList.toggle("active", btn === button);
  });
  if (!running) {
    msgEl.textContent = `已选择 ${TOOLS[currentTool].label}${isR18Lite ? "（R18-lite）" : ""}。点击“开始游戏”后，追着🍑打！历史最高 ${best} 分。`;
  }
});

soundBtn.addEventListener("click", () => {
  isMuted = !isMuted;
  localStorage.setItem("spank_muted", isMuted ? "1" : "0");
  syncSoundButton();
  if (!isMuted) {
    resumeAudioContext();
    playTone(600, 0.08, "triangle", 0.04);
  }
});

r18Btn.addEventListener("click", () => {
  isR18Lite = !isR18Lite;
  localStorage.setItem("spank_r18_lite", isR18Lite ? "1" : "0");
  syncR18Button();
  resetTargetMood();
  if (!running) {
    msgEl.textContent = `当前工具 ${TOOLS[currentTool].label}${isR18Lite ? "（R18-lite）" : ""}。点击“开始游戏”后，追着🍑打！历史最高 ${best} 分。`;
  }
  updateTargetScaleByCombo();
});

gameTitleEl.addEventListener("pointerdown", () => {
  titleTapCount += 1;
  clearTimeout(titleTapResetTimer);
  titleTapResetTimer = setTimeout(() => {
    titleTapCount = 0;
  }, 1800);

  if (titleTapCount < 5) return;
  titleTapCount = 0;
  isBerserkMode = !isBerserkMode;
  syncBerserkMode();
  showAchievement(
    isBerserkMode
      ? "🍑 秘密模式解锁\n\n屁屁暴走模式"
      : "🍑 秘密模式关闭\n\n已恢复普通速度"
  );
});

authBtnEl.addEventListener("click", startAuthFlow);
nameInputEl.addEventListener("input", syncAuthDetectionPreview);
nameInputEl.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  startAuthFlow();
});

updateUI();
setToolVisual(currentTool);
syncSoundButton();
syncR18Button();
syncBerserkMode();
renderLeaderboard();
startBtn.disabled = true;
restartBtn.disabled = true;
targetEl.disabled = true;
targetEl.style.setProperty("--target-scale", "1");
msgEl.textContent = "请先完成身份认证。";

setTimeout(() => {
  nameInputEl.focus();
  syncAuthDetectionPreview();
}, 80);
