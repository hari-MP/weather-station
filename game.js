/**
 * Weather Station (Simulation G0281 Core)
 * Single-screen 2D HTML5 Canvas simulation with sprite collision,
 * sensor deployment, telemetry interpretation, and 5-level progression.
 */

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// HUD Elements
const hudLevel = document.getElementById("hudLevel");
const hudSensors = document.getElementById("hudSensors");
const hudScore = document.getElementById("hudScore");
const hudBest = document.getElementById("hudBest");
const hudTimer = document.getElementById("hudTimer");
const timerProgress = document.getElementById("timerProgress");
const objectiveText = document.getElementById("objectiveText");

const BEST_SCORE_KEY = "weatherStationBestScore";

function loadBestScore() {
  try {
    const savedScore = Number(localStorage.getItem(BEST_SCORE_KEY));
    return Number.isFinite(savedScore) && savedScore >= 0 ? Math.floor(savedScore) : 0;
  } catch (error) {
    console.warn("Unable to load the saved best score.", error);
    return 0;
  }
}

// Overlay Elements
const overlayScreen = document.getElementById("overlayScreen");
const overlayTag = document.getElementById("overlayTag");
const overlayTitle = document.getElementById("overlayTitle");
const overlayBody = document.getElementById("overlayBody");
const overlayStats = document.getElementById("overlayStats");
const finalScore = document.getElementById("finalScore");
const finalStatus = document.getElementById("finalStatus");
const btnOverlayPrimary = document.getElementById("btnOverlayPrimary");
const btnOverlaySecondary = document.getElementById("btnOverlaySecondary");

// Top Action Buttons
const btnPause = document.getElementById("btnPause");
const btnRestartLevel = document.getElementById("btnRestartLevel");
const btnRestartGame = document.getElementById("btnRestartGame");
const btnFullscreen = document.getElementById("btnFullscreen");

btnFullscreen.disabled = !document.fullscreenEnabled;
btnFullscreen.addEventListener("click", () => {
  const fullscreenAction = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  fullscreenAction.catch((error) => {
    console.error("Unable to change fullscreen mode.", error);
  });
});

document.addEventListener("fullscreenchange", () => {
  const isFullscreen = Boolean(document.fullscreenElement);
  btnFullscreen.textContent = isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen";
  btnFullscreen.setAttribute("aria-pressed", String(isFullscreen));
});

// Telemetry & Prediction Elements
const telemetryStatus = document.getElementById("telemetryStatus");
const telemetryHint = document.getElementById("telemetryHint");
const forecastLock = document.getElementById("forecastLock");
const forecastBtns = document.querySelectorAll(".forecast-btn");
const feedbackBanner = document.getElementById("feedbackBanner");

const sensorUI = {
  temp: {
    card: document.getElementById("cardTemp"),
    val: document.getElementById("valTemp"),
    sub: document.getElementById("subTemp")
  },
  press: {
    card: document.getElementById("cardPress"),
    val: document.getElementById("valPress"),
    sub: document.getElementById("subPress")
  },
  humid: {
    card: document.getElementById("cardHumid"),
    val: document.getElementById("valHumid"),
    sub: document.getElementById("subHumid")
  }
};

// Weather Scenarios Pool
const WEATHER_SCENARIOS = [
  {
    type: "Clear Sunny",
    temp: 31,
    tempNote: "High solar thermal index",
    press: 1022,
    pressNote: "Stable high-pressure ridge",
    humid: 34,
    humidNote: "Dry continental air mass"
  },
  {
    type: "Heavy Rain",
    temp: 18,
    tempNote: "Cool frontal air mass",
    press: 999,
    pressNote: "Low-pressure trough active",
    humid: 88,
    humidNote: "Saturated moisture column"
  },
  {
    type: "Thunderstorm",
    temp: 29,
    tempNote: "Warm surface updrafts",
    press: 991,
    pressNote: "Rapid barometric drop",
    humid: 92,
    humidNote: "Extreme convective humidity"
  },
  {
    type: "Blizzard / Frost",
    temp: -6,
    tempNote: "Sub-zero arctic intrusion",
    press: 1001,
    pressNote: "Cyclonic winter depression",
    humid: 81,
    humidNote: "Ice crystal saturation"
  }
];

