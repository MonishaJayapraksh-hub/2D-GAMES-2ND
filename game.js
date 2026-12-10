const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const LEVELS = [
  {
    id: 1,
    name: "Harbor Cove",
    cols: 12,
    rows: 7,
    startCell: { col: 6, row: 5 },
    targetArea: 4,
    moveLimit: 18,
    durationSeconds: 60,
    fogDelaySeconds: 10,
    fogRampSeconds: 38,
    fogMaxDensity: 0.78,
    refractionStrength: 0.30,
    obstacles: [
      [4, 1],
      [2, 5],
      [4, 4],
      [7, 4],
      [8, 5],
      [10, 3]
    ],
    targetMarkers: [
      [9, 1],
      [10, 2],
      [11, 4]
    ]
  },
  {
    id: 2,
    name: "Reef Watch",
    cols: 12,
    rows: 7,
    startCell: { col: 3, row: 3 },
    targetArea: 6,
    moveLimit: 18,
    durationSeconds: 55,
    fogDelaySeconds: 8,
    fogRampSeconds: 34,
    fogMaxDensity: 0.84,
    refractionStrength: 0.42,
    obstacles: [
      [1, 1],
      [5, 2],
      [6, 4],
      [2, 5],
      [9, 1],
      [10, 4],
      [7, 5]
    ],
    targetMarkers: [
      [8, 2],
      [9, 3],
      [11, 2]
    ]
  },
  {
    id: 3,
    name: "Siren Channel",
    cols: 12,
    rows: 7,
    startCell: { col: 2, row: 4 },
    targetArea: 5,
    moveLimit: 20,
    durationSeconds: 55,
    fogDelaySeconds: 7,
    fogRampSeconds: 30,
    fogMaxDensity: 0.90,
    refractionStrength: 0.55,
    obstacles: [
      [0, 2],
      [3, 2],
      [4, 0],
      [5, 1],
      [5, 5],
      [6, 3],
      [8, 3],
      [9, 2],
      [10, 5]
    ],
    targetMarkers: [
      [8, 1],
      [9, 4],
      [11, 2]
    ]
  },
  {
    id: 4,
    name: "Beacon Point",
    cols: 12,
    rows: 7,
    startCell: { col: 5, row: 5 },
    targetArea: 8,
    moveLimit: 20,
    durationSeconds: 50,
    fogDelaySeconds: 6,
    fogRampSeconds: 26,
    fogMaxDensity: 0.94,
    refractionStrength: 0.68,
    obstacles: [
      [1, 3],
      [2, 4],
      [3, 1],
      [4, 2],
      [6, 2],
      [8, 4],
      [9, 2],
      [9, 5],
      [10, 1]
    ],
    targetMarkers: [
      [8, 1],
      [9, 3],
      [11, 4]
    ]
  },
  {
    id: 5,
    name: "Storm Headland",
    cols: 12,
    rows: 7,
    startCell: { col: 4, row: 5 },
    targetArea: 9,
    moveLimit: 22,
    durationSeconds: 45,
    fogDelaySeconds: 5,
    fogRampSeconds: 22,
    fogMaxDensity: 0.98,
    refractionStrength: 0.80,
    obstacles: [
      [1, 2],
      [2, 5],
      [3, 1],
      [3, 4],
      [5, 3],
      [7, 1],
      [8, 4],
      [9, 1],
      [9, 4],
      [10, 2]
    ],
    targetMarkers: [
      [8, 2],
      [9, 5],
      [11, 3]
    ]
  }
];

const LEVEL_ONE = LEVELS[0];

function getLevelByIndex(index) {
  const safeIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  return LEVELS[safeIndex];
}

const GRID_CONFIG = {
  cols: LEVEL_ONE.cols,
  rows: LEVEL_ONE.rows,
  paddingRatio: 0.05,
  minPadding: 16
};

const player = {
  col: LEVEL_ONE.startCell.col,
  row: LEVEL_ONE.startCell.row
};

let activeObstacles = LEVEL_ONE.obstacles.slice();
let activeTargetMarkers = LEVEL_ONE.targetMarkers.slice();

const MIN_CLOSE_PATH_CELLS = 4;

function cellKey(col, row) {
  return `${col},${row}`;
}

let obstacleKeySet = new Set(activeObstacles.map(([col, row]) => cellKey(col, row)));

const trace = {
  active: false,
  closed: false,
  area: null,
  path: [],
  keys: new Set()
};

const roundState = {
  levelIndex: 0,
  levelName: LEVEL_ONE.name,
  targetArea: LEVEL_ONE.targetArea,
  currentArea: 0,
  movesRemaining: LEVEL_ONE.moveLimit,
  remainingSeconds: LEVEL_ONE.durationSeconds,
  status: "title",
  failReason: "",
  timerId: null
};

const fogState = {
  delaySeconds: 8,
  rampSeconds: 38,
  maxDensity: 0.92,
  elapsedSeconds: 0,
  density: 0,
  driftPhase: 0,
  warningShown: false
};

const refractionState = {
  baseStrength: 0.35,
  farStartRatio: 0.52,
  bandCount: 7
};

let animationFrameId = null;
let lastFrameTimestamp = null;

const hudMessage = {
  text: "",
  tone: "info",
  timeoutId: null
};

const pointerState = {
  activePointerId: null,
  dragging: false,
  lastCol: null,
  lastRow: null
};

let uiButtons = [];

const effects = [];
let shakeIntensity = 0;

const feedbackFlash = {
  color: "",
  alpha: 0
};

const liveStatusEl = document.getElementById("game-status-live");

const KEY_DIRECTIONS = {
  arrowup: { dCol: 0, dRow: -1 },
  w: { dCol: 0, dRow: -1 },
  arrowdown: { dCol: 0, dRow: 1 },
  s: { dCol: 0, dRow: 1 },
  arrowleft: { dCol: -1, dRow: 0 },
  a: { dCol: -1, dRow: 0 },
  arrowright: { dCol: 1, dRow: 0 },
  d: { dCol: 1, dRow: 0 }
};

let viewportWidth = canvas.width || 960;
let viewportHeight = canvas.height || 540;
let sceneTime = 0;
let beaconAngle = 0;

const STARS = [
  [0.08, 0.14, 1.3], [0.15, 0.28, 1.0], [0.24, 0.11, 1.5],
  [0.33, 0.22, 1.1], [0.42, 0.09, 1.4], [0.51, 0.19, 1.2],
  [0.60, 0.12, 1.6], [0.69, 0.26, 1.1], [0.76, 0.10, 1.3],
  [0.88, 0.18, 1.4], [0.94, 0.30, 1.1], [0.38, 0.34, 1.0]
];

