import {
  ALL_BOOSTERS,
  LEVELS,
  UNIS,
  calculateAtar,
  calculatePrestigeMultiplier,
  createInitialSave,
  formatAtar,
  getLevelCap,
  getMarkPhase,
} from "./simulation.js";

const SAVE_KEY = "atar-runner-save-v6";
const root = document.querySelector("#app");

const loadSave = () => {
  try {
    const loaded = { ...createInitialSave(), ...JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") };
    loaded.highestAtar = Math.max(loaded.highestAtar ?? 0, loaded.atar ?? 0);
    loaded.atar = loaded.highestAtar;
    return loaded;
  } catch {
    return createInitialSave();
  }
};

let save = loadSave();
const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save));

root.innerHTML = `
  <main class="shell">
    <section class="game-stage" id="play">
      <canvas id="game-canvas" aria-label="ATAR Runner game"></canvas>
      <div class="hud">
        <div class="hud-chip primary"><span id="primary-metric-label">Assessment Marks</span><strong id="atar-value">0.00</strong></div>
        <div class="hud-chip"><span>Score</span><strong id="score-value">0</strong></div>
        <div class="hud-chip"><span>Level</span><strong id="level-value">1</strong></div>
        <div class="hud-chip phase"><span id="phase-label">Assessment Marks</span><strong id="phase-value">0%</strong></div>
      </div>
      <div class="top-actions">
        <button class="icon-button" id="pause-button" aria-label="Pause or resume game" title="Pause or resume">II</button>
        <button class="icon-button" id="restart-button" aria-label="Restart current run" title="Restart">R</button>
      </div>
      <div class="pause-badge hidden" id="pause-badge">Paused <span>Press P or Esc to resume</span></div>
      <div class="touch-controls">
        <button id="touch-slide">Slide</button>
        <button id="touch-jump">Jump</button>
      </div>
      <div class="start-panel" id="start-panel">
        <div>
          <p class="eyebrow">Portfolio Prototype</p>
          <h1>ATAR Bot Runner</h1>
          <p class="intro">Run the school year as a study bot. Collect marks, dodge one-shot blockers, unlock boosters, then apply to universities after 99.95.</p>
          <div class="how-to-play">
            <div>
              <span class="shape-icon square"></span>
              <strong>Square blockers</strong>
              <p>Jump over them. Sliding into these still ends the run.</p>
            </div>
            <div>
              <span class="shape-icon wide"></span>
              <strong>Wide blockers</strong>
              <p>Slide under them. They sit across your lane.</p>
            </div>
            <div>
              <span class="shape-icon pickup"></span>
              <strong>Bright pickups</strong>
              <p>Collect marks, score, boosters, and progress. Fill the level bar to move on.</p>
            </div>
          </div>
          <p class="controls-hint"><strong>Controls</strong> Space / W / Up: double jump &nbsp; S / Down / Shift: slide &nbsp; P / Esc: pause &nbsp; R: restart</p>
        </div>
        <div class="panel-actions">
          <button class="primary-button" id="play-button">Play Current Level</button>
          <button class="secondary-button" id="endless-button">Endless Locked</button>
        </div>
      </div>
      <div class="death-panel hidden" id="death-panel">
        <p class="eyebrow">Run Ended</p>
        <h2 id="death-title">Try Again</h2>
        <p id="death-copy">That blocker ended the attempt.</p>
        <div class="panel-actions">
          <button class="primary-button" id="retry-button">Retry Level</button>
          <button class="secondary-button" id="menu-button">Back To Menu</button>
        </div>
      </div>
      <div class="toast" id="toast"></div>
    </section>
    <section class="content-band levels-band" id="levels">
      <div class="section-heading">
        <p class="eyebrow">Scroll Progression</p>
        <h2>Five Levels</h2>
      </div>
      <div class="level-grid" id="level-grid"></div>
    </section>
    <section class="content-band booster-band">
      <div class="section-heading">
        <p class="eyebrow">Unlocked In Level 2</p>
        <h2>Extension Boosters</h2>
      </div>
      <div class="booster-grid" id="booster-grid"></div>
    </section>
    <section class="content-band endless-band" id="endless">
      <div class="section-heading">
        <p class="eyebrow">Unlocked After Level 5</p>
        <h2>Endless Runner</h2>
        <p>After finishing the HSC level, endless mode lets you use any bot skin and push score with your university multiplier.</p>
      </div>
      <div class="endless-card" id="endless-card"></div>
    </section>
    <section class="content-band uni-band" id="universities">
      <div class="section-heading">
        <p class="eyebrow">After Victory</p>
        <h2>Apply To Universities</h2>
        <p>Your ATAR stays locked in. Each manual application spends score only, and accepted universities increase your prestige multiplier.</p>
      </div>
      <div class="result-strip" id="result-strip"></div>
      <div class="uni-grid" id="uni-grid"></div>
    </section>
  </main>
`;

const canvas = document.querySelector("#game-canvas");
const ctx = canvas.getContext("2d");
const els = {
  startPanel: document.querySelector("#start-panel"),
  deathPanel: document.querySelector("#death-panel"),
  deathTitle: document.querySelector("#death-title"),
  deathCopy: document.querySelector("#death-copy"),
  playButton: document.querySelector("#play-button"),
  retryButton: document.querySelector("#retry-button"),
  menuButton: document.querySelector("#menu-button"),
  endlessButton: document.querySelector("#endless-button"),
  pauseButton: document.querySelector("#pause-button"),
  pauseBadge: document.querySelector("#pause-badge"),
  restartButton: document.querySelector("#restart-button"),
  touchJump: document.querySelector("#touch-jump"),
  touchSlide: document.querySelector("#touch-slide"),
  atar: document.querySelector("#atar-value"),
  primaryMetricLabel: document.querySelector("#primary-metric-label"),
  score: document.querySelector("#score-value"),
  level: document.querySelector("#level-value"),
  phaseLabel: document.querySelector("#phase-label"),
  phaseValue: document.querySelector("#phase-value"),
  toast: document.querySelector("#toast"),
  levelGrid: document.querySelector("#level-grid"),
  boosterGrid: document.querySelector("#booster-grid"),
  endlessCard: document.querySelector("#endless-card"),
  uniGrid: document.querySelector("#uni-grid"),
  resultStrip: document.querySelector("#result-strip"),
};

const palette = {
  ink: "#f7fbff",
  cyan: "#78e3ff",
  mint: "#7cf8b9",
  gold: "#ffd166",
  rose: "#ff6b8a",
  violet: "#b8a1ff",
  bg: "#0b1322",
};

const botForms = [
  null,
  { shell: "#8fb4c9", accent: "#64e8ff", glow: "#64e8ff", name: "Study Bot Mk I" },
  { shell: "#9bc7b1", accent: "#7cf8b9", glow: "#7cf8b9", name: "Pre-Lim Bot Mk II" },
  { shell: "#b4a7e8", accent: "#cdb4ff", glow: "#cdb4ff", name: "Y12 Bot Mk III" },
  { shell: "#e3b36b", accent: "#ffd166", glow: "#ffd166", name: "Trial Bot Mk IV" },
  { shell: "#f27682", accent: "#ffffff", glow: "#ff8ca0", name: "HSC Bot Mk V" },
];