// Game State
const state = {
  mode: "MENU", // MENU | PLAYING | LEVEL_CLEAR | WIN | LOSE
  level: 1,
  score: 0,
  levelStartScore: 0,
  bestScore: loadBestScore(),
  timeLimit: null,
  timeLeft: 0,
  timerWarningAnnounced: false,
  lastTimestamp: 0,
  scenario: null,
  player: {
    x: 90,
    y: 260,
    radius: 18,
    speed: 235,
    vx: 0,
    vy: 0,
    invulnTimer: 0
  },
  keys: {},
  pads: [],
  blockers: [],
  staticObstacles: [],
  particles: []
};

// Input Listeners
window.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "p" && !e.repeat) {
    togglePause();
    return;
  }
  if (e.key.toLowerCase() === "r" && !e.repeat && ["PLAYING", "PAUSED"].includes(state.mode)) {
    restartCurrentLevel();
    return;
  }

  state.keys[e.key.toLowerCase()] = true;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
    e.preventDefault();
  }
});

window.addEventListener("keyup", (e) => {
  state.keys[e.key.toLowerCase()] = false;
});

document.querySelectorAll(".touch-controls button").forEach((button) => {
  const key = button.dataset.key;
  button.addEventListener("pointerdown", (e) => {
    if (state.mode !== "PLAYING") return;
    e.preventDefault();
    state.keys[key] = true;
    button.setPointerCapture(e.pointerId);
  });

  ["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
    button.addEventListener(eventName, () => {
      state.keys[key] = false;
    });
  });
});

function clearPressedKeys() {
  state.keys = {};
}

function updatePauseButton() {
  const isPaused = state.mode === "PAUSED";
  btnPause.textContent = isPaused ? "Resume" : "Pause";
  btnPause.disabled = state.mode !== "PLAYING" && !isPaused;
}

function togglePause() {
  if (state.mode === "PLAYING") {
    state.mode = "PAUSED";
    clearPressedKeys();
  } else if (state.mode === "PAUSED") {
    state.mode = "PLAYING";
    state.lastTimestamp = 0;
  }
  updatePauseButton();
}

window.addEventListener("blur", () => {
  clearPressedKeys();
  if (state.mode === "PLAYING") togglePause();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearPressedKeys();
    if (state.mode === "PLAYING") togglePause();
  }
});

// Button Listeners
btnPause.addEventListener("click", togglePause);

function restartCurrentLevel() {
  state.score = state.levelStartScore;
  initLevel(state.level);
}

btnRestartLevel.addEventListener("click", restartCurrentLevel);

btnRestartGame.addEventListener("click", () => {
  state.score = 0;
  initLevel(1);
});

forecastBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (state.mode !== "PLAYING") return;
    const allDeployed = state.pads.every((p) => p.deployed);
    if (!allDeployed) return;

    const chosen = btn.dataset.weather;
    handleForecastSubmission(chosen);
  });
});

// Helper: Pick Random Scenario (avoiding immediate repeat across levels)
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickScenario(previousType = null) {
  const candidates = WEATHER_SCENARIOS.filter((s) => s.type !== previousType);
  const scenario = candidates[Math.floor(Math.random() * candidates.length)];
  const readingRanges = {
    "Clear Sunny": { temp: [27, 35], press: [1016, 1030], humid: [20, 44] },
    "Heavy Rain": { temp: [14, 22], press: [990, 1001], humid: [81, 100] },
    Thunderstorm: { temp: [26, 35], press: [970, 995], humid: [86, 100] },
    "Blizzard / Frost": { temp: [-15, -1], press: [980, 1004], humid: [71, 100] }
  };
  const ranges = readingRanges[scenario.type];

  return {
    ...scenario,
    temp: randomInt(...ranges.temp),
    press: randomInt(...ranges.press),
    humid: randomInt(...ranges.humid)
  };
}