function drawSky(width, horizonY, scale, time = sceneTime) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, "#050c17");
  sky.addColorStop(0.55, "#0d1f36");
  sky.addColorStop(1, "#19334d");

  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY);

  // Subtle twinkling stars
  for (let i = 0; i < STARS.length; i++) {
    const [nx, ny, r] = STARS[i];
    const twinkle = 0.65 + 0.35 * Math.sin(time * 1.4 + i * 1.7);
    ctx.fillStyle = `rgba(230, 240, 255, ${(0.85 * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(nx * width, ny * horizonY, Math.max(0.8, r * scale), 0, Math.PI * 2);
    ctx.fill();
  }

  // Moon and soft halo
  const moonX = width * 0.82;
  const moonY = horizonY * 0.3;
  const moonR = 24 * scale;

  const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 3.5);
  halo.addColorStop(0, "rgba(244, 232, 193, 0.28)");
  halo.addColorStop(1, "rgba(244, 232, 193, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f4e8c1";
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  // Atmospheric coastal horizon mist
  const mist = ctx.createLinearGradient(0, horizonY - 40 * scale, 0, horizonY);
  mist.addColorStop(0, "rgba(140, 185, 225, 0)");
  mist.addColorStop(1, "rgba(140, 185, 225, 0.12)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizonY - 40 * scale, width, 40 * scale);

  return moonX;
}

function drawShoreline(width, horizonY, scale) {
  // Far coastal ridge
  ctx.fillStyle = "#102133";
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(0, horizonY - 14 * scale);
  ctx.quadraticCurveTo(width * 0.18, horizonY - 34 * scale, width * 0.36, horizonY - 16 * scale);
  ctx.quadraticCurveTo(width * 0.52, horizonY - 6 * scale, width * 0.68, horizonY - 22 * scale);
  ctx.quadraticCurveTo(width * 0.85, horizonY - 36 * scale, width, horizonY - 12 * scale);
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fill();

  // Closer dark shoreline silhouette
  ctx.fillStyle = "#0b1826";
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(0, horizonY - 6 * scale);
  ctx.quadraticCurveTo(width * 0.14, horizonY - 18 * scale, width * 0.30, horizonY - 8 * scale);
  ctx.lineTo(width * 0.56, horizonY - 2 * scale);
  ctx.quadraticCurveTo(width * 0.78, horizonY - 16 * scale, width, horizonY - 5 * scale);
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fill();
}

function drawSea(width, height, horizonY, scale, moonX, time = sceneTime) {
  const sea = ctx.createLinearGradient(0, horizonY, 0, height);
  sea.addColorStop(0, "#0e263d");
  sea.addColorStop(0.55, "#091b2e");
  sea.addColorStop(1, "#040d17");

  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Subtle horizon line
  ctx.fillStyle = "rgba(170, 210, 245, 0.18)";
  ctx.fillRect(0, horizonY, width, Math.max(1, 1.5 * scale));

  // Moonlight reflection on the water
  const seaH = height - horizonY;
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const y = horizonY + t * seaH * 0.88;
    const drift = Math.sin(time * 1.2 + i * 0.9) * 3 * scale;
    const w = (18 + i * 7) * scale;
    const alpha = 0.22 * (1 - t * 0.7);
    ctx.fillStyle = `rgba(244, 232, 193, ${alpha.toFixed(3)})`;
    ctx.fillRect(moonX - w / 2 + drift, y, w, Math.max(1.5, 2.2 * scale));
  }

  // Gentle ocean wave highlights
  const waves = [
    [0.36, 0.22, 70], [0.58, 0.38, 95], [0.46, 0.62, 110],
    [0.72, 0.76, 85], [0.62, 0.16, 55], [0.28, 0.48, 64]
  ];
  ctx.fillStyle = "rgba(150, 195, 235, 0.12)";
  waves.forEach(([nx, ny, len], index) => {
    const waveShift = Math.sin(time * 0.9 + index * 1.3) * 6 * scale;
    ctx.fillRect(nx * width + waveShift, horizonY + ny * seaH, len * scale, Math.max(1, 1.5 * scale));
  });
}

function drawLighthouse(width, height, horizonY, scale, sweepAngle = beaconAngle) {
  const baseX = width * 0.20;
  const baseY = horizonY + 10 * scale;

  // Rocky headland cliff
  ctx.fillStyle = "#111b26";
  ctx.beginPath();
  ctx.moveTo(baseX - 115 * scale, height);
  ctx.lineTo(baseX - 75 * scale, baseY - 2 * scale);
  ctx.lineTo(baseX - 25 * scale, baseY - 12 * scale);
  ctx.lineTo(baseX + 50 * scale, baseY - 6 * scale);
  ctx.lineTo(baseX + 120 * scale, height);
  ctx.closePath();
  ctx.fill();

  const towerH = 165 * scale;
  const topY = baseY - towerH;
  const lanternY = topY + 12 * scale;
  const beamRange = width * 1.05;
  const beamEndX = baseX + Math.cos(sweepAngle) * beamRange;
  const beamEndY = lanternY + Math.sin(sweepAngle) * beamRange;

  // Outer glowing beam
  const outerBeam = ctx.createLinearGradient(baseX, lanternY, beamEndX, beamEndY);
  outerBeam.addColorStop(0, "rgba(255, 234, 156, 0.45)");
  outerBeam.addColorStop(0.55, "rgba(255, 234, 156, 0.12)");
  outerBeam.addColorStop(1, "rgba(255, 234, 156, 0)");

  ctx.fillStyle = outerBeam;
  ctx.beginPath();
  ctx.moveTo(baseX + 6 * scale, lanternY);
  ctx.lineTo(beamEndX, beamEndY - 135 * scale);
  ctx.lineTo(beamEndX, beamEndY + 145 * scale);
  ctx.closePath();
  ctx.fill();

  // Inner brighter beam core
  const innerBeam = ctx.createLinearGradient(baseX, lanternY, baseX + (beamEndX - baseX) * 0.9, beamEndY);
  innerBeam.addColorStop(0, "rgba(255, 245, 200, 0.55)");
  innerBeam.addColorStop(0.6, "rgba(255, 245, 200, 0.08)");
  innerBeam.addColorStop(1, "rgba(255, 245, 200, 0)");

  ctx.fillStyle = innerBeam;
  ctx.beginPath();
  ctx.moveTo(baseX + 6 * scale, lanternY);
  ctx.lineTo(beamEndX, beamEndY - 58 * scale);
  ctx.lineTo(beamEndX, beamEndY + 62 * scale);
  ctx.closePath();
  ctx.fill();

  // Lantern radial glow
  const lanternGlow = ctx.createRadialGradient(baseX, lanternY, 4 * scale, baseX, lanternY, 64 * scale);
  lanternGlow.addColorStop(0, "rgba(255, 242, 185, 0.75)");
  lanternGlow.addColorStop(0.4, "rgba(255, 224, 130, 0.25)");
  lanternGlow.addColorStop(1, "rgba(255, 224, 130, 0)");
  ctx.fillStyle = lanternGlow;
  ctx.beginPath();
  ctx.arc(baseX, lanternY, 64 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Tapered tower body with subtle side shading
  const bottomHalfW = 24 * scale;
  const topHalfW = 14 * scale;
  const deckY = topY + 24 * scale;

  const towerGrad = ctx.createLinearGradient(baseX - bottomHalfW, baseY, baseX + bottomHalfW, baseY);
  towerGrad.addColorStop(0, "#bac8d6");
  towerGrad.addColorStop(0.45, "#e4ebf2");
  towerGrad.addColorStop(1, "#f7fbff");

  ctx.fillStyle = towerGrad;
  ctx.beginPath();
  ctx.moveTo(baseX - bottomHalfW, baseY);
  ctx.lineTo(baseX - topHalfW, deckY);
  ctx.lineTo(baseX + topHalfW, deckY);
  ctx.lineTo(baseX + bottomHalfW, baseY);
  ctx.closePath();
  ctx.fill();

  // Red stripe band
  const stripeBottomY = baseY - towerH * 0.30;
  const stripeTopY = baseY - towerH * 0.54;
  const stripeBottomHW = bottomHalfW - (bottomHalfW - topHalfW) * 0.30;
  const stripeTopHW = bottomHalfW - (bottomHalfW - topHalfW) * 0.54;

  ctx.fillStyle = "#c0392b";
  ctx.beginPath();
  ctx.moveTo(baseX - stripeBottomHW, stripeBottomY);
  ctx.lineTo(baseX - stripeTopHW, stripeTopY);
  ctx.lineTo(baseX + stripeTopHW, stripeTopY);
  ctx.lineTo(baseX + stripeBottomHW, stripeBottomY);
  ctx.closePath();
  ctx.fill();

  // Gallery deck and railing posts
  ctx.fillStyle = "#1f2d3d";
  ctx.fillRect(baseX - 19 * scale, deckY - 4 * scale, 38 * scale, 6 * scale);
  ctx.fillRect(baseX - 18 * scale, deckY - 9 * scale, 36 * scale, 1.5 * scale);

  // Lantern room glass and frame bars
  ctx.fillStyle = "#fff1a8";
  ctx.fillRect(baseX - 10 * scale, topY + 4 * scale, 20 * scale, 16 * scale);
  ctx.fillStyle = "#1f2d3d";
  ctx.fillRect(baseX - 4 * scale, topY + 4 * scale, 1.5 * scale, 16 * scale);
  ctx.fillRect(baseX + 2.5 * scale, topY + 4 * scale, 1.5 * scale, 16 * scale);

  // Roof dome
  ctx.fillStyle = "#1f2d3d";
  ctx.beginPath();
  ctx.moveTo(baseX - 14 * scale, topY + 4 * scale);
  ctx.lineTo(baseX, topY - 12 * scale);
  ctx.lineTo(baseX + 14 * scale, topY + 4 * scale);
  ctx.closePath();
  ctx.fill();
}

/**
 * Computes centered, canvas-fitted grid dimensions while reserving HUD margins.
 */
function getGridLayout(width = viewportWidth, height = viewportHeight) {
  const { cols, rows, paddingRatio, minPadding } = GRID_CONFIG;
  const scale = Math.min(width / 960, height / 540);
  const compact = width < 640;
  const rawSidePad = Math.max(minPadding, Math.round(Math.min(width, height) * paddingRatio));
  const sidePadding = Math.min(rawSidePad, Math.floor(width * 0.12));
  const topReserve = compact ? 74 : Math.max(46, Math.round(48 * scale));
  const bottomReserve = compact ? 76 : Math.max(44, Math.round(46 * scale));

  const availableWidth = Math.max(0, width - sidePadding * 2);
  const availableHeight = Math.max(0, height - topReserve - bottomReserve);
  const cellSize = Math.floor(Math.min(availableWidth / cols, availableHeight / rows));
  const gridWidth = cols * cellSize;
  const gridHeight = rows * cellSize;
  const originX = Math.floor((width - gridWidth) / 2);
  const originY = topReserve + Math.floor((availableHeight - gridHeight) / 2);

  return {
    cols,
    rows,
    cellSize,
    gridWidth,
    gridHeight,
    originX,
    originY
  };
}

/**
 * Returns true if (col, row) is an integer cell coordinate inside the grid bounds.
 */
function isValidGridCell(col, row, grid = getGridLayout()) {
  return (
    Number.isInteger(col) &&
    Number.isInteger(row) &&
    col >= 0 &&
    col < grid.cols &&
    row >= 0 &&
    row < grid.rows
  );
}

/**
 * Converts grid cell coordinates (col, row) to canvas pixel coordinates.
 */
function gridToCanvas(col, row, grid = getGridLayout()) {
  const x = grid.originX + col * grid.cellSize;
  const y = grid.originY + row * grid.cellSize;
  return {
    x,
    y,
    centerX: x + grid.cellSize / 2,
    centerY: y + grid.cellSize / 2,
    size: grid.cellSize
  };
}

/**
 * Converts canvas pixel coordinates (x, y) to a grid cell { col, row }, or null if outside the grid.
 */
function canvasToGrid(x, y, grid = getGridLayout()) {
  if (grid.cellSize <= 0) {
    return null;
  }

  const relX = x - grid.originX;
  const relY = y - grid.originY;
  if (relX < 0 || relY < 0 || relX >= grid.gridWidth || relY >= grid.gridHeight) {
    return null;
  }

  return {
    col: Math.floor(relX / grid.cellSize),
    row: Math.floor(relY / grid.cellSize)
  };
}

/**
 * Returns true if (col, row) is occupied by an obstacle cell.
 */
function isObstacleCell(col, row) {
  return obstacleKeySet.has(cellKey(col, row));
}

/**
 * Returns true if (col, row) is already part of the active trace path.
 */
function isTraceCell(col, row) {
  return trace.keys.has(cellKey(col, row));
}

function isReadyToCloseTrace() {
  if (!trace.active || trace.path.length < MIN_CLOSE_PATH_CELLS) {
    return false;
  }
  const startCell = trace.path[0];
  return Boolean(
    startCell &&
    Math.abs(player.col - startCell.col) + Math.abs(player.row - startCell.row) === 1
  );
}

function orientation(p, q, r) {
  const val = (q.row - p.row) * (r.col - q.col) - (q.col - p.col) * (r.row - q.row);
  if (val === 0) {
    return 0;
  }
  return val > 0 ? 1 : 2;
}

function onSegment(p, q, r) {
  return (
    q.col <= Math.max(p.col, r.col) &&
    q.col >= Math.min(p.col, r.col) &&
    q.row <= Math.max(p.row, r.row) &&
    q.row >= Math.min(p.row, r.row)
  );
}

function segmentsIntersect(p1, q1, p2, q2) {
  const o1 = orientation(p1, q1, p2);
  const o2 = orientation(p1, q1, q2);
  const o3 = orientation(p2, q2, p1);
  const o4 = orientation(p2, q2, q1);

  if (o1 !== o2 && o3 !== o4) {
    return true;
  }

  if (o1 === 0 && onSegment(p1, p2, q1)) return true;
  if (o2 === 0 && onSegment(p1, q2, q1)) return true;
  if (o3 === 0 && onSegment(p2, p1, q2)) return true;
  if (o4 === 0 && onSegment(p2, q1, q2)) return true;

  return false;
}

/**
 * Returns true if a closed grid path repeats vertices or has intersecting non-adjacent edges.
 */
function isSelfIntersectingPath(path) {
  const n = path.length;
  if (n < 3) {
    return false;
  }

  const seen = new Set();
  for (const cell of path) {
    const key = cellKey(cell.col, cell.row);
    if (seen.has(key)) {
      return true;
    }
    seen.add(key);
  }

  for (let i = 0; i < n; i++) {
    const a1 = path[i];
    const a2 = path[(i + 1) % n];

    for (let j = i + 1; j < n; j++) {
      // Skip adjacent edges (including closing edge to first edge)
      if (j === i + 1 || (i === 0 && j === n - 1)) {
        continue;
      }

      const b1 = path[j];
      const b2 = path[(j + 1) % n];
      if (segmentsIntersect(a1, a2, b1, b2)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Calculates the enclosed polygon area in grid-cell units via the shoelace formula.
 */
function calculatePolygonArea(path) {
  const n = path.length;
  if (n < 3) {
    return 0;
  }

  let doubleArea = 0;
  for (let i = 0; i < n; i++) {
    const curr = path[i];
    const next = path[(i + 1) % n];
    doubleArea += curr.col * next.row - next.col * curr.row;
  }

  return Math.abs(doubleArea) / 2;
}

/**
 * Draws evenly spaced puzzle grid lines and an outer boundary over the scene.
 */
function drawGrid(grid) {
  if (grid.cellSize <= 0) {
    return;
  }

  const { cols, rows, cellSize, gridWidth, gridHeight, originX, originY } = grid;

  ctx.save();
  ctx.lineWidth = 1;

  // Inner evenly spaced grid lines
  ctx.strokeStyle = "rgba(186, 220, 250, 0.24)";
  ctx.beginPath();
  for (let col = 1; col < cols; col++) {
    const x = originX + col * cellSize + 0.5;
    ctx.moveTo(x, originY + 0.5);
    ctx.lineTo(x, originY + gridHeight + 0.5);
  }
  for (let row = 1; row < rows; row++) {
    const y = originY + row * cellSize + 0.5;
    ctx.moveTo(originX + 0.5, y);
    ctx.lineTo(originX + gridWidth + 0.5, y);
  }
  ctx.stroke();

  // Outer grid boundary
  ctx.strokeStyle = "rgba(205, 232, 255, 0.42)";
  ctx.strokeRect(originX + 0.5, originY + 0.5, gridWidth, gridHeight);

  ctx.restore();
}

/**
 * Draws obstacle cells clearly inside their grid squares.
 */
function drawObstacles(grid) {
  if (grid.cellSize <= 0) {
    return;
  }

  ctx.save();

  for (const [col, row] of activeObstacles) {
    if (!isValidGridCell(col, row, grid)) {
      continue;
    }

    const { x, y, size } = gridToCanvas(col, row, grid);
    const inset = Math.max(2, Math.round(size * 0.12));
    const blockSize = Math.max(2, size - inset * 2);
    const bx = x + inset;
    const by = y + inset;

    // Solid dark slate tile
    ctx.fillStyle = "rgba(20, 34, 52, 0.9)";
    ctx.fillRect(bx, by, blockSize, blockSize);

    // Crisp outer border
    ctx.strokeStyle = "rgba(154, 198, 238, 0.85)";
    ctx.lineWidth = Math.max(1.5, size * 0.03);
    ctx.strokeRect(bx, by, blockSize, blockSize);

    // Inner diagonal cross to distinguish blocked cells
    const crossInset = Math.max(3, Math.round(blockSize * 0.22));
    ctx.strokeStyle = "rgba(154, 198, 238, 0.4)";
    ctx.lineWidth = Math.max(1, size * 0.025);
    ctx.beginPath();
    ctx.moveTo(bx + crossInset, by + crossInset);
    ctx.lineTo(bx + blockSize - crossInset, by + blockSize - crossInset);
    ctx.moveTo(bx + blockSize - crossInset, by + crossInset);
    ctx.lineTo(bx + crossInset, by + blockSize - crossInset);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the active or closed boundary trace path across grid cells.
 */
function drawTracePath(grid) {
  if ((!trace.active && !trace.closed) || trace.path.length === 0 || grid.cellSize <= 0) {
    return;
  }

  ctx.save();

  // Subtle fill on each traced cell
  ctx.fillStyle = trace.closed ? "rgba(110, 231, 183, 0.20)" : "rgba(94, 234, 212, 0.16)";
  for (const cell of trace.path) {
    if (!isValidGridCell(cell.col, cell.row, grid)) {
      continue;
    }
    const { x, y, size } = gridToCanvas(cell.col, cell.row, grid);
    ctx.fillRect(x + 1, y + 1, Math.max(0, size - 2), Math.max(0, size - 2));
  }

  // Connected path line through cell centers
  if (trace.path.length > 1) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    trace.path.forEach((cell, index) => {
      const { centerX, centerY } = gridToCanvas(cell.col, cell.row, grid);
      if (index === 0) {
        ctx.moveTo(centerX, centerY);
      } else {
        ctx.lineTo(centerX, centerY);
      }
    });

    if (trace.closed) {
      ctx.save();
      ctx.closePath();
      ctx.fillStyle = "rgba(110, 231, 183, 0.14)";
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = trace.closed ? "rgba(110, 231, 183, 0.34)" : "rgba(94, 234, 212, 0.30)";
    ctx.lineWidth = Math.max(4, grid.cellSize * 0.22);
    ctx.stroke();

    ctx.strokeStyle = trace.closed ? "#6ee7b7" : "#5eead4";
    ctx.lineWidth = Math.max(2, grid.cellSize * 0.09);
    ctx.stroke();

    // Draw the closing segment back to the starting cell clearly when closed
    if (trace.closed) {
      const last = gridToCanvas(
        trace.path[trace.path.length - 1].col,
        trace.path[trace.path.length - 1].row,
        grid
      );
      const first = gridToCanvas(trace.path[0].col, trace.path[0].row, grid);

      ctx.beginPath();
      ctx.moveTo(last.centerX, last.centerY);
      ctx.lineTo(first.centerX, first.centerY);

      ctx.strokeStyle = "rgba(253, 230, 138, 0.45)";
      ctx.lineWidth = Math.max(5, grid.cellSize * 0.24);
      ctx.stroke();

      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = Math.max(2.5, grid.cellSize * 0.11);
      ctx.stroke();
    }
  }

  // Distinct anchor ring on the trace origin cell (pulses gold when ready to close)
  const startCell = trace.path[0];
  const start = gridToCanvas(startCell.col, startCell.row, grid);
  const readyToClose = isReadyToCloseTrace();
  const ringPulse = readyToClose && !prefersReducedMotion()
    ? 1 + 0.16 * Math.sin(sceneTime * 6)
    : 1;

  ctx.strokeStyle = trace.closed || readyToClose ? "#fde68a" : "#99f6e4";
  ctx.lineWidth = Math.max(1.5, grid.cellSize * (readyToClose ? 0.055 : 0.04));
  ctx.beginPath();
  ctx.arc(start.centerX, start.centerY, Math.max(3, grid.cellSize * 0.19 * ringPulse), 0, Math.PI * 2);
  ctx.stroke();

  // High-contrast start badge so colorblind players can always spot the loop origin
  if (trace.active && (player.col !== startCell.col || player.row !== startCell.row)) {
    ctx.font = `bold ${Math.max(9, Math.round(grid.cellSize * 0.22))}px Georgia, serif`;
    ctx.fillStyle = readyToClose ? "#fde68a" : "#ccfbf1";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("S", start.centerX, start.centerY + 0.5);
  }

  ctx.restore();
}

function spawnCellRipple(col, row, color = "rgba(94, 234, 212, 0.9)") {
  effects.push({
    type: "ripple",
    col,
    row,
    color,
    age: 0,
    duration: 0.42
  });
}

function spawnCollisionEffect(col, row) {
  effects.push({
    type: "collision",
    col,
    row,
    age: 0,
    duration: 0.38
  });
  shakeIntensity = prefersReducedMotion() ? 0 : 4.5;
  triggerFeedbackFlash("rgba(248, 113, 113, 1)", 0.22);
}

function updateEffects(dt) {
  if (shakeIntensity > 0) {
    shakeIntensity = Math.max(0, shakeIntensity - dt * 22);
  }
  if (feedbackFlash.alpha > 0) {
    feedbackFlash.alpha = Math.max(0, feedbackFlash.alpha - dt * 1.4);
  }

  for (let i = effects.length - 1; i >= 0; i--) {
    effects[i].age += dt;
    if (effects[i].age >= effects[i].duration) {
      effects.splice(i, 1);
    }
  }
}

function triggerFeedbackFlash(color, alpha = 0.28) {
  feedbackFlash.color = color;
  feedbackFlash.alpha = alpha;
}

function spawnSuccessBurst(path) {
  for (const cell of path) {
    spawnCellRipple(cell.col, cell.row, "rgba(110, 231, 183, 0.95)");
  }
  triggerFeedbackFlash("rgba(110, 231, 183, 1)", 0.26);
}

function drawFeedbackFlash(width, height) {
  if (feedbackFlash.alpha <= 0 || !feedbackFlash.color) {
    return;
  }

  ctx.save();
  ctx.globalAlpha = feedbackFlash.alpha;
  ctx.strokeStyle = feedbackFlash.color;
  ctx.lineWidth = 14;
  ctx.strokeRect(0, 0, width, height);
  ctx.restore();
}

/**
 * Draws active trace ripples and collision highlights on grid cells.
 */
function drawEffects(grid) {
  if (effects.length === 0 || grid.cellSize <= 0) {
    return;
  }

  ctx.save();
  for (const fx of effects) {
    if (!isValidGridCell(fx.col, fx.row, grid)) {
      continue;
    }
    const progress = Math.min(1, fx.age / fx.duration);
    const alpha = 1 - progress;
    const { x, y, centerX, centerY, size } = gridToCanvas(fx.col, fx.row, grid);

    if (fx.type === "ripple") {
      ctx.save();
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = Math.max(1.5, size * 0.045);
      ctx.beginPath();
      ctx.arc(centerX, centerY, size * (0.18 + progress * 0.36), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (fx.type === "collision") {
      ctx.save();
      ctx.globalAlpha = alpha * 0.7;
      ctx.fillStyle = "rgba(248, 113, 113, 0.45)";
      ctx.fillRect(x + 2, y + 2, Math.max(0, size - 4), Math.max(0, size - 4));
      ctx.strokeStyle = "#fca5a5";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, Math.max(0, size - 4), Math.max(0, size - 4));
      ctx.restore();
    }
  }
  ctx.restore();
}

/**
 * Draws the player marker centered inside its current grid cell.
 */
function drawPlayerMarker(grid) {
  if (grid.cellSize <= 0 || !isValidGridCell(player.col, player.row, grid)) {
    return;
  }

  const { x, y, centerX, centerY, size } = gridToCanvas(player.col, player.row, grid);
  const pulse = prefersReducedMotion() ? 1 : 0.94 + 0.06 * Math.sin(sceneTime * 3.4);
  const radius = Math.max(2, size * 0.26 * pulse);

  ctx.save();

  // Subtle highlight inside the active cell
  ctx.fillStyle = trace.active ? "rgba(94, 234, 212, 0.16)" : "rgba(255, 234, 156, 0.14)";
  ctx.fillRect(x + 1, y + 1, Math.max(0, size - 2), Math.max(0, size - 2));

  // Soft outer glow
  const glow = ctx.createRadialGradient(centerX, centerY, radius * 0.2, centerX, centerY, radius * 2.05);
  glow.addColorStop(0, "rgba(255, 238, 173, 0.58)");
  glow.addColorStop(1, "rgba(255, 238, 173, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 2.05, 0, Math.PI * 2);
  ctx.fill();

  // Marker disc
  ctx.fillStyle = "#ffe694";
  ctx.strokeStyle = trace.active ? "#5eead4" : "#fff9e2";
  ctx.lineWidth = Math.max(1.5, size * 0.045);
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner core dot and cardinal directional ticks for clear contrast
  ctx.fillStyle = "#102133";
  ctx.beginPath();
  ctx.arc(centerX, centerY, Math.max(1.5, radius * 0.3), 0, Math.PI * 2);
  ctx.fill();

  const tickStart = radius * 1.15;
  const tickEnd = radius * 1.42;
  ctx.strokeStyle = trace.active ? "rgba(94, 234, 212, 0.85)" : "rgba(255, 249, 226, 0.55)";
  ctx.lineWidth = Math.max(1, size * 0.028);
  ctx.beginPath();
  ctx.moveTo(centerX, centerY - tickStart);
  ctx.lineTo(centerX, centerY - tickEnd);
  ctx.moveTo(centerX, centerY + tickStart);
  ctx.lineTo(centerX, centerY + tickEnd);
  ctx.moveTo(centerX - tickStart, centerY);
  ctx.lineTo(centerX - tickEnd, centerY);
  ctx.moveTo(centerX + tickStart, centerY);
  ctx.lineTo(centerX + tickEnd, centerY);
  ctx.stroke();

  ctx.restore();
}

/**
 * Returns true if (col, row) is inside bounds and not blocked by an obstacle.
 */
function canMoveToCell(col, row, grid = getGridLayout()) {
  return isValidGridCell(col, row, grid) && !isObstacleCell(col, row);
}

function buildRoundedRectPath(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

const HUD_TONE_STYLES = {
  success: {
    fill: "rgba(12, 42, 36, 0.88)",
    stroke: "rgba(110, 231, 183, 0.85)",
    text: "#d1fae5"
  },
  error: {
    fill: "rgba(52, 16, 22, 0.88)",
    stroke: "rgba(252, 165, 165, 0.85)",
    text: "#fee2e2"
  },
  warning: {
    fill: "rgba(42, 31, 12, 0.88)",
    stroke: "rgba(253, 224, 71, 0.80)",
    text: "#fef08a"
  },
  info: {
    fill: "rgba(6, 14, 24, 0.84)",
    stroke: "rgba(186, 220, 250, 0.45)",
    text: "#d9e8f7"
  }
};

function clearHudMessage() {
  if (hudMessage.timeoutId !== null) {
    clearTimeout(hudMessage.timeoutId);
    hudMessage.timeoutId = null;
  }
  hudMessage.text = "";
  hudMessage.tone = "info";
}

function showHudMessage(text, tone = "info", durationMs = 2400) {
  clearHudMessage();
  hudMessage.text = text;
  hudMessage.tone = tone;
  if (liveStatusEl) {
    liveStatusEl.textContent = text;
  }
  if (durationMs > 0) {
    hudMessage.timeoutId = setTimeout(() => {
      hudMessage.text = "";
      hudMessage.tone = "info";
      hudMessage.timeoutId = null;
      renderScene();
    }, durationMs);
  }
}

function formatTime(totalSeconds) {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function stopCountdownTimer() {
  if (roundState.timerId !== null) {
    clearInterval(roundState.timerId);
    roundState.timerId = null;
  }
}

function startCountdownTimer() {
  stopCountdownTimer();
  roundState.timerId = setInterval(() => {
    if (roundState.status !== "playing") {
      stopCountdownTimer();
      return;
    }

    roundState.remainingSeconds = Math.max(0, roundState.remainingSeconds - 1);

    if (roundState.remainingSeconds === 0) {
      stopCountdownTimer();
      roundState.status = "timeout";
      roundState.failReason = "timeout";
      trace.active = false;
      trace.path = [];
      trace.keys.clear();
      showHudMessage("Time's up! Target area not reached.", "error", 0);
    }

    renderScene();
  }, 1000);
}

/**
 * Updates fog timer progression and drift phase based on elapsed frame delta seconds.
 */
function updateFogState(dtSeconds) {
  fogState.driftPhase += dtSeconds * 0.6;

  if (roundState.status !== "playing") {
    return;
  }

  fogState.elapsedSeconds += dtSeconds;
  const activeElapsed = Math.max(0, fogState.elapsedSeconds - fogState.delaySeconds);
  const progress = Math.min(1, activeElapsed / Math.max(1, fogState.rampSeconds));
  fogState.density = progress * fogState.maxDensity;

  if (!fogState.warningShown && fogState.density >= 0.65 && !hudMessage.text) {
    fogState.warningShown = true;
    showHudMessage("Coastal fog is thickening — watch the indicators!", "warning", 2200);
  }
}

function resetFogState() {
  fogState.elapsedSeconds = 0;
  fogState.density = 0;
  fogState.driftPhase = 0;
  fogState.warningShown = false;
}

/**
 * Initializes or resets all puzzle state from a level definition object.
 */
function resetTransientFeedback() {
  effects.length = 0;
  shakeIntensity = 0;
  feedbackFlash.alpha = 0;
  pointerState.activePointerId = null;
  pointerState.dragging = false;
  pointerState.lastCol = null;
  pointerState.lastRow = null;
}

function loadLevel(level = LEVEL_ONE, levelIndex = LEVELS.indexOf(level)) {
  GRID_CONFIG.cols = level.cols;
  GRID_CONFIG.rows = level.rows;

  player.col = level.startCell.col;
  player.row = level.startCell.row;

  activeObstacles = level.obstacles.map(([col, row]) => [col, row]);
  obstacleKeySet = new Set(activeObstacles.map(([col, row]) => cellKey(col, row)));
  activeTargetMarkers = level.targetMarkers.map(([col, row]) => [col, row]);

  trace.active = false;
  trace.closed = false;
  trace.area = null;
  trace.path = [];
  trace.keys.clear();
  resetTransientFeedback();

  roundState.levelIndex = levelIndex >= 0 ? levelIndex : 0;
  roundState.levelName = level.name;
  roundState.targetArea = level.targetArea;
  roundState.currentArea = 0;
  roundState.movesRemaining = level.moveLimit;
  roundState.remainingSeconds = level.durationSeconds;
  roundState.status = "playing";
  roundState.failReason = "";

  fogState.delaySeconds = level.fogDelaySeconds;
  fogState.rampSeconds = level.fogRampSeconds;
  fogState.maxDensity = level.fogMaxDensity || 0.92;
  refractionState.baseStrength = level.refractionStrength;
  resetFogState();
  clearHudMessage();
  startCountdownTimer();
  renderScene();
}

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function stepAnimation(timestamp) {
  if (lastFrameTimestamp === null) {
    lastFrameTimestamp = timestamp;
  }
  const dt = Math.min(0.1, Math.max(0, (timestamp - lastFrameTimestamp) / 1000));
  lastFrameTimestamp = timestamp;

  const reduced = prefersReducedMotion();
  sceneTime += reduced ? dt * 0.15 : dt;
  beaconAngle = reduced ? 0 : Math.sin(sceneTime * 0.35) * 0.09;
  updateFogState(dt);
  updateEffects(dt);
  renderScene();

  animationFrameId = window.requestAnimationFrame(stepAnimation);
}

function startAnimationLoop() {
  if (animationFrameId !== null) {
    return;
  }
  lastFrameTimestamp = null;
  animationFrameId = window.requestAnimationFrame(stepAnimation);
}

function getTopHudHeight(width, scale) {
  const fontSize = Math.max(10.5, Math.round(13 * scale));
  const rowH = Math.max(24, fontSize + Math.round(10 * scale));
  return width < 640 ? rowH * 2 + 6 : rowH;
}

/**
 * Draws the top HUD bar, wrapping into two rows on narrow mobile screens.
 */
function drawStatusHud(width, scale) {
  const compact = width < 640;
  const fontSize = compact ? 11 : Math.max(11, Math.round(13 * scale));
  const padX = compact ? 12 : Math.max(12, Math.round(16 * scale));
  const pillH = getTopHudHeight(width, scale);
  const pillY = Math.round(Math.max(6, 8 * scale));
  const radius = compact ? 10 : Math.min(9, pillH / 2);

  const areaMatched = roundState.currentArea === roundState.targetArea;
  const lowTime = roundState.remainingSeconds <= 10;
  const lowMoves = roundState.movesRemaining <= 3;
  const segments = [
    {
      label: "Lvl: ",
      value: `${roundState.levelIndex + 1}/${LEVELS.length}`,
      color: "#cbd5e1",
      fadesInFog: false
    },
    {
      label: "Target: ",
      value: `${roundState.targetArea}`,
      color: "#fde68a",
      fadesInFog: true
    },
    {
      label: "Area: ",
      value: `${roundState.currentArea}`,
      color: areaMatched ? "#6ee7b7" : "#f4f7fb",
      fadesInFog: true
    },
    {
      label: "Moves: ",
      value: `${roundState.movesRemaining}`,
      color: lowMoves || roundState.failReason === "moves" ? "#fca5a5" : "#a5f3fc",
      fadesInFog: false
    },
    {
      label: "Fog: ",
      value: `${Math.round(fogState.density * 100)}%`,
      color: fogState.density >= 0.65 ? "#fde68a" : "#cbd5e1",
      fadesInFog: false
    },
    {
      label: "Time: ",
      value: formatTime(roundState.remainingSeconds),
      color: lowTime || roundState.status === "timeout" ? "#fca5a5" : "#93c5fd",
      fadesInFog: false
    }
  ];

  const separator = compact ? "  |  " : "   |   ";
  const rows = compact ? [segments.slice(0, 3), segments.slice(3)] : [segments];

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  ctx.font = `${fontSize}px Georgia, serif`;
  const sepWidth = ctx.measureText(separator).width;

  const measuredRows = rows.map((rowSegments) => {
    let rowWidth = 0;
    const items = rowSegments.map((seg, index) => {
      ctx.font = `${fontSize}px Georgia, serif`;
      const labelW = ctx.measureText(seg.label).width;
      ctx.font = `bold ${fontSize}px Georgia, serif`;
      const valueW = ctx.measureText(seg.value).width;
      rowWidth += labelW + valueW + (index < rowSegments.length - 1 ? sepWidth : 0);
      return { ...seg, labelW, valueW };
    });
    return { items, rowWidth };
  });

  const maxRowWidth = Math.max(...measuredRows.map((r) => r.rowWidth));
  const pillW = Math.min(width - 16, Math.ceil(maxRowWidth) + padX * 2);
  const pillX = Math.round((width - pillW) / 2);

  buildRoundedRectPath(pillX, pillY, pillW, pillH, radius);
  ctx.fillStyle = "rgba(6, 14, 24, 0.86)";
  ctx.fill();
  ctx.strokeStyle = roundState.status === "won"
    ? "rgba(110, 231, 183, 0.65)"
    : roundState.status === "timeout" || roundState.status === "failed"
      ? "rgba(252, 165, 165, 0.65)"
      : "rgba(186, 220, 250, 0.42)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const rowStep = pillH / measuredRows.length;
  measuredRows.forEach((row, rowIndex) => {
    let cursorX = Math.round((width - row.rowWidth) / 2);
    const textY = pillY + rowStep * (rowIndex + 0.5) + 0.5;

    row.items.forEach((seg, index) => {
      const indicatorAlpha = seg.fadesInFog && roundState.status === "playing"
        ? Math.max(0.12, 1 - fogState.density * 0.92)
        : 1;

      ctx.save();
      ctx.globalAlpha = indicatorAlpha;
      ctx.font = `${fontSize}px Georgia, serif`;
      ctx.fillStyle = "#a9c0d8";
      ctx.fillText(seg.label, cursorX, textY);
      cursorX += seg.labelW;

      ctx.font = `bold ${fontSize}px Georgia, serif`;
      ctx.fillStyle = seg.color;
      ctx.fillText(seg.value, cursorX, textY);
      cursorX += seg.valueW;
      ctx.restore();

      if (index < row.items.length - 1) {
        ctx.font = `${fontSize}px Georgia, serif`;
        ctx.fillStyle = "rgba(169, 192, 216, 0.45)";
        ctx.fillText(separator, cursorX, textY);
        cursorX += sepWidth;
      }
    });
  });

  // Drifting fog veil rolling across the target/enclosed indicators
  if (fogState.density > 0.02 && roundState.status === "playing") {
    const veilWidth = Math.max(40, pillW * 0.68);
    const shiftX = Math.sin(fogState.driftPhase * 0.9) * 14 * scale;
    const veilGrad = ctx.createLinearGradient(pillX + shiftX, pillY, pillX + veilWidth + shiftX, pillY);
    veilGrad.addColorStop(0, `rgba(195, 214, 232, ${(fogState.density * 0.55).toFixed(3)})`);
    veilGrad.addColorStop(0.7, `rgba(180, 204, 224, ${(fogState.density * 0.42).toFixed(3)})`);
    veilGrad.addColorStop(1, "rgba(180, 204, 224, 0)");
    ctx.save();
    buildRoundedRectPath(pillX, pillY, pillW, pillH, radius);
    ctx.clip();
    ctx.fillStyle = veilGrad;
    ctx.fillRect(pillX, pillY, pillW, pillH);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Animates layered coastal fog banks drifting across the sea, grid, and indicators.
 */
function drawFogLayer(width, height, scale) {
  if (fogState.density <= 0.01) {
    return;
  }

  const density = fogState.density;
  ctx.save();

  // Overall ambient mist veil
  const mist = ctx.createLinearGradient(0, 0, 0, height);
  mist.addColorStop(0, `rgba(176, 198, 220, ${(density * 0.34).toFixed(3)})`);
  mist.addColorStop(0.55, `rgba(165, 190, 214, ${(density * 0.26).toFixed(3)})`);
  mist.addColorStop(1, `rgba(150, 178, 205, ${(density * 0.38).toFixed(3)})`);
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, width, height);

  // Drifting horizontal fog banks across indicators and upper sea
  const bands = [
    { yRatio: 0.06, h: 44, speed: 1.1, phase: 0.0, alpha: 0.32 },
    { yRatio: 0.24, h: 68, speed: -0.7, phase: 1.7, alpha: 0.24 },
    { yRatio: 0.52, h: 86, speed: 0.85, phase: 3.1, alpha: 0.28 },
    { yRatio: 0.74, h: 94, speed: -0.95, phase: 4.4, alpha: 0.30 }
  ];

  for (const band of bands) {
    const centerY = height * band.yRatio + Math.sin(fogState.driftPhase * band.speed + band.phase) * 8 * scale;
    const bandH = band.h * scale;
    const xDrift = Math.sin(fogState.driftPhase * 0.6 * band.speed + band.phase) * width * 0.12;
    const grad = ctx.createLinearGradient(0, centerY - bandH / 2, 0, centerY + bandH / 2);
    const peakAlpha = (density * band.alpha).toFixed(3);
    grad.addColorStop(0, "rgba(186, 208, 228, 0)");
    grad.addColorStop(0.5, `rgba(196, 216, 236, ${peakAlpha})`);
    grad.addColorStop(1, "rgba(186, 208, 228, 0)");

    ctx.fillStyle = grad;
    ctx.fillRect(xDrift - width * 0.15, centerY - bandH / 2, width * 1.3, bandH);
  }

  ctx.restore();
}

/**
 * Draws shimmering sea-fog refraction bands across the far coastal water and mist.
 */
function drawRefractionBands(width, height, horizonY, scale) {
  const startX = width * refractionState.farStartRatio;
  const bandSpanW = width - startX;
  const seaH = height - horizonY;
  const intensity = refractionState.baseStrength + fogState.density * 0.65;

  ctx.save();

  for (let i = 0; i < refractionState.bandCount; i++) {
    const t = (i + 0.5) / refractionState.bandCount;
    const bandY = horizonY - 26 * scale + t * (seaH * 0.72 + 26 * scale);
    const bandH = (4 + (i % 3) * 2.5) * scale;
    const waveX = Math.sin(sceneTime * 1.9 + i * 1.35) * 18 * scale * intensity;
    const alpha = Math.min(0.24, (0.06 + fogState.density * 0.14) * (1 - t * 0.35));

    const bandGrad = ctx.createLinearGradient(startX + waveX, bandY, width, bandY);
    bandGrad.addColorStop(0, "rgba(180, 224, 250, 0)");
    bandGrad.addColorStop(0.35, `rgba(210, 236, 255, ${alpha.toFixed(3)})`);
    bandGrad.addColorStop(0.75, `rgba(255, 240, 195, ${(alpha * 0.85).toFixed(3)})`);
    bandGrad.addColorStop(1, "rgba(180, 224, 250, 0)");

    ctx.fillStyle = bandGrad;
    ctx.fillRect(startX + waveX, bandY, bandSpanW - waveX, bandH);
  }

  ctx.restore();
}

/**
 * Computes optical refraction offset for far-side markers seen through coastal sea fog.
 */
function getRefractedMarkerOffset(centerX, centerY, width, scale) {
  const farProgress = Math.max(0, (centerX / Math.max(1, width) - refractionState.farStartRatio) / (1 - refractionState.farStartRatio));
  if (farProgress <= 0) {
    return { dx: 0, dy: 0, ghostDx: 0, alpha: 1 };
  }

  const intensity = (refractionState.baseStrength + fogState.density * 0.85) * farProgress;
  const dx = Math.sin(sceneTime * 2.4 + centerY * 0.045) * 7.5 * scale * intensity;
  const dy = Math.cos(sceneTime * 1.7 + centerX * 0.03) * 3.0 * scale * intensity;
  const ghostDx = Math.sin(sceneTime * 3.2 + centerY * 0.08) * 11 * scale * intensity;
  const alpha = Math.max(0.22, 1 - fogState.density * 0.72 * farProgress);
  return { dx, dy, ghostDx, alpha };
}

/**
 * Draws far-side target beacon markers with sea-fog refraction distortion.
 */
function drawFarTargetMarkers(grid, width, scale) {
  if (grid.cellSize <= 0) {
    return;
  }

  ctx.save();

  for (let i = 0; i < activeTargetMarkers.length; i++) {
    const [col, row] = activeTargetMarkers[i];
    if (!isValidGridCell(col, row, grid)) {
      continue;
    }

    const { centerX, centerY, size } = gridToCanvas(col, row, grid);
    const { dx, dy, ghostDx, alpha } = getRefractedMarkerOffset(centerX, centerY, width, scale);
    const r = Math.max(3, size * 0.19);
    const mx = centerX + dx;
    const my = centerY + dy;

    // Refracted ghost shimmer
    if (Math.abs(ghostDx) > 0.5) {
      ctx.save();
      ctx.globalAlpha = alpha * 0.35;
      ctx.strokeStyle = "#93c5fd";
      ctx.lineWidth = Math.max(1, size * 0.03);
      ctx.beginPath();
      ctx.moveTo(mx + ghostDx, my - r);
      ctx.lineTo(mx + ghostDx + r, my);
      ctx.lineTo(mx + ghostDx, my + r);
      ctx.lineTo(mx + ghostDx - r, my);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Main refracted target diamond marker
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(253, 224, 71, 0.25)";
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = Math.max(1.5, size * 0.035);
    ctx.beginPath();
    ctx.moveTo(mx, my - r);
    ctx.lineTo(mx + r, my);
    ctx.lineTo(mx, my + r);
    ctx.lineTo(mx - r, my);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(1.5, r * 0.28), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a brief HUD toast message below the top status bar when active.
 */
function drawHudMessage(width, scale) {
  if (!hudMessage.text) {
    return;
  }

  const fontSize = Math.max(11, Math.round(13 * scale));
  const padX = Math.max(12, Math.round(16 * scale));
  const pillH = Math.max(24, fontSize + Math.round(10 * scale));
  const style = HUD_TONE_STYLES[hudMessage.tone] || HUD_TONE_STYLES.info;

  ctx.save();
  ctx.font = `bold ${fontSize}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const pillW = Math.min(width - 16, Math.ceil(ctx.measureText(hudMessage.text).width) + padX * 2);
  const pillX = Math.round((width - pillW) / 2);
  const topHudBottom = Math.round(Math.max(6, 8 * scale)) + getTopHudHeight(width, scale);
  const pillY = topHudBottom + Math.round(Math.max(6, 6 * scale));
  const radius = Math.min(8, pillH / 2);

  buildRoundedRectPath(pillX, pillY, pillW, pillH, radius);
  ctx.fillStyle = style.fill;
  ctx.fill();
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = style.text;
  ctx.fillText(hudMessage.text, width / 2, pillY + pillH / 2 + 0.5, pillW - 16);

  ctx.restore();
}