const collectibles = [
  { kind: "quiz", label: "Quiz +", value: 360, color: "#7bdff2", shape: "card" },
  { kind: "notes", label: "Notes", value: 440, color: "#b8f7d4", shape: "book" },
  { kind: "focus", label: "Focus", value: 540, color: "#f6bd60", shape: "bolt" },
  { kind: "tutor", label: "Tutor", value: 680, color: "#ffafcc", shape: "chat" },
  { kind: "pastPaper", label: "Past Paper", value: 860, color: "#ffffff", shape: "paper" },
  { kind: "studyGroup", label: "Group", value: 760, color: "#cdb4ff", shape: "chat" },
  { kind: "flashcards", label: "Cards", value: 620, color: "#a9def9", shape: "card" },
  { kind: "practice", label: "Practice", value: 980, color: "#9bf6ff", shape: "book" },
  { kind: "bonusMarks", label: "Bonus", value: 1400, color: "#ffd166", shape: "star" },
];

const hazards = [
  { kind: "burnout", label: "Burnout", icon: "!", color: "#ff5e6c", airborne: false, requiresJump: true, weight: 15 },
  { kind: "exam", label: "Exam", icon: "EX", color: "#ffb703", airborne: false, requiresJump: true, weight: 14 },
  { kind: "quizBlock", label: "Quiz", icon: "Q", color: "#66a6ff", airborne: false, requiresJump: true, weight: 12 },
  { kind: "zzz", label: "ZZZ", icon: "ZZZ", color: "#8f86ff", airborne: true, requiresSlide: true, weight: 13 },
  { kind: "phone", label: "Phone", icon: "APP", color: "#95a5a6", airborne: true, requiresSlide: true, weight: 11 },
  { kind: "late", label: "Late", icon: "LATE", color: "#ef8354", airborne: false, requiresJump: true, weight: 10 },
  { kind: "essayWall", label: "Essay", icon: "ESS", color: "#f78fb3", airborne: true, requiresSlide: true, weight: 10 },
  { kind: "cram", label: "Cram", icon: "CRAM", color: "#c44569", airborne: false, requiresJump: true, weight: 9 },
  { kind: "doubt", label: "Doubt", icon: "?", color: "#778beb", airborne: true, requiresJump: true, weight: 8 },
];

const game = {
  width: 0,
  height: 0,
  dpr: 1,
  running: false,
  paused: false,
  endless: false,
  currentLevel: LEVELS[0],
  levelGoal: LEVELS[0].distanceGoal,
  distance: 0,
  speed: 410,
  nextCollectible: 260,
  nextHazard: 620,
  hazardCursor: 0,
  lastHazardKind: "",
  lastHazardMove: "",
  lastTime: performance.now(),
  lastPersistAt: 0,
  skyOffset: 0,
  groundOffset: 0,
  invincibleUntil: 0,
  slideUntil: 0,
  levelStartScore: 0,
  runMarks: 0,
  gameOverReason: "",
  overlayMode: "menu",
  runStartedAt: 0,
  lastRunAtar: 0,
  lastRunLevelId: 1,
  particles: [],
  rings: [],
  objects: [],
  cameraShake: 0,
  lastDustAt: 0,
  player: {
    x: 160,
    y: 0,
    width: 58,
    height: 88,
    vy: 0,
    grounded: true,
    botStage: 1,
    jumpsLeft: 2,
    lastJumpAt: -Infinity,
    lastGroundedAt: performance.now(),
    jumpBufferUntil: 0,
    squashUntil: 0,
    secondJumpUntil: 0,
  },
};

const JUMP_BUFFER_MS = 130;
const DOUBLE_JUMP_GUARD_MS = 45;
const COYOTE_TIME_MS = 90;
const FIRST_JUMP_VELOCITY = -735;
const SECOND_JUMP_VELOCITY = -625;

const resize = () => {
  const viewport = window.visualViewport;
  game.width = Math.max(320, Math.floor(viewport?.width ?? window.innerWidth));
  game.height = Math.max(520, Math.floor(viewport?.height ?? window.innerHeight));
  game.dpr = isMobileViewport() ? Math.min(1.35, window.devicePixelRatio || 1) : Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(game.width * game.dpr);
  canvas.height = Math.floor(game.height * game.dpr);
  canvas.style.width = `${game.width}px`;
  canvas.style.height = `${game.height}px`;
  ctx.setTransform(game.dpr, 0, 0, game.dpr, 0, 0);
  game.player.x = playerStartX();
  game.player.y = Math.min(game.player.y || floorY() - game.player.height, floorY() - game.player.height);
};

const isMobileViewport = () => game.width <= 720;
const floorY = () => game.height - (isMobileViewport() ? 96 : 78);
const playerStartX = () => Math.max(78, Math.min(160, game.width * 0.19));
const clearedBotStage = () => Math.min(5, Math.max(1, save.completedLevels.length + 1));
const activeLevel = () => (game.running || game.gameOverReason) ? game.currentLevel : LEVELS.find((level) => level.id === save.highestUnlockedLevel) ?? LEVELS[0];
const runAtar = () => calculateAtar(game.runMarks, getLevelCap(game.currentLevel.id));
const markProgress = () => Math.min(1, runAtar() / getLevelCap(game.currentLevel.id));
const distanceProgress = () => game.endless ? 1 : Math.min(1, game.distance / game.levelGoal);
const levelProgress = () => Math.min(markProgress(), distanceProgress());
const runMarkPercent = () => Math.min(100, Math.round(levelProgress() * 100));
const playerRect = () => {
  const sliding = performance.now() < game.slideUntil;
  return {
    x: game.player.x + (sliding ? 24 : 22),
    y: game.player.y + (sliding ? 58 : 18),
    w: sliding ? 54 : 42,
    h: sliding ? 30 : 68,
  };
};

const showToast = (message) => {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.setTimeout(() => els.toast.classList.remove("show"), 2100);
};

const renderHud = () => {
  const level = activeLevel();
  const attemptMode = game.running || Boolean(game.gameOverReason);
  const shownAtar = game.running ? runAtar() : game.gameOverReason ? game.lastRunAtar : save.highestAtar;
  const phase = attemptMode ? {
    name: level.markPhase,
    progress: game.running ? levelProgress() : Math.min(1, shownAtar / getLevelCap(level.id)),
  } : getMarkPhase(save.highestUnlockedLevel, save.score);
  els.primaryMetricLabel.textContent = level.markPhase;
  els.atar.textContent = formatAtar(shownAtar);
  els.score.textContent = `${Math.floor(save.score)}`;
  els.level.textContent = `${level.id}`;
  els.phaseLabel.textContent = phase.name;
  els.phaseValue.textContent = `${Math.min(100, Math.round(phase.progress * 100))}%`;
  els.endlessButton.textContent = save.victory ? "Endless Runner" : "Endless Locked";
  els.endlessButton.disabled = !save.victory;
};