// Initialize one of five progressively harder levels
function initLevel(levelNum) {
  const prevScenarioType = state.scenario ? state.scenario.type : null;
  state.level = levelNum;
  state.levelStartScore = state.score;
  state.scenario = pickScenario(prevScenarioType);
  state.mode = "PLAYING";
  state.particles = [];
  state.timerWarningAnnounced = false;

  // Reset Player Drone
  state.player.x = 85;
  state.player.y = 260;
  state.player.invulnTimer = 0;

  // Reset Telemetry UI
  resetTelemetryUI();

  if (levelNum === 1) {
    // LEVEL 1: Single-screen training layout without time pressure
    state.timeLimit = null;
    state.timeLeft = 0;

    state.pads = [
      { id: "temp", code: "T-01", label: "Thermometer", x: 310, y: 120, radius: 28, deployed: false, color: "#f87171" },
      { id: "press", code: "B-02", label: "Barometer", x: 560, y: 260, radius: 28, deployed: false, color: "#38bdf8" },
      { id: "humid", code: "H-03", label: "Hygrometer", x: 310, y: 400, radius: 28, deployed: false, color: "#2dd4bf" }
    ];

    // Gentle non-moving guide barriers for spatial orientation
    state.staticObstacles = [
      { x: 205, y: 185, w: 24, h: 150 }
    ];

    state.blockers = [];
    objectiveText.textContent = "TRAINING MODE: Fly over all 3 sensor pads (T-01, B-02, H-03) to collect atmospheric telemetry.";
  } else if (levelNum === 2) {
    // LEVEL 2: Escalated layout with moving blockers and tighter timing (45 seconds)
    state.timeLimit = 45;
    state.timeLeft = 45;

    state.pads = [
      { id: "temp", code: "T-01", label: "Thermometer", x: 640, y: 95, radius: 26, deployed: false, color: "#f87171" },
      { id: "press", code: "B-02", label: "Barometer", x: 420, y: 260, radius: 26, deployed: false, color: "#38bdf8" },
      { id: "humid", code: "H-03", label: "Hygrometer", x: 640, y: 425, radius: 26, deployed: false, color: "#2dd4bf" }
    ];

    state.staticObstacles = [
      { x: 230, y: 90, w: 22, h: 120 },
      { x: 230, y: 310, w: 22, h: 120 }
    ];

    // Moving hazard blockers (wind shear drones / storm debris)
    state.blockers = [
      { x: 330, y: 70, w: 34, h: 34, vx: 0, vy: 195, minY: 45, maxY: 440 },
      { x: 515, y: 420, w: 34, h: 34, vx: 0, vy: -225, minY: 45, maxY: 440 },
      { x: 380, y: 165, w: 36, h: 28, vx: 210, vy: 0, minX: 290, maxX: 675 }
    ];

    objectiveText.textContent = "ALERT: Avoid moving storm blockers (-5s & knockback) and deploy all 3 sensors before time expires!";
  } else if (levelNum === 3) {
    state.timeLimit = 40;
    state.timeLeft = 40;

    state.pads = [
      { id: "temp", code: "T-01", label: "Thermometer", x: 650, y: 105, radius: 25, deployed: false, color: "#f87171" },
      { id: "press", code: "B-02", label: "Barometer", x: 360, y: 410, radius: 25, deployed: false, color: "#38bdf8" },
      { id: "humid", code: "H-03", label: "Hygrometer", x: 650, y: 420, radius: 25, deployed: false, color: "#2dd4bf" }
    ];

    state.staticObstacles = [
      { x: 230, y: 55, w: 22, h: 145 },
      { x: 230, y: 320, w: 22, h: 145 },
      { x: 480, y: 205, w: 130, h: 22 }
    ];

    state.blockers = [
      { x: 310, y: 70, w: 34, h: 34, vx: 0, vy: 230, minY: 45, maxY: 440 },
      { x: 430, y: 420, w: 34, h: 34, vx: 0, vy: -260, minY: 45, maxY: 440 },
      { x: 360, y: 175, w: 36, h: 28, vx: 250, vy: 0, minX: 290, maxX: 675 },
      { x: 570, y: 300, w: 34, h: 34, vx: -220, vy: 0, minX: 500, maxX: 700 }
    ];

    objectiveText.textContent = "SEVERE WEATHER: Faster blockers, a denser field, and a 40-second deployment window.";
  } else if (levelNum === 4) {
    state.timeLimit = 32;
    state.timeLeft = 32;

    state.pads = [
      { id: "temp", code: "T-01", label: "Thermometer", x: 675, y: 90, radius: 24, deployed: false, color: "#f87171" },
      { id: "press", code: "B-02", label: "Barometer", x: 670, y: 260, radius: 24, deployed: false, color: "#38bdf8" },
      { id: "humid", code: "H-03", label: "Hygrometer", x: 675, y: 440, radius: 24, deployed: false, color: "#2dd4bf" }
    ];

    state.staticObstacles = [
      { x: 200, y: 130, w: 22, h: 260 },
      { x: 330, y: 55, w: 22, h: 145 },
      { x: 330, y: 320, w: 22, h: 145 },
      { x: 440, y: 205, w: 150, h: 22 }
    ];

    state.blockers = [
      { x: 250, y: 60, w: 32, h: 32, vx: 0, vy: 285, minY: 45, maxY: 440 },
      { x: 390, y: 420, w: 32, h: 32, vx: 0, vy: -300, minY: 45, maxY: 440 },
      { x: 470, y: 125, w: 34, h: 28, vx: 290, vy: 0, minX: 360, maxX: 700 },
      { x: 470, y: 330, w: 34, h: 28, vx: -275, vy: 0, minX: 360, maxX: 700 },
      { x: 560, y: 205, w: 32, h: 32, vx: 0, vy: 260, minY: 155, maxY: 390 }
    ];

    objectiveText.textContent = "STORM FRONT: High-speed hazards guard the eastern route. Complete the mission in 32 seconds.";
  } else {
    state.timeLimit = 25;
    state.timeLeft = 25;

    state.pads = [
      { id: "temp", code: "T-01", label: "Thermometer", x: 700, y: 80, radius: 23, deployed: false, color: "#f87171" },
      { id: "press", code: "B-02", label: "Barometer", x: 700, y: 260, radius: 23, deployed: false, color: "#38bdf8" },
      { id: "humid", code: "H-03", label: "Hygrometer", x: 700, y: 440, radius: 23, deployed: false, color: "#2dd4bf" }
    ];

    state.staticObstacles = [
      { x: 180, y: 55, w: 22, h: 150 },
      { x: 180, y: 315, w: 22, h: 150 },
      { x: 300, y: 160, w: 22, h: 200 },
      { x: 420, y: 55, w: 22, h: 145 },
      { x: 420, y: 320, w: 22, h: 145 },
      { x: 540, y: 160, w: 150, h: 22 },
      { x: 540, y: 340, w: 150, h: 22 }
    ];

    state.blockers = [
      { x: 230, y: 55, w: 30, h: 30, vx: 0, vy: 330, minY: 45, maxY: 440 },
      { x: 350, y: 420, w: 30, h: 30, vx: 0, vy: -320, minY: 45, maxY: 440 },
      { x: 470, y: 115, w: 32, h: 26, vx: 340, vy: 0, minX: 360, maxX: 700 },
      { x: 470, y: 390, w: 32, h: 26, vx: -330, vy: 0, minX: 360, maxX: 700 },
      { x: 610, y: 215, w: 30, h: 30, vx: 0, vy: 300, minY: 185, maxY: 405 },
      { x: 530, y: 250, w: 32, h: 32, vx: 310, vy: 0, minX: 450, maxX: 700 }
    ];

    objectiveText.textContent = "CORE STORM: Final mission - navigate six rapid hazards and deploy every sensor in 25 seconds.";
  }

  overlayScreen.classList.add("hidden");
  updateHUD();
}

