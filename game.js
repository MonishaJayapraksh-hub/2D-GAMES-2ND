const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const HORIZON_Y = HEIGHT * 0.72;

function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  sky.addColorStop(0, "#081220");
  sky.addColorStop(0.6, "#11243d");
  sky.addColorStop(1, "#1e3a56");

  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HORIZON_Y);

  // Stars
  const stars = [
    [110, 70, 1.5], [220, 45, 1.2], [340, 95, 1.8],
    [470, 55, 1.3], [590, 85, 1.6], [710, 40, 1.2],
    [820, 110, 1.5], [890, 65, 1.8], [160, 145, 1.2]
  ];
  ctx.fillStyle = "#e6f0fa";
  for (const [x, y, r] of stars) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moon
  ctx.fillStyle = "#f4e8c1";
  ctx.beginPath();
  ctx.arc(790, 115, 28, 0, Math.PI * 2);
  ctx.fill();
}

function drawSea() {
  const sea = ctx.createLinearGradient(0, HORIZON_Y, 0, HEIGHT);
  sea.addColorStop(0, "#0f2740");
  sea.addColorStop(1, "#071320");

  ctx.fillStyle = sea;
  ctx.fillRect(0, HORIZON_Y, WIDTH, HEIGHT - HORIZON_Y);

  // Horizon highlight
  ctx.fillStyle = "rgba(180, 215, 245, 0.2)";
  ctx.fillRect(0, HORIZON_Y, WIDTH, 2);
}

function drawLighthouse() {
  // Rocky cliff
  ctx.fillStyle = "#16202b";
  ctx.beginPath();
  ctx.moveTo(90, HEIGHT);
  ctx.lineTo(130, HORIZON_Y - 12);
  ctx.lineTo(255, HORIZON_Y - 16);
  ctx.lineTo(310, HEIGHT);
  ctx.closePath();
  ctx.fill();

  const baseX = 195;
  const baseY = HORIZON_Y - 14;
  const towerHeight = 165;
  const topY = baseY - towerHeight;

  // Light beam
  const beam = ctx.createLinearGradient(baseX, topY, WIDTH, topY - 40);
  beam.addColorStop(0, "rgba(255, 232, 150, 0.55)");
  beam.addColorStop(1, "rgba(255, 232, 150, 0)");

  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(baseX + 8, topY + 12);
  ctx.lineTo(WIDTH, topY - 110);
  ctx.lineTo(WIDTH, topY + 135);
  ctx.closePath();
  ctx.fill();

  // Tower body (tapered trapezoid)
  ctx.fillStyle = "#e8edf2";
  ctx.beginPath();
  ctx.moveTo(baseX - 24, baseY);
  ctx.lineTo(baseX - 15, topY + 26);
  ctx.lineTo(baseX + 15, topY + 26);
  ctx.lineTo(baseX + 24, baseY);
  ctx.closePath();
  ctx.fill();

  // Red stripes
  ctx.fillStyle = "#c0392b";
  ctx.beginPath();
  ctx.moveTo(baseX - 21, baseY - 45);
  ctx.lineTo(baseX - 18, baseY - 82);
  ctx.lineTo(baseX + 18, baseY - 82);
  ctx.lineTo(baseX + 21, baseY - 45);
  ctx.closePath();
  ctx.fill();

  // Gallery deck
  ctx.fillStyle = "#22303f";
  ctx.fillRect(baseX - 20, topY + 22, 40, 6);

  // Lantern room glow
  ctx.fillStyle = "#ffe58f";
  ctx.fillRect(baseX - 11, topY + 4, 22, 18);

  // Roof dome
  ctx.fillStyle = "#22303f";
  ctx.beginPath();
  ctx.moveTo(baseX - 15, topY + 4);
  ctx.lineTo(baseX, topY - 12);
  ctx.lineTo(baseX + 15, topY + 4);
  ctx.closePath();
  ctx.fill();
}

function drawTitle() {
  ctx.textAlign = "center";

  ctx.fillStyle = "#f4f7fb";
  ctx.font = "bold 52px Georgia, serif";
  ctx.fillText("THE LIGHTHOUSE", WIDTH * 0.56, HEIGHT * 0.42);

  ctx.fillStyle = "#b8cbe0";
  ctx.font = "20px Georgia, serif";
  ctx.fillText("Press Enter or Click to Begin", WIDTH * 0.56, HEIGHT * 0.51);
}

function renderTitleScreen() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  drawSky();
  drawSea();
  drawLighthouse();
  drawTitle();
}

renderTitleScreen();