const renderLevels = () => {
  els.levelGrid.innerHTML = LEVELS.map((level) => {
    const locked = save.victory ? false : level.id !== save.highestUnlockedLevel;
    const complete = save.completedLevels.includes(level.id);
    const active = level.id === save.highestUnlockedLevel && !complete;
    const canChooseCharacter = save.victory;
    const status = save.victory ? "Replay" : complete ? "Cleared" : locked ? "Locked" : "Next";
    return `
      <article class="level-card ${locked ? "locked" : ""} ${active ? "active" : ""}">
        <div class="level-top">
          <span class="level-number">Level ${level.id}</span>
          <span>${status}</span>
        </div>
        <h3>${level.name}</h3>
        <p>${level.description}</p>
        <div class="level-meta">
          <span>${level.markPhase}</span>
          <strong>Cap ${formatAtar(level.atarCap)}</strong>
        </div>
        <button data-level="${level.id}" ${locked ? "disabled" : ""}>${save.victory ? "Replay" : active ? "Play Next" : "Locked"}</button>
        ${canChooseCharacter ? `<button class="character-button" data-character="${level.id}">Use ${botForms[level.id].name}</button>` : ""}
      </article>
    `;
  }).join("");

  els.levelGrid.querySelectorAll("button[data-level]").forEach((button) => {
    button.addEventListener("click", () => startLevel(Number(button.dataset.level), false));
  });
  els.levelGrid.querySelectorAll("button[data-character]").forEach((button) => {
    button.addEventListener("click", () => {
      save.favoriteCharacter = Number(button.dataset.character);
      persist();
      showToast(`Endless bot set to ${botForms[save.favoriteCharacter].name}.`);
    });
  });
};

const renderBoosters = () => {
  els.boosterGrid.innerHTML = ALL_BOOSTERS.map((booster) => {
    const unlocked = save.unlockedBoosters.includes(booster.id);
    return `
      <article class="booster-card ${unlocked ? "unlocked" : "locked"}">
        <div class="booster-icon">${booster.symbol}</div>
        <div>
          <h3>${booster.name}</h3>
          <p>${booster.description}</p>
          <span>${unlocked ? `${booster.multiplier}x active` : "Find it during Level 2"}</span>
        </div>
      </article>
    `;
  }).join("");
};

const renderUniversities = () => {
  const multiplier = calculatePrestigeMultiplier(save.acceptedUnis);
  els.resultStrip.innerHTML = `
    <div><span>Victory</span><strong>${save.victory ? "99.95 Achieved" : "Reach 99.95 to apply"}</strong></div>
    <div><span>Highest ATAR</span><strong>${formatAtar(save.highestAtar)}</strong></div>
    <div><span>Accepted</span><strong>${save.acceptedUnis.length}/10</strong></div>
    <div><span>Prestige Multiplier</span><strong>${multiplier.toFixed(2)}x</strong></div>
    <div><span>Spendable Score</span><strong>${Math.floor(save.score)}</strong></div>
  `;
  els.uniGrid.innerHTML = UNIS.map((uni) => {
    const accepted = save.acceptedUnis.includes(uni.id);
    const eligible = save.victory && save.atar >= uni.atarRequired && save.score >= uni.scoreCost && save.bestScore >= uni.scoreRequired;
    return `
      <article class="uni-card ${accepted ? "accepted" : ""} ${uni.difficulty >= 8 ? "elite" : ""}">
        <div class="uni-rank">${uni.difficulty >= 8 ? "Elite" : "Campus"}</div>
        <h3>${uni.name}</h3>
        <div class="uni-stats">
          <span>ATAR ${formatAtar(uni.atarRequired)}</span>
          <span>Best Score ${uni.scoreRequired}</span>
          <span>Apply Cost ${uni.scoreCost}</span>
        </div>
        <button data-uni="${uni.id}" ${accepted || !eligible ? "disabled" : ""}>${accepted ? "Accepted" : "Apply"}</button>
      </article>
    `;
  }).join("");

  els.uniGrid.querySelectorAll("button[data-uni]").forEach((button) => {
    button.addEventListener("click", () => applyToUniversity(button.dataset.uni));
  });
};

const renderAll = () => {
  renderHud();
  renderLevels();
  renderBoosters();
  renderUniversities();
  renderEndless();
};

const renderEndless = () => {
  const multiplier = calculatePrestigeMultiplier(save.acceptedUnis);
  els.endlessCard.innerHTML = `
    <article class="level-card ${save.victory ? "active" : "locked"}">
      <div class="level-top">
        <span class="level-number">Endless</span>
        <span>${save.victory ? "Unlocked" : "Locked"}</span>
      </div>
      <h3>Endless Runner</h3>
      <p>${save.victory ? `Current university multiplier: ${multiplier.toFixed(2)}x. Choose a bot skin above, then run forever.` : "Finish all five levels to unlock endless mode."}</p>
      <div class="level-meta">
        <span>Any bot skin</span>
        <strong>${save.victory ? "Ready" : "Beat HSC"}</strong>
      </div>
      <button id="endless-card-button" ${save.victory ? "" : "disabled"}>${save.victory ? "Start Endless" : "Locked"}</button>
    </article>
  `;
  els.endlessCard.querySelector("#endless-card-button")?.addEventListener("click", () => startLevel(5, true));
};

const applyToUniversity = (id) => {
  const uni = UNIS.find((entry) => entry.id === id);
  if (!uni || save.acceptedUnis.includes(id)) return;
  if (!save.victory) {
    showToast("Reach 99.95 ATAR before applying.");
    return;
  }
  if (save.atar < uni.atarRequired || save.bestScore < uni.scoreRequired) {
    showToast("You need both the ATAR and best score requirement.");
    return;
  }
  if (save.score < uni.scoreCost) {
    showToast("Not enough spendable score. Applications spend score, not ATAR.");
    return;
  }
  save.score -= uni.scoreCost;
  save.acceptedUnis = [...save.acceptedUnis, id];
  persist();
  renderAll();
  showToast(`${uni.name} accepted you. Score spent, ATAR untouched.`);
};

const startLevel = (levelId, endless) => {
  document.activeElement?.blur?.();
  const level = LEVELS.find((entry) => entry.id === levelId) ?? LEVELS[0];
  if (!save.victory && !endless && level.id !== save.highestUnlockedLevel) {
    showToast("Levels unlock one at a time. Beat the current level first.");
    return;
  }
  if (endless && !save.victory) {
    showToast("Beat all 5 levels and reach 99.95 first.");
    return;
  }
  enterPlayMode();
  els.deathPanel.classList.add("hidden");
  game.overlayMode = "playing";
  game.currentLevel = level;
  game.levelGoal = level.distanceGoal;
  game.endless = endless;
  game.running = true;
  game.paused = false;
  els.pauseBadge.classList.add("hidden");
  els.pauseButton.textContent = "II";
  els.pauseButton.setAttribute("aria-pressed", "false");
  game.distance = 0;
  game.speed = endless ? 500 : level.speed;
  game.nextCollectible = 220;
  game.nextHazard = 680;
  game.hazardCursor = 0;
  game.lastHazardKind = "";
  game.lastHazardMove = "";
  game.objects = [];
  game.particles = [];
  game.rings = [];
  game.cameraShake = 0;
  game.lastDustAt = 0;
  game.invincibleUntil = 0;
  game.slideUntil = 0;
  game.levelStartScore = save.score;
  game.runMarks = 0;
  game.gameOverReason = "";
  game.lastRunAtar = 0;
  game.lastRunAtar = 0;
  game.lastRunLevelId = level.id;
  game.runStartedAt = performance.now();
  game.lastPersistAt = performance.now();
  game.player.x = playerStartX();
  game.player.y = floorY() - game.player.height;
  game.player.vy = 0;
  game.player.grounded = true;
  game.player.jumpsLeft = 2;
  game.player.lastJumpAt = -Infinity;
  game.player.lastGroundedAt = performance.now();
  game.player.jumpBufferUntil = 0;
  game.player.squashUntil = 0;
  game.player.secondJumpUntil = 0;
  game.player.botStage = endless ? save.favoriteCharacter : level.id;
  els.startPanel.classList.add("hidden");
  showToast(endless ? "Endless mode: university multiplier is active." : `${level.name} started.`);
  renderHud();
};