function resetTelemetryUI() {
  telemetryStatus.textContent = "OFFLINE";
  telemetryStatus.className = "status-pill";
  telemetryHint.textContent = "Deploy sensors on the map pads to unlock live readings.";

  Object.keys(sensorUI).forEach((key) => {
    sensorUI[key].card.classList.remove("active");
    sensorUI[key].sub.textContent = "Awaiting deployment";
  });
  sensorUI.temp.val.textContent = "-- °C";
  sensorUI.press.val.textContent = "-- hPa";
  sensorUI.humid.val.textContent = "-- %";

  forecastLock.textContent = "LOCKED";
  forecastLock.className = "status-pill";
  forecastBtns.forEach((btn) => (btn.disabled = true));
  feedbackBanner.textContent = "";
  feedbackBanner.className = "feedback-banner";
}

function activateSensorTelemetry(padId) {
  const s = state.scenario;
  const ui = sensorUI[padId];
  ui.card.classList.add("active");

  if (padId === "temp") {
    ui.val.textContent = `${s.temp} °C`;
    ui.sub.textContent = s.tempNote;
  } else if (padId === "press") {
    ui.val.textContent = `${s.press} hPa`;
    ui.sub.textContent = s.pressNote;
  } else if (padId === "humid") {
    ui.val.textContent = `${s.humid} %`;
    ui.sub.textContent = s.humidNote;
  }

  const deployedCount = state.pads.filter((p) => p.deployed).length;
  telemetryStatus.textContent = `${deployedCount}/3 ACTIVE`;
  telemetryStatus.className = "status-pill online";

  if (deployedCount === state.pads.length) {
    telemetryHint.textContent = "All sensors online! Compare readings with the Forecast Matrix below.";
    forecastLock.textContent = "READY";
    forecastLock.className = "status-pill ready";
    forecastBtns.forEach((btn) => (btn.disabled = false));
    objectiveText.textContent = "TELEMETRY COMPLETE: Select the matching weather forecast on the right console!";
  }
}