/**
 * Draws a centered title screen with puzzle instructions and a Start button.
 */
function drawTitleOverlay(width, height, scale) {
  if (roundState.status !== "title") {
    return;
  }

  const uiScale = Math.max(0.85, scale);
  const cardW = Math.min(width - 28, Math.round(520 * uiScale));
  const cardH = Math.min(height - 28, Math.round(270 * uiScale));
  const cardX = Math.round((width - cardW) / 2);
  const cardY = Math.round((height - cardH) / 2);

  ctx.save();

  ctx.fillStyle = "rgba(4, 10, 18, 0.45)";
  ctx.fillRect(0, 0, width, height);

  buildRoundedRectPath(cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = "rgba(7, 16, 28, 0.90)";
  ctx.fill();
  ctx.strokeStyle = "rgba(186, 220, 250, 0.48)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const titleSize = Math.max(24, Math.round(36 * scale));
  ctx.font = `bold ${titleSize}px Georgia, serif`;
  ctx.fillStyle = "#f4f7fb";
  ctx.fillText("THE LIGHTHOUSE", width / 2, cardY + cardH * 0.21, cardW - 24);

  const subSize = Math.max(12, Math.round(14.5 * scale));
  ctx.font = `${subSize}px Georgia, serif`;
  ctx.fillStyle = "#fde68a";
  ctx.fillText("Trace a closed grid loop matching the target area", width / 2, cardY + cardH * 0.36, cardW - 24);

  const infoSize = Math.max(11, Math.round(13 * scale));
  ctx.font = `${infoSize}px Georgia, serif`;
  ctx.fillStyle = "#b8cbe0";
  ctx.fillText("Finish before coastal fog hides the area indicators.", width / 2, cardY + cardH * 0.47, cardW - 24);
  ctx.fillText("Move: Arrows / WASD / Tap  •  Trace: Space  •  Cancel / Pause: Esc", width / 2, cardY + cardH * 0.58, cardW - 24);

  const btnW = Math.round(170 * uiScale);
  const btnH = Math.max(36, Math.round(40 * uiScale));
  const btnX = Math.round((width - btnW) / 2);
  const btnY = Math.round(cardY + cardH * 0.72);

  buildRoundedRectPath(btnX, btnY, btnW, btnH, Math.min(10, btnH / 2));
  ctx.fillStyle = "rgba(15, 58, 52, 0.95)";
  ctx.fill();
  ctx.strokeStyle = "#5eead4";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `bold ${Math.max(13, Math.round(15 * scale))}px Georgia, serif`;
  ctx.fillStyle = "#ecfeff";
  ctx.fillText("Start Game", width / 2, btnY + btnH / 2 + 0.5);
  uiButtons.push({ id: "start-game", x: btnX, y: btnY, w: btnW, h: btnH });

  ctx.font = `${Math.max(11, Math.round(12 * scale))}px Georgia, serif`;
  ctx.fillStyle = "#93b0cc";
  ctx.fillText("Press Enter, Space, or Click to Begin", width / 2, cardY + cardH * 0.92);

  ctx.restore();
}

/**
 * Draws a centered pause menu overlay with Resume and Restart buttons.
 */
function drawPauseOverlay(width, height, scale) {
  if (roundState.status !== "paused") {
    return;
  }

  const uiScale = Math.max(0.85, scale);
  const cardW = Math.min(width - 28, Math.round(380 * uiScale));
  const cardH = Math.round(200 * uiScale);
  const cardX = Math.round((width - cardW) / 2);
  const cardY = Math.round((height - cardH) / 2);

  ctx.save();

  ctx.fillStyle = "rgba(4, 10, 18, 0.58)";
  ctx.fillRect(0, 0, width, height);

  buildRoundedRectPath(cardX, cardY, cardW, cardH, 14);
  ctx.fillStyle = "rgba(8, 18, 30, 0.94)";
  ctx.fill();
  ctx.strokeStyle = "rgba(186, 220, 250, 0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = `bold ${Math.max(20, Math.round(28 * scale))}px Georgia, serif`;
  ctx.fillStyle = "#f4f7fb";
  ctx.fillText("PAUSED", width / 2, cardY + cardH * 0.25);

  ctx.font = `${Math.max(11, Math.round(13 * scale))}px Georgia, serif`;
  ctx.fillStyle = "#b8cbe0";
  ctx.fillText("Press Esc or P to resume  •  R to restart", width / 2, cardY + cardH * 0.45, cardW - 24);

  const btnW = Math.round(132 * uiScale);
  const btnH = Math.max(34, Math.round(36 * uiScale));
  const gap = Math.round(14 * uiScale);
  const startX = Math.round(width / 2 - btnW - gap / 2);
  const btnY = Math.round(cardY + cardH * 0.64);
  const radius = Math.min(9, btnH / 2);

  // Resume button
  buildRoundedRectPath(startX, btnY, btnW, btnH, radius);
  ctx.fillStyle = "rgba(15, 58, 52, 0.95)";
  ctx.fill();
  ctx.strokeStyle = "#5eead4";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = `bold ${Math.max(12, Math.round(14 * scale))}px Georgia, serif`;
  ctx.fillStyle = "#ecfeff";
  ctx.fillText("Resume", startX + btnW / 2, btnY + btnH / 2 + 0.5);
  uiButtons.push({ id: "resume-game", x: startX, y: btnY, w: btnW, h: btnH });

  // Restart button
  const restartX = startX + btnW + gap;
  buildRoundedRectPath(restartX, btnY, btnW, btnH, radius);
  ctx.fillStyle = "rgba(42, 31, 12, 0.92)";
  ctx.fill();
  ctx.strokeStyle = "#fde68a";
  ctx.stroke();
  ctx.fillStyle = "#fef3c7";
  ctx.fillText("Restart", restartX + btnW / 2, btnY + btnH / 2 + 0.5);
  uiButtons.push({ id: "restart-level", x: restartX, y: btnY, w: btnW, h: btnH });

  ctx.restore();
}

/**
 * Draws a clear centered win or fail overlay card with replay instructions.
 */
function drawOutcomeOverlay(width, height, scale) {
  if (roundState.status !== "won" && roundState.status !== "timeout" && roundState.status !== "failed") {
    return;
  }

  const uiScale = Math.max(0.85, scale);
  const isWin = roundState.status === "won";
  const isFinalLevel = roundState.levelIndex >= LEVELS.length - 1;
  const outOfMoves = roundState.failReason === "moves";
  const cardW = Math.min(width - 32, Math.round(450 * uiScale));
  const cardH = Math.round(212 * uiScale);
  const cardX = Math.round((width - cardW) / 2);
  const cardY = Math.round((height - cardH) / 2);

  ctx.save();

  ctx.fillStyle = "rgba(4, 10, 18, 0.58)";
  ctx.fillRect(0, 0, width, height);

  buildRoundedRectPath(cardX, cardY, cardW, cardH, 14);
  ctx.fillStyle = "rgba(8, 18, 30, 0.94)";
  ctx.fill();
  ctx.strokeStyle = isWin ? "rgba(110, 231, 183, 0.85)" : "rgba(252, 165, 165, 0.85)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const titleSize = Math.max(20, Math.round(26 * scale));
  ctx.font = `bold ${titleSize}px Georgia, serif`;
  ctx.fillStyle = isWin ? "#6ee7b7" : "#fca5a5";
  const heading = isWin
    ? isFinalLevel
      ? "ALL HARBORS GUIDED!"
      : "BEACON ALIGNED!"
    : outOfMoves
      ? "OUT OF MOVES"
      : "LOST IN THE FOG";
  ctx.fillText(heading, width / 2, cardY + cardH * 0.22);

  const bodySize = Math.max(12, Math.round(14.5 * scale));
  ctx.font = `${bodySize}px Georgia, serif`;
  ctx.fillStyle = "#dbeafe";
  const detailText = isWin
    ? `${roundState.levelName}: matched ${roundState.targetArea} units (${formatTime(roundState.remainingSeconds)} left)`
    : outOfMoves
      ? `${roundState.levelName}: ran out of moves before matching ${roundState.targetArea} units`
      : `${roundState.levelName}: time expired before matching ${roundState.targetArea} units`;
  ctx.fillText(detailText, width / 2, cardY + cardH * 0.44, cardW - 24);

  const btnW = Math.round(146 * uiScale);
  const btnH = Math.max(34, Math.round(36 * uiScale));
  const gap = Math.round(14 * uiScale);
  const btnY = Math.round(cardY + cardH * 0.62);
  const radius = Math.min(9, btnH / 2);
  const primaryId = isWin ? (isFinalLevel ? "start-game" : "next-level") : "restart-level";
  const primaryLabel = isWin ? (isFinalLevel ? "Play Again" : "Next Level") : "Retry Level";

  if (isWin && !isFinalLevel) {
    const leftX = Math.round(width / 2 - btnW - gap / 2);
    const rightX = leftX + btnW + gap;

    buildRoundedRectPath(leftX, btnY, btnW, btnH, radius);
    ctx.fillStyle = "rgba(15, 58, 52, 0.95)";
    ctx.fill();
    ctx.strokeStyle = "#5eead4";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `bold ${Math.max(12, Math.round(14 * scale))}px Georgia, serif`;
    ctx.fillStyle = "#ecfeff";
    ctx.fillText(primaryLabel, leftX + btnW / 2, btnY + btnH / 2 + 0.5);
    uiButtons.push({ id: primaryId, x: leftX, y: btnY, w: btnW, h: btnH });

    buildRoundedRectPath(rightX, btnY, btnW, btnH, radius);
    ctx.fillStyle = "rgba(42, 31, 12, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "#fde68a";
    ctx.stroke();
    ctx.fillStyle = "#fef3c7";
    ctx.fillText("Replay", rightX + btnW / 2, btnY + btnH / 2 + 0.5);
    uiButtons.push({ id: "restart-level", x: rightX, y: btnY, w: btnW, h: btnH });
  } else {
    const centerX = Math.round((width - btnW) / 2);
    buildRoundedRectPath(centerX, btnY, btnW, btnH, radius);
    ctx.fillStyle = isWin ? "rgba(15, 58, 52, 0.95)" : "rgba(56, 20, 26, 0.92)";
    ctx.fill();
    ctx.strokeStyle = isWin ? "#5eead4" : "#fca5a5";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `bold ${Math.max(12, Math.round(14 * scale))}px Georgia, serif`;
    ctx.fillStyle = isWin ? "#ecfeff" : "#fee2e2";
    ctx.fillText(primaryLabel, centerX + btnW / 2, btnY + btnH / 2 + 0.5);
    uiButtons.push({ id: primaryId, x: centerX, y: btnY, w: btnW, h: btnH });
  }

  ctx.font = `${Math.max(11, Math.round(12 * scale))}px Georgia, serif`;
  ctx.fillStyle = "#93b0cc";
  const hint = isWin && !isFinalLevel ? "Enter: Next Level  •  R: Replay" : "Enter or R to Play Again";
  ctx.fillText(hint, width / 2, cardY + cardH * 0.89);

  ctx.restore();
}

function drawActionButtons(buttons, startX, y, pillH, gap, btnFont, radius) {
  let btnX = startX;
  for (const btn of buttons) {
    buildRoundedRectPath(btnX, y, btn.w, pillH, radius);
    ctx.fillStyle = btn.tone === "gold"
      ? "rgba(62, 48, 14, 0.90)"
      : btn.tone === "warn"
        ? "rgba(56, 20, 26, 0.90)"
        : "rgba(12, 48, 44, 0.90)";
    ctx.fill();
    ctx.strokeStyle = btn.tone === "gold" ? "#fde68a" : btn.tone === "warn" ? "#fca5a5" : "#5eead4";
    ctx.stroke();

    ctx.font = btnFont;
    ctx.fillStyle = btn.tone === "gold" ? "#fef3c7" : btn.tone === "warn" ? "#fee2e2" : "#ccfbf1";
    ctx.fillText(btn.label, btnX + btn.w / 2, y + pillH / 2 + 0.5);
    uiButtons.push({ id: btn.id, x: btnX, y, w: btn.w, h: pillH });
    btnX += btn.w + gap;
  }
}

/**
 * Draws a compact HUD hint explaining how to start and cancel a trace.
 */
function drawHudHint(width, height, scale) {
  let label = "Move: Arrows/WASD/Tap  \u2022  Space: Trace  \u2022  Esc: Cancel";
  if (roundState.status === "won") {
    label = `Target matched! (${roundState.currentArea} / ${roundState.targetArea} grid units)`;
  } else if (roundState.status === "timeout" || roundState.status === "failed") {
    label = roundState.failReason === "moves"
      ? "Out of moves! Press Enter or R to Retry"
      : "Time's up! Press Enter or R to Retry";
  } else if (trace.active) {
    label = isReadyToCloseTrace()
      ? `Tracing (${trace.path.length})  \u2022  Ready! Press Space or return to S to close`
      : `Tracing (${trace.path.length})  \u2022  Return to S to close  \u2022  Esc: Cancel`;
  } else if (trace.closed && trace.area !== null) {
    const unitLabel = trace.area === 1 ? "grid unit" : "grid units";
    label = `Last trace: ${trace.area} ${unitLabel}  \u2022  Space/Tap: New trace`;
  }

  const fontSize = Math.max(10.5, Math.round(12.5 * scale));
  const padX = Math.max(10, Math.round(14 * scale));
  const pillH = Math.max(26, fontSize + Math.round(12 * scale));
  const compact = width < 720;
  const bottomMargin = Math.max(6, 8 * scale);

  ctx.save();
  ctx.font = `${fontSize}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const canShowTouchButtons = roundState.status === "playing";
  const actionSpecs = [];
  if (canShowTouchButtons) {
    if (!trace.active) {
      actionSpecs.push({ id: "start-trace", label: "Trace", tone: "teal" });
    } else {
      if (isReadyToCloseTrace()) {
        actionSpecs.push({ id: "close-trace", label: "Close Loop", tone: "gold" });
      }
      actionSpecs.push({ id: "cancel-trace", label: "Cancel", tone: "warn" });
    }
    actionSpecs.push({ id: "pause-game", label: "Pause", tone: "teal" });
    actionSpecs.push({ id: "restart-level", label: "Restart", tone: "gold" });
  }

  const gap = Math.round(8 * Math.max(0.8, scale));
  const btnFont = `bold ${fontSize}px Georgia, serif`;
  ctx.font = btnFont;
  const measuredBtns = actionSpecs.map((btn) => ({
    ...btn,
    w: Math.max(Math.round(58 * Math.max(0.85, scale)), Math.ceil(ctx.measureText(btn.label).width) + padX * 1.4)
  }));
  const btnsTotalW = measuredBtns.reduce((sum, b, idx) => sum + b.w + (idx > 0 ? gap : 0), 0);

  ctx.font = `${fontSize}px Georgia, serif`;
  const hintText = compact && roundState.status === "playing"
    ? (trace.active
      ? (isReadyToCloseTrace() ? "Adjacent to S • Tap Close Loop!" : `Tracing (${trace.path.length}) • Return to S`)
      : "Tap/Drag or Arrows • Tap Trace to begin")
    : label;
  const hintW = Math.min(width - 16, Math.ceil(ctx.measureText(hintText).width) + padX * 2);
  const radius = Math.min(8, pillH / 2);

  if (compact && measuredBtns.length > 0) {
    const btnRowY = Math.round(height - pillH - bottomMargin);
    const hintRowY = Math.round(btnRowY - pillH - 6);
    const hintX = Math.round((width - hintW) / 2);

    buildRoundedRectPath(hintX, hintRowY, hintW, pillH, radius);
    ctx.fillStyle = "rgba(6, 14, 24, 0.82)";
    ctx.fill();
    ctx.strokeStyle = trace.active ? "rgba(94, 234, 212, 0.55)" : "rgba(186, 220, 250, 0.32)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = trace.active ? "#ccfbf1" : "#c8d9eb";
    ctx.fillText(hintText, width / 2, hintRowY + pillH / 2 + 0.5, hintW - 14);

    drawActionButtons(measuredBtns, Math.round((width - btnsTotalW) / 2), btnRowY, pillH, gap, btnFont, radius);
  } else {
    const bottomY = Math.round(height - pillH - bottomMargin);
    const totalRowW = hintW + (measuredBtns.length > 0 ? gap + btnsTotalW : 0);
    const startX = Math.round((width - totalRowW) / 2);

    buildRoundedRectPath(startX, bottomY, hintW, pillH, radius);
    ctx.fillStyle = "rgba(6, 14, 24, 0.82)";
    ctx.fill();
    ctx.strokeStyle = trace.active
      ? "rgba(94, 234, 212, 0.55)"
      : trace.closed
        ? "rgba(110, 231, 183, 0.55)"
        : "rgba(186, 220, 250, 0.32)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = trace.active ? "#ccfbf1" : trace.closed ? "#d1fae5" : "#c8d9eb";
    ctx.fillText(hintText, startX + hintW / 2, bottomY + pillH / 2 + 0.5, hintW - 14);

    drawActionButtons(measuredBtns, startX + hintW + gap, bottomY, pillH, gap, btnFont, radius);
  }

  ctx.restore();
}

/**
 * Starts boundary tracing from the player's current grid cell.
 */
function startTrace() {
  if (roundState.status !== "playing" || trace.active) {
    return false;
  }

  const grid = getGridLayout();
  if (!canMoveToCell(player.col, player.row, grid)) {
    return false;
  }

  clearHudMessage();
  trace.active = true;
  trace.closed = false;
  trace.area = null;
  trace.path = [{ col: player.col, row: player.row }];
  trace.keys = new Set([cellKey(player.col, player.row)]);
  spawnCellRipple(player.col, player.row, "rgba(153, 246, 228, 0.95)");
  if (liveStatusEl) {
    liveStatusEl.textContent = `Started tracing from column ${player.col + 1}, row ${player.row + 1}.`;
  }
  renderScene();
  return true;
}

/**
 * Cancels the active boundary trace and clears the visible path.
 */
function cancelTrace() {
  if (roundState.status !== "playing" || !trace.active) {
    return false;
  }

  trace.active = false;
  trace.closed = false;
  trace.area = null;
  trace.path = [];
  trace.keys.clear();
  resetTransientFeedback();
  showHudMessage("Trace cancelled", "warning");
  renderScene();
  return true;
}

/**
 * Moves the player marker by one cardinal grid cell if valid and unblocked, then redraws.
 */
function movePlayer(dCol, dRow) {
  if (roundState.status !== "playing") {
    return false;
  }

  if (!Number.isInteger(dCol) || !Number.isInteger(dRow) || Math.abs(dCol) + Math.abs(dRow) !== 1) {
    return false;
  }

  const grid = getGridLayout();
  const nextCol = player.col + dCol;
  const nextRow = player.row + dRow;

  if (!isValidGridCell(nextCol, nextRow, grid)) {
    spawnCollisionEffect(player.col, player.row);
    return false;
  }

  if (isObstacleCell(nextCol, nextRow)) {
    spawnCollisionEffect(nextCol, nextRow);
    if (trace.active) {
      showHudMessage("Invalid path: cannot cross obstacles", "error");
      renderScene();
    }
    return false;
  }

  if (trace.active) {
    const startCell = trace.path[0];
    const isReturningToStart =
      startCell && nextCol === startCell.col && nextRow === startCell.row;

    if (isReturningToStart) {
      if (trace.path.length < MIN_CLOSE_PATH_CELLS) {
        spawnCollisionEffect(nextCol, nextRow);
        showHudMessage("Invalid path: too short to enclose an area", "error");
        renderScene();
        return false;
      }

      if (isSelfIntersectingPath(trace.path)) {
        spawnCollisionEffect(nextCol, nextRow);
        showHudMessage("Invalid path: cannot self-intersect", "error");
        renderScene();
        return false;
      }

      const enclosedArea = calculatePolygonArea(trace.path);
      if (enclosedArea <= 0) {
        spawnCollisionEffect(nextCol, nextRow);
        showHudMessage("Invalid path: encloses zero area", "error");
        renderScene();
        return false;
      }

      player.col = nextCol;
      player.row = nextRow;
      roundState.movesRemaining = Math.max(0, roundState.movesRemaining - 1);
      trace.active = false;
      trace.closed = true;
      trace.area = enclosedArea;
      roundState.currentArea = enclosedArea;
      spawnCellRipple(nextCol, nextRow, "rgba(253, 230, 138, 0.95)");

      const unitLabel = enclosedArea === 1 ? "grid unit" : "grid units";
      if (enclosedArea === roundState.targetArea) {
        roundState.status = "won";
        stopCountdownTimer();
        spawnSuccessBurst(trace.path);
        showHudMessage(
          `Target matched! Enclosed area: ${enclosedArea} ${unitLabel}`,
          "success",
          0
        );
      } else if (roundState.movesRemaining === 0) {
        roundState.status = "failed";
        roundState.failReason = "moves";
        stopCountdownTimer();
        triggerFeedbackFlash("rgba(248, 113, 113, 1)", 0.25);
        showHudMessage("Out of moves! Target area not reached.", "error", 0);
      } else {
        showHudMessage(
          `Boundary closed! Area: ${enclosedArea} ${unitLabel} (Target: ${roundState.targetArea})`,
          "success"
        );
      }
      renderScene();
      return true;
    }

    if (isTraceCell(nextCol, nextRow)) {
      spawnCollisionEffect(nextCol, nextRow);
      showHudMessage("Invalid path: cannot self-intersect or revisit cells", "error");
      renderScene();
      return false;
    }
  }

  player.col = nextCol;
  player.row = nextRow;
  roundState.movesRemaining = Math.max(0, roundState.movesRemaining - 1);

  if (trace.active) {
    trace.path.push({ col: nextCol, row: nextRow });
    trace.keys.add(cellKey(nextCol, nextRow));
    spawnCellRipple(nextCol, nextRow, "rgba(94, 234, 212, 0.9)");
  }

  if (roundState.movesRemaining === 0) {
    roundState.status = "failed";
    roundState.failReason = "moves";
    stopCountdownTimer();
    trace.active = false;
    trace.path = [];
    trace.keys.clear();
    triggerFeedbackFlash("rgba(248, 113, 113, 1)", 0.25);
    showHudMessage("Out of moves! Target area not reached.", "error", 0);
  }

  renderScene();
  return true;
}

function startGame() {
  loadLevel(LEVELS[0], 0);
  if (liveStatusEl) {
    liveStatusEl.textContent = `Started Level 1: ${roundState.levelName}. Target area: ${roundState.targetArea}.`;
  }
}

function advanceToNextLevel() {
  const nextIndex = roundState.levelIndex + 1;
  if (nextIndex >= LEVELS.length) {
    startGame();
    return;
  }
  loadLevel(getLevelByIndex(nextIndex), nextIndex);
  if (liveStatusEl) {
    liveStatusEl.textContent = `Level ${nextIndex + 1}: ${roundState.levelName}. Target area: ${roundState.targetArea}.`;
  }
}

function showTitleScreen() {
  stopCountdownTimer();
  clearHudMessage();
  roundState.status = "title";
  resetFogState();
  trace.active = false;
  trace.closed = false;
  trace.area = null;
  trace.path = [];
  trace.keys.clear();
  resetTransientFeedback();
  renderScene();
}

function pauseGame() {
  if (roundState.status !== "playing") {
    return false;
  }
  stopCountdownTimer();
  roundState.status = "paused";
  if (liveStatusEl) {
    liveStatusEl.textContent = "Game paused.";
  }
  renderScene();
  return true;
}

function resumeGame() {
  if (roundState.status !== "paused") {
    return false;
  }
  roundState.status = "playing";
  startCountdownTimer();
  if (liveStatusEl) {
    liveStatusEl.textContent = "Game resumed.";
  }
  renderScene();
  return true;
}

function restartLevel() {
  loadLevel(getLevelByIndex(roundState.levelIndex), roundState.levelIndex);
  if (liveStatusEl) {
    liveStatusEl.textContent = `Restarted Level ${roundState.levelIndex + 1}: ${roundState.levelName}.`;
  }
  return true;
}

function handleKeyDown(event) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  if (roundState.status === "title") {
    if (event.key === "Enter" || event.code === "Space" || event.key === " ") {
      event.preventDefault();
      startGame();
    }
    return;
  }

  if (roundState.status === "paused") {
    const lower = event.key.toLowerCase();
    if (event.key === "Escape" || lower === "p") {
      event.preventDefault();
      resumeGame();
    } else if (lower === "r") {
      event.preventDefault();
      restartLevel();
    }
    return;
  }

  if (roundState.status !== "playing") {
    const lower = event.key.toLowerCase();
    if (roundState.status === "won" && (event.key === "Enter" || event.code === "Space" || event.key === " ")) {
      event.preventDefault();
      advanceToNextLevel();
    } else if (event.key === "Enter" || lower === "r") {
      event.preventDefault();
      restartLevel();
    }
    return;
  }

  const lowerKey = event.key.toLowerCase();
  if (lowerKey === "p") {
    event.preventDefault();
    pauseGame();
    return;
  }

  if (lowerKey === "r") {
    event.preventDefault();
    restartLevel();
    return;
  }

  if (event.code === "Space" || event.key === " ") {
    event.preventDefault();
    if (!trace.active) {
      startTrace();
    } else if (isReadyToCloseTrace()) {
      const startCell = trace.path[0];
      movePlayer(startCell.col - player.col, startCell.row - player.row);
    } else {
      showHudMessage("Move back to the S start cell to close the loop", "info", 1800);
      renderScene();
    }
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    if (trace.active) {
      cancelTrace();
    } else {
      pauseGame();
    }
    return;
  }

  const direction = KEY_DIRECTIONS[lowerKey];
  if (!direction) {
    return;
  }

  event.preventDefault();
  movePlayer(direction.dCol, direction.dRow);
}

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}

/**
 * Moves one cardinal step toward (targetCol, targetRow) if adjacent, or starts tracing on player's cell.
 */
function interactWithGridCell(targetCol, targetRow) {
  const dCol = targetCol - player.col;
  const dRow = targetRow - player.row;
  const manhattan = Math.abs(dCol) + Math.abs(dRow);

  if (manhattan === 0) {
    if (!trace.active) {
      startTrace();
    }
    return true;
  }

  if (manhattan === 1) {
    return movePlayer(dCol, dRow);
  }

  return false;
}

function hitTestUiButton(x, y) {
  for (const btn of uiButtons) {
    if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
      return btn.id;
    }
  }
  return null;
}

function handleUiButtonAction(buttonId) {
  if (buttonId === "start-game") {
    startGame();
    return true;
  }
  if (buttonId === "next-level") {
    advanceToNextLevel();
    return true;
  }
  if (buttonId === "pause-game") {
    return pauseGame();
  }
  if (buttonId === "resume-game") {
    return resumeGame();
  }
  if (buttonId === "restart-level") {
    return restartLevel();
  }
  if (buttonId === "start-trace") {
    return startTrace();
  }
  if (buttonId === "cancel-trace") {
    return cancelTrace();
  }
  if (buttonId === "close-trace") {
    const startCell = trace.path[0];
    if (trace.active && startCell) {
      return movePlayer(startCell.col - player.col, startCell.row - player.row);
    }
  }
  return false;
}

function handlePointerDown(event) {
  if (event.button !== undefined && event.button !== 0 && event.pointerType === "mouse") {
    return;
  }

  canvas.focus({ preventScroll: true });

  if (roundState.status === "title") {
    startGame();
    return;
  }

  const { x, y } = getCanvasPoint(event);
  const hitButtonId = hitTestUiButton(x, y);
  if (hitButtonId) {
    handleUiButtonAction(hitButtonId);
    return;
  }

  if (roundState.status === "paused") {
    return;
  }

  if (roundState.status !== "playing") {
    if (roundState.status === "won") {
      advanceToNextLevel();
    } else {
      restartLevel();
    }
    return;
  }

  const cell = canvasToGrid(x, y);
  if (!cell) {
    return;
  }

  pointerState.activePointerId = event.pointerId;
  pointerState.dragging = true;
  pointerState.lastCol = cell.col;
  pointerState.lastRow = cell.row;

  if (typeof canvas.setPointerCapture === "function") {
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (_) {
      // Ignore capture errors for synthetic events
    }
  }

  interactWithGridCell(cell.col, cell.row);
}

function handlePointerMove(event) {
  if (!pointerState.dragging || event.pointerId !== pointerState.activePointerId) {
    return;
  }

  if (roundState.status !== "playing") {
    return;
  }

  const { x, y } = getCanvasPoint(event);
  const cell = canvasToGrid(x, y);
  if (!cell) {
    return;
  }

  if (cell.col === pointerState.lastCol && cell.row === pointerState.lastRow) {
    return;
  }

  pointerState.lastCol = cell.col;
  pointerState.lastRow = cell.row;

  const dCol = cell.col - player.col;
  const dRow = cell.row - player.row;
  if (Math.abs(dCol) + Math.abs(dRow) === 1) {
    movePlayer(dCol, dRow);
  }
}

function handlePointerUp(event) {
  if (event.pointerId === pointerState.activePointerId) {
    pointerState.activePointerId = null;
    pointerState.dragging = false;
    pointerState.lastCol = null;
    pointerState.lastRow = null;
  }
}

function renderScene(width = viewportWidth, height = viewportHeight) {
  const horizonY = height * 0.68;
  const scale = Math.min(width / 960, height / 540);
  const grid = getGridLayout(width, height);
  const shakeX = shakeIntensity > 0 ? Math.sin(sceneTime * 55) * shakeIntensity : 0;

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  if (shakeX !== 0) {
    ctx.translate(shakeX, 0);
  }
  const moonX = drawSky(width, horizonY, scale);
  drawShoreline(width, horizonY, scale);
  drawSea(width, height, horizonY, scale, moonX);
  drawLighthouse(width, height, horizonY, scale);
  drawRefractionBands(width, height, horizonY, scale);
  drawGrid(grid);
  drawObstacles(grid);
  drawFarTargetMarkers(grid, width, scale);
  drawTracePath(grid);
  drawEffects(grid);
  drawPlayerMarker(grid);
  drawFogLayer(width, height, scale);
  ctx.restore();
  uiButtons = [];
  if (roundState.status === "title") {
    drawTitleOverlay(width, height, scale);
  } else {
    drawHudHint(width, height, scale);
    drawStatusHud(width, scale);
    drawHudMessage(width, scale);
    drawFeedbackFlash(width, height);
    drawOutcomeOverlay(width, height, scale);
    drawPauseOverlay(width, height, scale);
  }
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const displayWidth = rect.width > 0 ? Math.round(rect.width) : 960;
  const displayHeight = rect.height > 0 ? Math.round(rect.height) : 540;

  viewportWidth = displayWidth;
  viewportHeight = displayHeight;

  canvas.width = displayWidth * dpr;
  canvas.height = displayHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  renderScene(displayWidth, displayHeight);
}

window.addEventListener("keydown", handleKeyDown);
window.addEventListener("resize", resizeCanvas);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && roundState.status === "playing") {
    pauseGame();
  }
});
canvas.addEventListener("pointerdown", handlePointerDown);
canvas.addEventListener("pointermove", handlePointerMove);
canvas.addEventListener("pointerup", handlePointerUp);
canvas.addEventListener("pointercancel", handlePointerUp);

if (typeof ResizeObserver === "function") {
  new ResizeObserver(resizeCanvas).observe(canvas);
}

resizeCanvas();
showTitleScreen();
startAnimationLoop();