const completeLevel = () => {
  game.running = false;
  els.deathPanel.classList.add("hidden");
  game.gameOverReason = "";
  save.completedLevels = Array.from(new Set([...save.completedLevels, game.currentLevel.id]));
  if (game.currentLevel.id < 5) {
    save.highestUnlockedLevel = Math.max(save.highestUnlockedLevel, game.currentLevel.id + 1);
    showLevelComplete(false);
  } else {
    winGame();
    return;
  }
  persist();
  renderAll();
};

const winGame = () => {
  game.running = false;
  game.gameOverReason = "";
  game.overlayMode = "victory";
  save.highestAtar = 99.95;
  save.atar = save.highestAtar;
  save.victory = true;
  save.completedLevels = [1, 2, 3, 4, 5];
  save.highestUnlockedLevel = 5;
  save.bestScore = Math.max(save.bestScore, save.score);
  persist();
  renderAll();
  showLevelComplete(true);
};

const consumeJump = (now) => {
  const canUseGroundJump = game.player.grounded || now - game.player.lastGroundedAt <= COYOTE_TIME_MS;
  const isFirstJump = game.player.jumpsLeft === 2 && canUseGroundJump;
  const isDoubleJump = game.player.jumpsLeft === 1 && now - game.player.lastJumpAt >= DOUBLE_JUMP_GUARD_MS;
  if (!isFirstJump && !isDoubleJump) return false;

  game.player.vy = isFirstJump ? FIRST_JUMP_VELOCITY : SECOND_JUMP_VELOCITY;
  game.player.grounded = false;
  game.player.jumpsLeft -= 1;
  game.player.lastJumpAt = now;
  game.player.jumpBufferUntil = 0;
  game.player.squashUntil = now + 120;
  if (isDoubleJump) {
    game.player.secondJumpUntil = now + 360;
    ring(game.player.x + 48, game.player.y + 56, palette.cyan, 44);
    burst(game.player.x + 48, game.player.y + 78, palette.cyan, 8, 0.32);
  }
  return true;
};

const jump = () => {
  if (!game.running || game.paused) return;
  const now = performance.now();
  if (!consumeJump(now)) game.player.jumpBufferUntil = now + JUMP_BUFFER_MS;
};

const slide = () => {
  if (!game.running || game.paused || !game.player.grounded) return;
  game.slideUntil = performance.now() + 720;
  game.player.squashUntil = performance.now() + 180;
};

const flashControl = (element) => {
  if (!element) return;
  element.classList.remove("pressed");
  void element.offsetWidth;
  element.classList.add("pressed");
  window.setTimeout(() => element.classList.remove("pressed"), 130);
};

const setPaused = (paused) => {
  if (!game.running) return;
  game.paused = paused;
  els.pauseButton.textContent = paused ? ">" : "II";
  els.pauseButton.setAttribute("aria-pressed", String(paused));
  els.pauseBadge.classList.toggle("hidden", !paused);
};

const performAction = (action) => {
  if (action === "jump") {
    flashControl(els.touchJump);
    jump();
  } else if (action === "slide") {
    flashControl(els.touchSlide);
    slide();
  } else if (action === "pause") {
    setPaused(!game.paused);
  } else if (action === "restart" && game.running) {
    startLevel(game.currentLevel.id, game.endless);
  } else if (action === "confirm") {
    if (game.overlayMode === "death" || game.overlayMode === "complete" || game.overlayMode === "victory") els.retryButton.click();
    else if (!game.running) els.playButton.click();
  }
};

const KEY_ACTIONS = new Map([
  ["Space", "jump"], ["KeyW", "jump"], ["ArrowUp", "jump"],
  ["KeyS", "slide"], ["ArrowDown", "slide"], ["ShiftLeft", "slide"], ["ShiftRight", "slide"],
  ["KeyP", "pause"], ["Escape", "pause"],
  ["KeyR", "restart"], ["Enter", "confirm"],
]);

const handleMobileTapZone = (event) => {
  if (!isMobileViewport() || !game.running || game.paused) return;
  if (event.target.closest("button, .start-panel, .death-panel, .level-card, .uni-card, .booster-card")) return;
  event.preventDefault();
  if (event.pointerId != null && event.currentTarget?.setPointerCapture) {
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
  }
  const y = event.clientY ?? event.touches?.[0]?.clientY ?? 0;
  if (y < game.height * 0.52) {
    performAction("jump");
  } else {
    performAction("slide");
  }
};

const addScore = (amount, fromPickup) => {
  const boosterMultiplier = save.unlockedBoosters.reduce((total, id) => {
    const booster = ALL_BOOSTERS.find((entry) => entry.id === id);
    return total * (booster?.multiplier ?? 1);
  }, 1);
  const prestige = game.endless ? calculatePrestigeMultiplier(save.acceptedUnis) : 1;
  const gained = fromPickup ? Math.floor(amount * boosterMultiplier * prestige) : amount;
  game.runMarks += gained;
  save.score += gained;
  save.bestScore = Math.max(save.bestScore, save.score);
  save.highestAtar = Math.max(save.highestAtar ?? 0, runAtar());
  save.atar = save.highestAtar;
  if (game.currentLevel.id === 5 && runAtar() >= 99.95 && !save.victory) {
    winGame();
    return;
  }
  renderHud();
  if (fromPickup || performance.now() - game.lastPersistAt > 1200) {
    game.lastPersistAt = performance.now();
    persist();
  }
};

const spawnCollectible = () => {
  const booster = maybeSpawnBooster();
  const item = booster ? { kind: "booster", value: 0, color: "#cdb4db", shape: "star", boosterId: booster.id, label: booster.symbol } : weightedCollectible();
  const lanes = [floorY() - 62, floorY() - 150, floorY() - 250];
  const x = nextSpawnX(140);
  const laneIndex = Math.floor(Math.random() * lanes.length);
  game.objects.push({
    type: "collectible",
    ...item,
    x,
    y: booster ? floorY() - 190 : lanes[laneIndex],
    size: booster ? 68 : 62,
    phase: Math.random() * Math.PI,
  });
  if (!booster && Math.random() < 0.28) {
    const chainLength = Math.random() < 0.25 ? 2 : 1;
    for (let i = 1; i <= chainLength; i += 1) {
      game.objects.push({
        type: "collectible",
        ...item,
        x: x + i * 86,
        y: lanes[(laneIndex + i) % lanes.length],
        size: 56,
        phase: Math.random() * Math.PI,
      });
    }
  }
};