function handleForecastSubmission(chosenWeather) {
  if (chosenWeather === state.scenario.type) {
    // Correct Prediction
    const timeBonus = state.timeLimit === null ? 150 : Math.ceil(state.timeLeft) * 15;
    state.score += 300 + timeBonus;
    updateHUD();

    if (state.level < 5) {
      const nextLevel = state.level + 1;
      state.mode = "LEVEL_CLEAR";
      showOverlay(
        `LEVEL ${state.level} COMPLETE`,
        "Forecast Verified!",
        `Accurate prediction (${state.scenario.type}). You earned +${300 + timeBonus} pts. Ready for Level ${nextLevel}?`,
        `Launch Level ${nextLevel}`,
        () => initLevel(nextLevel),
        false
      );
    } else {
      state.mode = "WIN";
      showOverlay(
        "MISSION ACCOMPLISHED",
        "Weather Station Mastered!",
        `Outstanding meteorological work! You deployed all sensors under storm conditions and accurately predicted ${state.scenario.type}.`,
        "Play Again",
        () => {
          state.score = 0;
          initLevel(1);
        },
        true
      );
    }
  } else {
    // Incorrect Prediction
    state.score = Math.max(0, state.score - 75);
    if (state.timeLimit !== null) {
      const penalty = state.level >= 5 ? 7 : state.level >= 4 ? 6 : 5;
      state.timeLeft = Math.max(1, state.timeLeft - penalty);
    }
    updateHUD();
    feedbackBanner.textContent = `Incorrect (${chosenWeather}). Check the Forecast Matrix! (-75 pts)`;
    feedbackBanner.className = "feedback-banner error";
  }
}

function showOverlay(tag, title, body, primaryLabel, primaryAction, showStats) {
  updatePauseButton();
  overlayTag.textContent = tag;
  overlayTitle.textContent = title;
  overlayBody.textContent = body;
  btnOverlayPrimary.textContent = primaryLabel;

  if (showStats) {
    overlayStats.classList.remove("hidden");
    finalScore.textContent = state.score;
    finalStatus.textContent = state.mode === "WIN" ? "100% VERIFIED" : "TIME EXPIRED";
  } else {
    overlayStats.classList.add("hidden");
  }

  btnOverlaySecondary.classList.add("hidden");
  btnOverlayPrimary.onclick = primaryAction;
  overlayScreen.classList.remove("hidden");
}

function updateHUD() {
  updatePauseButton();
  hudLevel.textContent = `${state.level} / 5`;
  const deployed = state.pads.filter((p) => p.deployed).length;
  hudSensors.textContent = `${deployed} / ${state.pads.length}`;
  hudScore.textContent = state.score;
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(state.bestScore));
    } catch (error) {
      console.warn("Unable to save the best score.", error);
    }
  }
  hudBest.textContent = state.bestScore;

  if (state.timeLimit === null) {
    hudTimer.textContent = "TRAINING";
    hudTimer.className = "hud-value";
    timerProgress.style.width = "100%";
    timerProgress.className = "timer-progress";
  } else {
    hudTimer.textContent = `${state.timeLeft.toFixed(1)}s`;
    timerProgress.style.width = `${Math.max(0, state.timeLeft / state.timeLimit) * 100}%`;
    timerProgress.className = "timer-progress";
    if (state.timeLeft <= 10) {
      hudTimer.className = "hud-value danger";
      timerProgress.classList.add("danger");
    } else if (state.timeLeft <= 20) {
      hudTimer.className = "hud-value warning";
      timerProgress.classList.add("warning");
    } else {
      hudTimer.className = "hud-value";
    }
  }
}

