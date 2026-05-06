const COLS = 10;
const ROWS = 20;
const CELL = 30;
const NEXT_CELL = 24;

const COLORS = {
  I: "#22d3ee",
  J: "#2563eb",
  L: "#f97316",
  O: "#facc15",
  S: "#22c55e",
  T: "#a855f7",
  Z: "#ef4444",
};

const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
};

const boardCanvas = document.getElementById("board");
const boardCtx = boardCanvas.getContext("2d");
const nextCanvas = document.getElementById("next");
const nextCtx = nextCanvas.getContext("2d");
const overlay = document.getElementById("overlay");
const startButton = document.getElementById("startButton");
const scoreEl = document.getElementById("score");
const linesEl = document.getElementById("lines");
const levelEl = document.getElementById("level");

let board;
let current;
let nextPiece;
let score;
let lines;
let level;
let dropCounter;
let dropInterval;
let lastTime;
let running;
let paused;
let animationId;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function randomPiece() {
  const types = Object.keys(SHAPES);
  const type = types[Math.floor(Math.random() * types.length)];
  const matrix = SHAPES[type].map((row) => [...row]);
  return {
    type,
    matrix,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: -1,
  };
}

function rotate(matrix) {
  return matrix[0].map((_, index) => matrix.map((row) => row[index]).reverse());
}

function collides(piece, offsetX = 0, offsetY = 0, testMatrix = piece.matrix) {
  for (let y = 0; y < testMatrix.length; y += 1) {
    for (let x = 0; x < testMatrix[y].length; x += 1) {
      if (!testMatrix[y][x]) continue;
      const boardX = piece.x + x + offsetX;
      const boardY = piece.y + y + offsetY;
      if (boardX < 0 || boardX >= COLS || boardY >= ROWS) return true;
      if (boardY >= 0 && board[boardY][boardX]) return true;
    }
  }
  return false;
}

function mergePiece() {
  current.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return;
      const boardY = current.y + y;
      const boardX = current.x + x;
      if (boardY >= 0) board[boardY][boardX] = current.type;
    });
  });
}

function clearLines() {
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every(Boolean)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(null));
      cleared += 1;
      y += 1;
    }
  }

  if (!cleared) return;
  const points = [0, 100, 300, 500, 800][cleared] * level;
  score += points;
  lines += cleared;
  level = Math.floor(lines / 10) + 1;
  dropInterval = Math.max(120, 820 - (level - 1) * 70);
  updateStats();
}

function spawnPiece() {
  current = nextPiece || randomPiece();
  current.x = Math.floor((COLS - current.matrix[0].length) / 2);
  current.y = -1;
  nextPiece = randomPiece();
  drawNext();

  if (collides(current, 0, 1)) {
    gameOver();
  }
}

function softDrop() {
  if (!running || paused) return;
  if (!collides(current, 0, 1)) {
    current.y += 1;
  } else {
    mergePiece();
    clearLines();
    spawnPiece();
  }
  dropCounter = 0;
}

function hardDrop() {
  if (!running || paused) return;
  let distance = 0;
  while (!collides(current, 0, 1)) {
    current.y += 1;
    distance += 1;
  }
  score += distance * 2;
  updateStats();
  softDrop();
}

function movePiece(direction) {
  if (!running || paused) return;
  if (!collides(current, direction, 0)) current.x += direction;
}

function rotatePiece() {
  if (!running || paused || current.type === "O") return;
  const rotated = rotate(current.matrix);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collides(current, kick, 0, rotated)) {
      current.x += kick;
      current.matrix = rotated;
      return;
    }
  }
}

function updateStats() {
  scoreEl.textContent = score;
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawCell(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x * size, y * size, size, size);
  ctx.fillStyle = "rgba(255,255,255,0.24)";
  ctx.fillRect(x * size + 2, y * size + 2, size - 4, 4);
  ctx.strokeStyle = "rgba(17,24,39,0.38)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x * size + 1, y * size + 1, size - 2, size - 2);
}