const weightedCollectible = () => {
  const roll = Math.random() * 100;
  if (roll < 17) return collectibles[0];
  if (roll < 31) return collectibles[1];
  if (roll < 45) return collectibles[2];
  if (roll < 58) return collectibles[3];
  if (roll < 70) return collectibles[4];
  if (roll < 80) return collectibles[5];
  if (roll < 89) return collectibles[6];
  if (roll < 97) return collectibles[7];
  return collectibles[8];
};

const maybeSpawnBooster = () => {
  if (game.currentLevel.id !== 2 || game.endless) return null;
  return ALL_BOOSTERS.find((booster) => !save.unlockedBoosters.includes(booster.id) && game.distance >= booster.levelDistance) ?? null;
};

const spawnHazard = () => {
  const hazard = chooseHazard();
  game.hazardCursor += 1;
  game.lastHazardKind = hazard.kind;
  game.lastHazardMove = hazard.requiresSlide ? "slide" : hazard.requiresJump ? "jump" : "ground";
  const x = nextSpawnX(170);
  game.objects.push({
    type: "hazard",
    ...hazard,
    x,
    y: hazard.airborne ? floorY() - 92 : floorY() - 70,
    width: hazard.airborne ? 126 : 88,
    height: hazard.airborne ? 72 : 78,
  });
};

const chooseHazard = () => {
  const pool = hazards.filter((hazard) => {
    const move = hazard.requiresSlide ? "slide" : hazard.requiresJump ? "jump" : "ground";
    if (hazard.kind === game.lastHazardKind) return false;
    if (move === game.lastHazardMove && Math.random() < 0.52) return false;
    return true;
  });
  const choices = pool.length ? pool : hazards;
  const total = choices.reduce((sum, hazard) => sum + (hazard.weight ?? 1), 0);
  let roll = Math.random() * total;
  for (const hazard of choices) {
    roll -= hazard.weight ?? 1;
    if (roll <= 0) return hazard;
  }
  return choices[choices.length - 1] ?? hazards[0];
};

const collide = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const collectObject = (obj) => {
  burst(obj.x, obj.y, obj.color, 16, 0.55);
  ring(obj.x, obj.y, obj.color, 58);
  if (obj.kind === "booster") {
    save.unlockedBoosters = Array.from(new Set([...save.unlockedBoosters, obj.boosterId]));
    const booster = ALL_BOOSTERS.find((entry) => entry.id === obj.boosterId);
    persist();
    renderAll();
    showToast(`${booster.name} unlocked.`);
    return;
  }
  addScore(obj.value, true);
};

const hitHazard = (obj) => {
  const now = performance.now();
  if (now < game.invincibleUntil) return;
  if (now - game.runStartedAt < 1200) return;
  const sliding = now < game.slideUntil;
  if (obj.requiresSlide && sliding) {
    burst(obj.x, obj.y, palette.gold);
    addScore(520, true);
    showToast("Clean slide. Bonus marks banked.");
    return;
  }
  game.invincibleUntil = now + 1250;
  game.cameraShake = 13;
  burst(game.player.x + 40, game.player.y + 40, palette.rose, 24, 0.7);
  endRun(`${obj.label} ended the run.`);
};

const endRun = (reason) => {
  game.lastRunAtar = runAtar();
  game.lastRunLevelId = game.currentLevel.id;
  game.running = false;
  els.pauseBadge.classList.add("hidden");
  game.gameOverReason = reason;
  game.overlayMode = "death";
  persist();
  renderAll();
  els.startPanel.classList.add("hidden");
  els.deathTitle.textContent = "Retry?";
  els.deathCopy.textContent = `${reason} You reached ${formatAtar(game.lastRunAtar)} ATAR this attempt.`;
  els.retryButton.textContent = "Retry Level";
  els.deathPanel.classList.remove("hidden");
  showToast(`${reason} Retry when ready.`);
};

const showLevelComplete = (victory) => {
  game.overlayMode = victory ? "victory" : "complete";
  els.pauseBadge.classList.add("hidden");
  els.startPanel.classList.add("hidden");
  els.deathPanel.classList.remove("hidden");
  els.deathTitle.textContent = victory ? "99.95 Achieved" : "Level Complete";
  els.deathCopy.textContent = victory
    ? "Universities and endless mode are unlocked. You can go to the menu or keep running endless."
    : `Level ${game.currentLevel.id} cleared. Bot upgraded and Level ${save.highestUnlockedLevel} is ready.`;
  els.retryButton.textContent = victory ? "Start Endless" : "Next Level";
  showToast(victory ? "Victory unlocked." : `Level ${game.currentLevel.id} complete.`);
};

const enterPlayMode = () => {
  document.body.classList.add("is-playing");
  document.querySelector("#play")?.scrollIntoView({ block: "start" });
};

const leavePlayMode = () => {
  document.body.classList.remove("is-playing");
  game.overlayMode = "menu";
};

const nextSpawnX = (gap) => {
  let x = game.width + 120 + Math.random() * 90;
  let guard = 0;
  while (game.objects.some((obj) => Math.abs(obj.x - x) < gap) && guard < 8) {
    x += gap;
    guard += 1;
  }
  return x;
};

const burst = (x, y, color, count = 18, life = 0.55) => {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 260,
      vy: (Math.random() - 0.7) * 220,
      life,
      maxLife: life,
      size: 2 + Math.random() * 4,
      color,
    });
  }
};

const ring = (x, y, color, maxRadius = 52) => {
  game.rings.push({ x, y, color, radius: 8, maxRadius, life: 0.38, maxLife: 0.38 });
};