// Collision Helpers
function circleRectCollision(cx, cy, cr, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < cr * cr;
}

function spawnBurst(x, y, color) {
  for (let i = 0; i < 18; i++) {
    const angle = (Math.PI * 2 * i) / 18;
    const speed = 60 + Math.random() * 110;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.55,
      color
    });
  }
}

// Physics & Game Loop Update
function update(dt) {
  if (state.mode !== "PLAYING") return;

  // Countdown timer for timed levels
  if (state.timeLimit !== null) {
    state.timeLeft -= dt;
    if (state.timeLeft <= 10 && !state.timerWarningAnnounced) {
      state.timerWarningAnnounced = true;
      objectiveText.textContent = "WARNING: Less than 10 seconds remain. Deploy the sensors and submit your forecast!";
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.mode = "LOSE";
      updateHUD();
      showOverlay(
        "SIMULATION FAILED",
        "Storm Window Expired",
        "Time ran out before the weather forecast could be verified. Watch out for moving blockers and deploy sensors quickly!",
        `Retry Level ${state.level}`,
        () => {
          state.score = state.levelStartScore;
          initLevel(state.level);
        },
        true
      );
      return;
    }
  }

  // Player Movement Input
  let moveX = 0;
  let moveY = 0;
  if (state.keys["w"] || state.keys["arrowup"]) moveY -= 1;
  if (state.keys["s"] || state.keys["arrowdown"]) moveY += 1;
  if (state.keys["a"] || state.keys["arrowleft"]) moveX -= 1;
  if (state.keys["d"] || state.keys["arrowright"]) moveX += 1;

  if (moveX !== 0 && moveY !== 0) {
    const inv = 1 / Math.SQRT2;
    moveX *= inv;
    moveY *= inv;
  }

  const p = state.player;
  if (p.invulnTimer > 0) p.invulnTimer -= dt;

  const nextX = Math.max(p.radius + 12, Math.min(canvas.width - p.radius - 12, p.x + moveX * p.speed * dt));
  const nextY = Math.max(p.radius + 12, Math.min(canvas.height - p.radius - 12, p.y + moveY * p.speed * dt));

  // Static Obstacle Collision (axis-separated sliding)
  let blockedX = false;
  let blockedY = false;
  for (const obs of state.staticObstacles) {
    if (circleRectCollision(nextX, p.y, p.radius, obs.x, obs.y, obs.w, obs.h)) blockedX = true;
    if (circleRectCollision(p.x, nextY, p.radius, obs.x, obs.y, obs.w, obs.h)) blockedY = true;
  }
  if (!blockedX) p.x = nextX;
  if (!blockedY) p.y = nextY;

  // Update Moving Blockers
  for (const b of state.blockers) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.vx !== 0 && (b.x <= b.minX || b.x + b.w >= b.maxX)) {
      b.vx *= -1;
      b.x = Math.max(b.minX, Math.min(b.maxX - b.w, b.x));
    }
    if (b.vy !== 0 && (b.y <= b.minY || b.y + b.h >= b.maxY)) {
      b.vy *= -1;
      b.y = Math.max(b.minY, Math.min(b.maxY - b.h, b.y));
    }

    // Check Sprite Collision with Moving Blocker
    if (p.invulnTimer <= 0 && circleRectCollision(p.x, p.y, p.radius, b.x, b.y, b.w, b.h)) {
      p.invulnTimer = 1.1;
      state.timeLeft = Math.max(1, state.timeLeft - 5);
      state.score = Math.max(0, state.score - 50);
      spawnBurst(p.x, p.y, "#f87171");
      // Knockback toward spawn side
      p.x = Math.max(p.radius + 20, p.x - 55);
      feedbackBanner.textContent = "Blocker Impact! -5.0s & -50 pts";
      feedbackBanner.className = "feedback-banner error";
    }
  }

  // Check Sensor Pad Deployment Collision
  for (const pad of state.pads) {
    if (!pad.deployed) {
      const dx = p.x - pad.x;
      const dy = p.y - pad.y;
      if (dx * dx + dy * dy <= (p.radius + pad.radius - 4) ** 2) {
        pad.deployed = true;
        state.score += 100;
        spawnBurst(pad.x, pad.y, pad.color);
        activateSensorTelemetry(pad.id);
      }
    }
  }

  // Update Particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  updateHUD();
}