function drawBoard() {
  boardCtx.fillStyle = "#111827";
  boardCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

  boardCtx.strokeStyle = "rgba(255,255,255,0.06)";
  boardCtx.lineWidth = 1;
  for (let x = 1; x < COLS; x += 1) {
    boardCtx.beginPath();
    boardCtx.moveTo(x * CELL, 0);
    boardCtx.lineTo(x * CELL, ROWS * CELL);
    boardCtx.stroke();
  }
  for (let y = 1; y < ROWS; y += 1) {
    boardCtx.beginPath();
    boardCtx.moveTo(0, y * CELL);
    boardCtx.lineTo(COLS * CELL, y * CELL);
    boardCtx.stroke();
  }

  board.forEach((row, y) => {
    row.forEach((type, x) => {
      if (type) drawCell(boardCtx, x, y, CELL, COLORS[type]);
    });
  });

  current.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return;
      const drawY = current.y + y;
      if (drawY >= 0) drawCell(boardCtx, current.x + x, drawY, CELL, COLORS[current.type]);
    });
  });
}

function drawNext() {
  nextCtx.fillStyle = "#111827";
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

  const matrix = nextPiece.matrix;
  const offsetX = Math.floor((nextCanvas.width / NEXT_CELL - matrix[0].length) / 2);
  const offsetY = Math.floor((nextCanvas.height / NEXT_CELL - matrix.length) / 2);
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) drawCell(nextCtx, offsetX + x, offsetY + y, NEXT_CELL, COLORS[nextPiece.type]);
    });
  });
}

function update(time = 0) {
  if (!running) return;
  const delta = time - lastTime;
  lastTime = time;

  if (!paused) {
    dropCounter += delta;
    if (dropCounter > dropInterval) softDrop();
    drawBoard();
  }

  animationId = requestAnimationFrame(update);
}

function startGame() {
  cancelAnimationFrame(animationId);
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  dropCounter = 0;
  dropInterval = 820;
  lastTime = 0;
  running = true;
  paused = false;
  nextPiece = randomPiece();
  spawnPiece();
  updateStats();
  overlay.classList.add("hidden");
  update();
}

function gameOver() {
  running = false;
  cancelAnimationFrame(animationId);
  overlay.querySelector("h1").textContent = "遊戲結束";
  overlay.querySelector("p").textContent = `分數 ${score}，按開始再玩一次。`;
  startButton.textContent = "重新開始";
  overlay.classList.remove("hidden");
}

function togglePause() {
  if (!running) return;
  paused = !paused;
  overlay.querySelector("h1").textContent = "暫停";
  overlay.querySelector("p").textContent = "按 P 繼續。";
  startButton.textContent = "繼續";
  overlay.classList.toggle("hidden", !paused);
}

function handleKey(event) {
  const key = event.key;
  if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", " "].includes(key)) {
    event.preventDefault();
  }

  if (key === " " && !running) {
    startGame();
    return;
  }

  if (key === "p" || key === "P") {
    togglePause();
    return;
  }

  if (key === "ArrowLeft") movePiece(-1);
  if (key === "ArrowRight") movePiece(1);
  if (key === "ArrowDown") softDrop();
  if (key === "ArrowUp") rotatePiece();
  if (key === " ") hardDrop();
}

startButton.addEventListener("click", () => {
  if (paused) {
    togglePause();
  } else {
    startGame();
  }
});

document.getElementById("leftButton").addEventListener("click", () => movePiece(-1));
document.getElementById("rightButton").addEventListener("click", () => movePiece(1));
document.getElementById("rotateButton").addEventListener("click", rotatePiece);
document.getElementById("dropButton").addEventListener("click", hardDrop);
document.addEventListener("keydown", handleKey);

board = createBoard();
current = randomPiece();
nextPiece = randomPiece();
score = 0;
lines = 0;
level = 1;
drawBoard();
drawNext();
updateStats();