const update = (dt) => {
  if (!game.running || game.paused) return;
  const now = performance.now();
  if (game.player.jumpBufferUntil > now) consumeJump(now);
  else game.player.jumpBufferUntil = 0;
  game.distance += game.speed * dt;
  game.speed = Math.min(game.endless ? 900 : 760, game.speed + dt * (game.endless ? 10 : 9 + game.currentLevel.id * 1.3));
  game.skyOffset += game.speed * dt * 0.12;
  game.groundOffset += game.speed * dt * 0.8;
  game.player.vy += 1650 * dt;
  game.player.y += game.player.vy * dt;
  if (game.player.y >= floorY() - game.player.height) {
    const justLanded = !game.player.grounded;
    game.player.y = floorY() - game.player.height;
    game.player.vy = 0;
    game.player.grounded = true;
    game.player.lastGroundedAt = now;
    if (justLanded) {
      game.player.jumpsLeft = 2;
      game.player.squashUntil = now + 150;
      burst(game.player.x + 48, floorY() - 5, "#9adbe8", 7, 0.3);
    }
  }

  if (game.player.grounded && now - game.lastDustAt > Math.max(90, 170 - game.speed * 0.08)) {
    game.lastDustAt = now;
    game.particles.push({
      x: game.player.x + 24 + Math.random() * 20,
      y: floorY() - 4,
      vx: -45 - Math.random() * 55,
      vy: -18 - Math.random() * 25,
      life: 0.28,
      maxLife: 0.28,
      size: 2 + Math.random() * 3,
      color: "#78e3ff",
    });
  }

  if (game.distance > game.nextCollectible) {
    spawnCollectible();
    game.nextCollectible += 220 + Math.random() * 190;
  }
  if (game.distance > game.nextHazard) {
    spawnHazard();
    game.nextHazard += Math.max(520, 960 + Math.random() * 260 - game.currentLevel.id * 42);
  }

  const pr = playerRect();
  game.objects.forEach((obj) => {
    if (!game.running) return;
    obj.x -= game.speed * dt * (obj.type === "hazard" && obj.airborne ? 1.03 : 1);
    if (obj.type === "collectible") {
      const rect = { x: obj.x - obj.size / 2 - 16, y: obj.y - obj.size / 2 - 16, w: obj.size + 32, h: obj.size + 32 };
      if (!obj.hit && collide(pr, rect)) {
        obj.hit = true;
        collectObject(obj);
      }
    } else {
      const rect = obj.airborne
        ? { x: obj.x - obj.width / 2 + 24, y: obj.y - obj.height / 2 + 12, w: obj.width - 48, h: obj.height - 26 }
        : { x: obj.x - obj.width / 2 + 18, y: obj.y - obj.height / 2 + 10, w: obj.width - 36, h: obj.height - 22 };
      const laneXOverlap = pr.x < rect.x + rect.w && pr.x + pr.w > rect.x;
      const slideLaneOverlap = obj.requiresSlide && laneXOverlap;
      const jumpLaneOverlap = obj.requiresJump && laneXOverlap && pr.y + pr.h > rect.y + rect.h - 6;
      if (!obj.hit && (collide(pr, rect) || slideLaneOverlap || jumpLaneOverlap)) {
        obj.hit = true;
        hitHazard(obj);
      }
    }
  });
  game.objects = game.objects.filter((obj) => !obj.hit && obj.x > -140);
  if (!game.running) return;
  game.particles.forEach((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 600 * dt;
    p.life -= dt;
  });
  game.particles = game.particles.filter((p) => p.life > 0);
  game.rings.forEach((r) => {
    r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 14);
    r.life -= dt;
  });
  game.rings = game.rings.filter((r) => r.life > 0);
  game.cameraShake = Math.max(0, game.cameraShake - dt * 48);

  const passiveScore = Math.floor(game.levelStartScore + game.distance * (game.endless ? 0.035 : 0.018));
  if (passiveScore > save.score) addScore(Math.min(3, passiveScore - save.score), false);
  if (!game.endless && levelProgress() >= 1) {
    completeLevel();
  }
};

const draw = () => {
  ctx.clearRect(0, 0, game.width, game.height);
  const shakeX = game.cameraShake ? (Math.random() - 0.5) * game.cameraShake : 0;
  const shakeY = game.cameraShake ? (Math.random() - 0.5) * game.cameraShake * 0.55 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky();
  drawGround();
  game.objects.forEach((obj) => obj.type === "collectible" ? drawCollectible(obj) : drawHazard(obj));
  drawPlayer();
  drawRunnerMarks();
  drawParticles();
  drawRings();
  ctx.restore();
  drawProgress();
};

const drawSky = () => {
  const gradient = ctx.createLinearGradient(0, 0, 0, game.height);
  gradient.addColorStop(0, "#0d1726");
  gradient.addColorStop(0.62, "#102335");
  gradient.addColorStop(1, "#153642");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, game.width, game.height);

  const horizon = floorY() - (isMobileViewport() ? 260 : 170);
  ctx.fillStyle = "rgba(98, 160, 154, 0.12)";
  ctx.fillRect(0, horizon + (isMobileViewport() ? 142 : 96), game.width, isMobileViewport() ? 118 : 74);

  for (let i = -1; i < Math.ceil(game.width / 260) + 2; i++) {
    const x = i * 270 - (game.skyOffset % 270);
    drawCampusBlock(x, horizon + (isMobileViewport() ? 112 : 42), 180, isMobileViewport() ? 160 : 110, i % 2 === 0 ? "#1c3444" : "#203a45");
  }
};

const drawGround = () => {
  ctx.fillStyle = "#152033";
  ctx.fillRect(0, floorY(), game.width, game.height - floorY());
  ctx.fillStyle = "#7cf8b9";
  ctx.fillRect(0, floorY(), game.width, 10);
  ctx.fillStyle = "rgba(255, 209, 102, 0.42)";
  ctx.fillRect(0, floorY() + 48, game.width, 3);
  ctx.fillStyle = "rgba(120, 227, 255, 0.25)";
  for (let i = -2; i < Math.ceil(game.width / 52) + 2; i++) {
    const x = i * 52 - (game.groundOffset % 52);
    ctx.fillRect(x, floorY() + 28, 26, 5);
  }
};