// Render 2D Scene
function draw(timestamp) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 1. Topographic Meteorological Grid Background
  ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
  ctx.lineWidth = 1;
  const gridSize = 40;
  for (let x = 0; x <= canvas.width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Radar Rings centered on Station Base
  ctx.strokeStyle = "rgba(45, 212, 191, 0.1)";
  [130, 260, 390].forEach((r) => {
    ctx.beginPath();
    ctx.arc(85, 260, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 2. Command Base Zone (Left)
  ctx.fillStyle = "rgba(14, 165, 233, 0.12)";
  ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(28, 200, 114, 120, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#7dd3fc";
  ctx.font = "bold 10px Consolas, monospace";
  ctx.textAlign = "center";
  ctx.fillText("BASE HQ", 85, 218);

  // 3. Static Obstacles
  for (const obs of state.staticObstacles) {
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
    ctx.fill();
    ctx.stroke();

    // Hazard Stripes
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.beginPath();
    for (let sy = obs.y + 10; sy < obs.y + obs.h - 6; sy += 16) {
      ctx.moveTo(obs.x + 4, sy);
      ctx.lineTo(obs.x + obs.w - 4, sy + 8);
    }
    ctx.stroke();
  }

  // 4. Sensor Deployment Pads
  const pulse = prefersReducedMotion.matches ? 0 : Math.sin(timestamp * 0.005) * 4;
  for (const pad of state.pads) {
    // Outer Target Ring
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, pad.radius + (pad.deployed ? 2 : pulse), 0, Math.PI * 2);
    ctx.fillStyle = pad.deployed ? "rgba(74, 222, 128, 0.16)" : "rgba(15, 23, 42, 0.85)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = pad.deployed ? "#4ade80" : pad.color;
    ctx.stroke();

    // Deployed Sensor Tower Sprite vs Target Crosshair
    if (pad.deployed) {
      ctx.fillStyle = "#4ade80";
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, 10, 0, Math.PI * 2);
      ctx.fill();

      // Antenna mast
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad.x, pad.y - 10);
      ctx.lineTo(pad.x, pad.y - 22);
      ctx.stroke();
    } else {
      ctx.strokeStyle = pad.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad.x - 10, pad.y);
      ctx.lineTo(pad.x + 10, pad.y);
      ctx.moveTo(pad.x, pad.y - 10);
      ctx.lineTo(pad.x, pad.y + 10);
      ctx.stroke();
    }

    // Pad Label
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`${pad.code} ${pad.deployed ? "[OK]" : ""}`, pad.x, pad.y + pad.radius + 16);
  }

  // 5. Moving Storm Blockers
  for (const b of state.blockers) {
    ctx.fillStyle = "rgba(239, 68, 68, 0.24)";
    ctx.strokeStyle = "#f87171";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.stroke();

    // Inner Warning Core
    ctx.fillStyle = "#fca5a5";
    ctx.beginPath();
    ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Player Field Drone Sprite
  const p = state.player;
  const blinkSkip = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0;
  if (!blinkSkip) {
    // Drone Rotors
    const rotorOffset = 13;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
    ctx.lineWidth = 2;
    [
      [-rotorOffset, -rotorOffset],
      [rotorOffset, -rotorOffset],
      [-rotorOffset, rotorOffset],
      [rotorOffset, rotorOffset]
    ].forEach(([ox, oy]) => {
      ctx.beginPath();
      ctx.arc(p.x + ox, p.y + oy, 6, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Drone Chassis
    ctx.fillStyle = "#0ea5e9";
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sensor Core
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Particle Effects
  if (!prefersReducedMotion.matches) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / 0.55);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// Main Animation Loop
function gameLoop(timestamp) {
  if (!state.lastTimestamp) state.lastTimestamp = timestamp;
  const dt = Math.min(0.05, (timestamp - state.lastTimestamp) / 1000);
  state.lastTimestamp = timestamp;

  update(dt);
  draw(timestamp);
  requestAnimationFrame(gameLoop);
}

// Initial Start Screen Handler
btnOverlayPrimary.onclick = () => {
  state.score = 0;
  initLevel(1);
};

// Boot loop
requestAnimationFrame(gameLoop);