const drawPlayer = () => {
  const now = performance.now();
  const sliding = now < game.slideUntil;
  const airborne = !game.player.grounded;
  const form = botForms[game.player.botStage] ?? botForms[1];
  const x = game.player.x;
  const runPhase = now / Math.max(72, 150 - game.speed * 0.08);
  const runBob = game.player.grounded && !sliding ? Math.abs(Math.sin(runPhase)) * 3 : 0;
  const squash = now < game.player.squashUntil ? (game.player.squashUntil - now) / 180 : 0;
  const doubleJumpTilt = now < game.player.secondJumpUntil ? Math.sin((game.player.secondJumpUntil - now) / 360 * Math.PI) * -0.13 : 0;
  const y = game.player.y + (sliding ? 34 : runBob);

  ctx.save();
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = "#020711";
  ctx.beginPath();
  ctx.ellipse(x + 48, floorY() + 4, sliding ? 48 : airborne ? 25 : 38, airborne ? 5 : 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x + 48, y + 56);
  ctx.rotate(doubleJumpTilt);
  ctx.scale(sliding ? 1.15 : 1 + squash * 0.08, sliding ? 0.66 : 1 - squash * 0.1);
  ctx.translate(-48, -56);
  ctx.globalAlpha = now < game.invincibleUntil && Math.floor(now / 80) % 2 === 0 ? 0.45 : 1;

  ctx.shadowColor = `${form.glow}66`;
  ctx.shadowBlur = 20;
  ctx.fillStyle = `${form.glow}3d`;
  ctx.beginPath();
  ctx.ellipse(48, 72, 48, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  rounded(20, 15, 56, 46, 15, "#d7ecf8");
  rounded(22, 18, 52, 42, 13, form.shell);
  rounded(26, 23, 44, 14, 8, "rgba(255,255,255,0.2)");
  rounded(14, 58, 68, 50, 16, "#1d2f42");
  rounded(18, 62, 60, 42, 14, "#263c50");
  rounded(27, 69, 42, 29, 10, form.shell);
  rounded(34, 30, 28, 15, 6, "#101927");
  ctx.fillStyle = "#050914";
  ctx.beginPath();
  ctx.arc(42, 37, 4, 0, Math.PI * 2);
  ctx.arc(55, 37, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `${form.accent}88`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(35, 50);
  ctx.lineTo(61, 50);
  ctx.stroke();
  ctx.fillStyle = form.accent;
  ctx.beginPath();
  ctx.arc(48, 82, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.arc(44, 78, 4, 0, Math.PI * 2);
  ctx.fill();
  rounded(18, 104, 22, 15, 8, "#0b1322");
  rounded(56, 104, 22, 15, 8, "#0b1322");
  rounded(9, 68, 11, 27, 6, form.accent);
  rounded(76, 68, 11, 27, 6, form.accent);
  rounded(7, 75, 9, 22, 5, "#86f7ff");
  rounded(80, 75, 9, 22, 5, "#86f7ff");
  if (airborne) {
    const jet = 9 + Math.sin(now / 45) * 3;
    ctx.fillStyle = form.accent;
    ctx.beginPath();
    ctx.moveTo(24, 112);
    ctx.lineTo(31, 112 + jet);
    ctx.lineTo(37, 112);
    ctx.moveTo(59, 112);
    ctx.lineTo(66, 112 + jet);
    ctx.lineTo(73, 112);
    ctx.fill();
  }
  ctx.restore();
};

const drawRunnerMarks = () => {
  if (!game.running) return;
  const label = game.currentLevel.markPhase;
  const value = `ATAR ${formatAtar(runAtar())}`;
  const subValue = `${runMarkPercent()}%`;
  const x = game.player.x + 48;
  const y = game.player.y - 28;
  const mobile = isMobileViewport();
  ctx.save();
  ctx.font = mobile ? "900 10px Inter, sans-serif" : "900 12px Inter, sans-serif";
  const labelWidth = Math.max(ctx.measureText(label).width, ctx.measureText(value).width, ctx.measureText(subValue).width) + (mobile ? 22 : 28);
  const boxHeight = mobile ? 50 : 56;
  rounded(x - labelWidth / 2, y - (mobile ? 34 : 38), labelWidth, boxHeight, 8, "rgba(7, 17, 29, 0.88)");
  ctx.strokeStyle = "rgba(124, 248, 185, 0.38)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - labelWidth / 2 + 0.5, y - (mobile ? 33.5 : 37.5), labelWidth - 1, boxHeight - 1);
  ctx.fillStyle = "#a9b8cc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y - (mobile ? 22 : 25));
  ctx.fillStyle = palette.gold;
  ctx.font = mobile ? "900 13px Inter, sans-serif" : "900 15px Inter, sans-serif";
  ctx.fillText(value, x, y - (mobile ? 5 : 6));
  ctx.fillStyle = palette.mint;
  ctx.font = mobile ? "900 12px Inter, sans-serif" : "900 13px Inter, sans-serif";
  ctx.fillText(subValue, x, y + (mobile ? 10 : 10));
  ctx.restore();
};

const drawCollectible = (obj) => {
  const now = performance.now();
  const bob = Math.sin(now / 260 + obj.phase) * 8;
  const x = obj.x;
  const y = obj.y + bob;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(now / 420 + obj.phase) * 0.045);
  ctx.shadowColor = `${obj.color}88`;
  ctx.shadowBlur = 14;
  rounded(-obj.size / 2, -obj.size / 2, obj.size, obj.size, 16, `${obj.color}2e`);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = `${palette.mint}cc`;
  ctx.lineWidth = 2;
  ctx.strokeRect(-obj.size / 2 + 1, -obj.size / 2 + 1, obj.size - 2, obj.size - 2);
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = 1;
  ctx.strokeRect(-obj.size / 2 + 6, -obj.size / 2 + 6, obj.size - 12, obj.size - 12);
  ctx.fillStyle = "rgba(255,255,255,0.42)";
  ctx.beginPath();
  ctx.arc(-obj.size * 0.22, -obj.size * 0.22, 3 + Math.sin(now / 170 + obj.phase) * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = obj.color;
  if (obj.shape === "book") {
    rounded(-24, -20, 48, 38, 7, obj.color);
    rounded(-2, -20, 4, 38, 2, "rgba(7,17,29,0.25)");
    ctx.strokeStyle = "rgba(7,17,29,0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.lineTo(-5, -8);
    ctx.moveTo(7, -8);
    ctx.lineTo(18, -8);
    ctx.stroke();
  }
  if (obj.shape === "card") {
    rounded(-24, -18, 48, 36, 8, obj.color);
    rounded(-17, -10, 34, 6, 3, "rgba(7,17,29,0.28)");
    rounded(-17, 4, 22, 5, 3, "rgba(7,17,29,0.22)");
  }
  if (obj.shape === "circle") {
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
  }
  if (obj.shape === "bolt") {
    ctx.beginPath();
    ctx.moveTo(8, -28);
    ctx.lineTo(-14, 3);
    ctx.lineTo(3, 3);
    ctx.lineTo(-8, 28);
    ctx.lineTo(18, -6);
    ctx.lineTo(1, -6);
    ctx.closePath();
    ctx.fill();
  }
  if (obj.shape === "chat") {
    rounded(-24, -18, 48, 36, 10, obj.color);
    ctx.beginPath();
    ctx.moveTo(-6, 15);
    ctx.lineTo(-18, 27);
    ctx.lineTo(2, 17);
    ctx.fill();
    ctx.fillStyle = "rgba(7,17,29,0.26)";
    ctx.beginPath();
    ctx.arc(-10, 0, 3, 0, Math.PI * 2);
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.arc(10, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (obj.shape === "paper") {
    rounded(-18, -25, 36, 48, 4, obj.color);
    ctx.fillStyle = "rgba(7,17,29,0.22)";
    ctx.fillRect(-10, -13, 20, 3);
    ctx.fillRect(-10, -4, 20, 3);
    ctx.fillRect(-10, 5, 14, 3);
  }
  if (obj.shape === "star") drawStar(0, 0, 14, 27, 5, obj.color);
  ctx.fillStyle = "#07111d";
  ctx.font = "900 12px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (obj.label?.length <= 4) ctx.fillText(obj.label, 0, 1);
  ctx.restore();
  drawObjectLabel(obj.label, x, y + obj.size / 2 + 15, obj.color, true);
};

const drawHazard = (obj) => {
  ctx.save();
  ctx.translate(obj.x, obj.y);
  const warningPulse = 1 + Math.max(0, Math.sin(performance.now() / 115 + obj.x * 0.01)) * 0.018;
  ctx.scale(warningPulse, warningPulse);
  const w = obj.width;
  const h = obj.height;
  ctx.shadowColor = `${obj.color}77`;
  ctx.shadowBlur = 13;
  rounded(-w / 2, -h / 2, w, h, obj.airborne ? 20 : 12, "rgba(7, 17, 29, 0.72)");
  ctx.shadowBlur = 0;
  rounded(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, obj.airborne ? 16 : 9, obj.color);
  ctx.fillStyle = "rgba(7,17,29,0.22)";
  for (let sx = -w / 2 + 12; sx < w / 2 - 12; sx += 18) {
    ctx.beginPath();
    ctx.moveTo(sx, -h / 2 + 7);
    ctx.lineTo(sx + 10, -h / 2 + 7);
    ctx.lineTo(sx + 3, -h / 2 + 20);
    ctx.lineTo(sx - 7, -h / 2 + 20);
    ctx.closePath();
    ctx.fill();
  }
  rounded(-w / 2 + 14, -h / 2 + 13, w - 28, h - 30, 7, "rgba(255,255,255,0.18)");
  ctx.strokeStyle = "rgba(7, 17, 29, 0.8)";
  ctx.lineWidth = 3;
  ctx.strokeRect(-w / 2 + 8, -h / 2 + 8, w - 16, h - 16);
  drawHazardIcon(obj);
  ctx.restore();
  drawObjectLabel(obj.label, obj.x, obj.y + obj.height / 2 + 15, obj.color, false);
};

const drawHazardIcon = (obj) => {
  ctx.fillStyle = "#111827";
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (obj.kind === "burnout") {
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.bezierCurveTo(24, -4, 16, 22, 0, 26);
    ctx.bezierCurveTo(-18, 12, -10, -4, -18, -18);
    ctx.bezierCurveTo(-6, -12, -6, -24, 0, -24);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.bezierCurveTo(9, 2, 6, 13, -1, 17);
    ctx.bezierCurveTo(-9, 8, -2, 3, 0, -7);
    ctx.fill();
    return;
  }

  if (obj.kind === "exam" || obj.kind === "quizBlock") {
    rounded(-22, -25, 44, 50, 5, "#111827");
    rounded(-15, -17, 30, 7, 3, "rgba(255,255,255,0.58)");
    rounded(-15, -3, 24, 5, 3, "rgba(255,255,255,0.42)");
    rounded(-15, 10, 18, 5, 3, "rgba(255,255,255,0.35)");
    ctx.fillStyle = obj.kind === "exam" ? "#ffd166" : "#78e3ff";
    ctx.font = "900 14px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(obj.kind === "exam" ? "EX" : "Q", 0, 1);
    return;
  }

  if (obj.kind === "zzz") {
    ctx.font = "900 20px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Z", -16, 8);
    ctx.font = "900 26px Inter, sans-serif";
    ctx.fillText("Z", 2, -4);
    ctx.font = "900 17px Inter, sans-serif";
    ctx.fillText("Z", 21, -18);
    return;
  }

  if (obj.kind === "phone") {
    rounded(-17, -25, 34, 50, 7, "#111827");
    rounded(-11, -16, 22, 29, 4, "rgba(255,255,255,0.26)");
    ctx.fillStyle = "#78e3ff";
    ctx.beginPath();
    ctx.arc(0, 19, 3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (obj.kind === "essayWall") {
    rounded(-26, -19, 52, 38, 6, "#111827");
    ctx.strokeStyle = "rgba(255,255,255,0.48)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-15, -7);
    ctx.lineTo(15, -7);
    ctx.moveTo(-15, 4);
    ctx.lineTo(10, 4);
    ctx.moveTo(-15, 15);
    ctx.lineTo(4, 15);
    ctx.stroke();
    return;
  }

  if (obj.kind === "late") {
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -13);
    ctx.moveTo(0, 0);
    ctx.lineTo(11, 7);
    ctx.stroke();
    return;
  }

  if (obj.kind === "cram") {
    for (let i = 0; i < 3; i++) {
      rounded(-24 + i * 10, -18 + i * 7, 34, 26, 5, i === 2 ? "#111827" : "rgba(17,24,39,0.82)");
    }
    ctx.fillStyle = "#ffd166";
    ctx.font = "900 11px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!!!", 4, 3);
    return;
  }

  if (obj.kind === "doubt") {
    ctx.font = "900 36px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 2);
    return;
  }

  ctx.font = obj.icon.length > 3 ? "900 11px Inter, sans-serif" : "900 16px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(obj.icon, 0, 0);
};

const drawParticles = () => {
  game.particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, p.life / (p.maxLife || 0.55));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size || 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
};

const drawRings = () => {
  game.rings.forEach((r) => {
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
};

const drawProgress = () => {
  if (!game.running || game.endless) return;
  const width = Math.min(420, game.width - 32);
  const x = game.width / 2 - width / 2;
  const y = game.height - 28;
  const progress = levelProgress();
  rounded(x, y, width, 8, 4, "rgba(255,255,255,0.16)");
  rounded(x, y, width * progress, 8, 4, palette.gold);
};

const rounded = (x, y, w, h, r, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
};

const drawCampusBlock = (x, y, w, h, color) => {
  rounded(x, y, w, h, 6, color);
  rounded(x + w * 0.36, y - 42, w * 0.28, 44, 5, "#2d4a57");
  ctx.fillStyle = "rgba(255, 241, 168, 0.45)";
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillRect(x + 24 + col * 34, y + 22 + row * 26, 10, 9);
    }
  }
  ctx.fillStyle = "rgba(124, 248, 185, 0.2)";
  ctx.fillRect(x - 18, y + h - 10, w + 36, 10);
};

const drawObjectLabel = (text, x, y, color, positive) => {
  const label = String(text ?? "");
  ctx.save();
  ctx.font = "900 12px Inter, sans-serif";
  const width = Math.min(98, Math.max(48, ctx.measureText(label).width + 18));
  rounded(x - width / 2, y - 11, width, 22, 7, positive ? "rgba(7, 17, 29, 0.76)" : "rgba(20, 14, 18, 0.82)");
  ctx.fillStyle = positive ? color : "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y);
  ctx.restore();
};

const drawStar = (x, y, inner, outer, points, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 ? inner : outer;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
};

const loop = (time) => {
  const dt = Math.min(0.025, (time - game.lastTime) / 1000);
  game.lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
};

window.addEventListener("resize", resize);
window.visualViewport?.addEventListener("resize", resize);
document.querySelector("#play")?.addEventListener("pointerdown", handleMobileTapZone, { passive: false });
window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  const action = KEY_ACTIONS.get(event.code);
  if (!action) return;
  event.preventDefault();
  performAction(action);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.running && !game.paused) setPaused(true);
});

els.playButton.addEventListener("click", () => startLevel(save.highestUnlockedLevel, false));
els.endlessButton.addEventListener("click", () => startLevel(5, true));
els.retryButton.addEventListener("click", () => {
  if (game.overlayMode === "complete") {
    startLevel(save.highestUnlockedLevel, false);
    return;
  }
  if (game.overlayMode === "victory") {
    startLevel(5, true);
    return;
  }
  startLevel(game.currentLevel.id, game.endless);
});
els.menuButton.addEventListener("click", () => {
  game.running = false;
  game.paused = false;
  els.pauseBadge.classList.add("hidden");
  game.gameOverReason = "";
  els.deathPanel.classList.add("hidden");
  els.startPanel.classList.remove("hidden");
  leavePlayMode();
  renderAll();
});
els.pauseButton.addEventListener("click", () => {
  performAction("pause");
});
els.restartButton.addEventListener("click", () => startLevel(game.currentLevel.id, game.endless));
els.touchJump.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  performAction("jump");
}, { passive: false });
els.touchSlide.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  performAction("slide");
}, { passive: false });

resize();
renderAll();
requestAnimationFrame(loop);
