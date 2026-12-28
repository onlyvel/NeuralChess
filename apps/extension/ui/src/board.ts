import "./styles.css";
import { ChessCore, type ChessSquare, type PieceAtSquare } from "../../../../engine/core/src/index.js";
import { decideNeuralMove } from "../../../../engine/neural/src/agent.js";
import { getPersonalityProfile, type ChessPersonality } from "../../../../engine/human-model/src/index.js";
import { NeuralInferenceClient } from "../../../../runtime/src/client.js";
import { validateModelManifest, type NeuralModelManifest } from "../../../../runtime/src/model-manifest.js";

type ExtensionRuntime = { getURL(path: string): string };
type ExtensionGlobals = typeof globalThis & {
  chrome?: { runtime?: ExtensionRuntime };
  browser?: { runtime?: ExtensionRuntime };
};

const boardElement = document.querySelector<HTMLElement>("#chessboard");
const statusElement = document.querySelector<HTMLElement>("#game-status");
const detailElement = document.querySelector<HTMLElement>("#game-detail");
const whiteClockElement = document.querySelector<HTMLElement>("#white-clock");
const blackClockElement = document.querySelector<HTMLElement>("#black-clock");
const timeControl = document.querySelector<HTMLSelectElement>("#time-control");
const customTime = document.querySelector<HTMLElement>("#custom-time");
const customMinutes = document.querySelector<HTMLInputElement>("#custom-minutes");
const customIncrement = document.querySelector<HTMLInputElement>("#custom-increment");
const newGameButton = document.querySelector<HTMLButtonElement>("#new-game");
const engineButton = document.querySelector<HTMLButtonElement>("#engine-toggle");
const autopilotButton = document.querySelector<HTMLButtonElement>("#autopilot-float");
const autopilotSideSelect = document.querySelector<HTMLSelectElement>("#autopilot-side");
const personalitySelect = document.querySelector<HTMLSelectElement>("#personality-select");
const engineTitle = document.querySelector<HTMLElement>("#engine-title");
const engineDetail = document.querySelector<HTMLElement>("#engine-detail");
const engineChip = document.querySelector<HTMLElement>("#engine-chip");
const threatList = document.querySelector<HTMLElement>("#threat-list");
const glyphs: Record<string, string> = { wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙", bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟" };

let core = new ChessCore();
let selected: ChessSquare | null = null;
let analysisMove: { from: ChessSquare; to: ChessSquare } | null = null;
let started = false;
let finished = false;
let incrementSeconds = 0;
let whiteMs = 600000;
let blackMs = 600000;
let lastTick = Date.now();
let inference: NeuralInferenceClient | null = null;
let modelManifest: NeuralModelManifest | null = null;
let autopilotEnabled = false;
let autopilotSide: "w" | "b" = "b";
let personality: ChessPersonality = "balanced";
let aiThinking = false;
let aiError: string | null = null;
let gameEpoch = 0;

function extensionUrl(path: string): string {
  const globals = globalThis as ExtensionGlobals;
  const runtime = globals.chrome?.runtime ?? globals.browser?.runtime;
  return runtime ? runtime.getURL(path) : new URL(path, window.location.href).toString();
}

function selectedTime() {
  const preset = timeControl?.value ?? "rapid";
  if (preset === "bullet") return { baseMs: 60000, increment: 0 };
  if (preset === "blitz") return { baseMs: 180000, increment: 2 };
  if (preset === "custom") return {
    baseMs: Math.min(180, Math.max(1, Number(customMinutes?.value) || 10)) * 60000,
    increment: Math.min(60, Math.max(0, Number(customIncrement?.value) || 0))
  };
  return { baseMs: 600000, increment: 0 };
}
function formatClock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function renderClocks() {
  if (whiteClockElement) whiteClockElement.textContent = formatClock(whiteMs);
  if (blackClockElement) blackClockElement.textContent = formatClock(blackMs);
}
function renderEngine() {
  if (engineTitle) engineTitle.textContent = aiThinking ? `Autopilot is playing ${autopilotSide === "w" ? "White" : "Black"}` : autopilotEnabled ? `Autopilot · ${personality} · ${autopilotSide === "w" ? "White" : "Black"}` : inference ? "Model loaded" : "Model unavailable";
  if (engineDetail) engineDetail.textContent = aiError ?? (aiThinking
    ? `Running ${inference?.backend.toUpperCase() ?? "ONNX"} inference.`
    : inference
      ? `Model ${modelManifest?.modelVersion ?? inference.modelVersion} · ${inference.backend.toUpperCase()} backend`
      : "The packaged ONNX model could not be loaded.");
  if (engineButton) {
    engineButton.disabled = !inference;
    engineButton.textContent = autopilotEnabled ? "Turn Autopilot off" : "Turn Autopilot on";
  }
  if (engineChip) engineChip.textContent = autopilotEnabled ? `AUTOPILOT · ${autopilotSide === "w" ? "WHITE" : "BLACK"}` : inference ? "NEURAL MODEL READY" : "NEURAL MODEL UNAVAILABLE";
  if (autopilotSideSelect) autopilotSideSelect.disabled = aiThinking;
  if (autopilotButton) {
    autopilotButton.disabled = !inference;
    autopilotButton.classList.toggle("is-active", autopilotEnabled);
    autopilotButton.textContent = autopilotEnabled ? "AUTO: ON" : "AUTO: OFF";
    autopilotButton.setAttribute("aria-pressed", String(autopilotEnabled));
  }
}
function renderStatus() {
  const state = core.status;
  if (state.checkmate) {
    if (statusElement) statusElement.textContent = `${state.winner === "w" ? "White" : "Black"} wins`;
    if (detailElement) detailElement.textContent = "Checkmate.";
    finished = true;
  } else if (state.stalemate || state.draw) {
    if (statusElement) statusElement.textContent = "Game drawn";
    if (detailElement) detailElement.textContent = state.drawReason ?? "Draw.";
    finished = true;
  } else {
    if (statusElement) statusElement.textContent = `${state.turn === "w" ? "White" : "Black"} to move`;
    if (detailElement) detailElement.textContent = aiThinking
      ? "Neural policy is selecting a legal move."
      : state.inCheck ? "Check." : "Choose a square to see legal moves.";
  }
}
function squareName(row: number, file: number): ChessSquare {
  return `${String.fromCharCode(97 + file)}${8 - row}` as ChessSquare;
}
function pieceLabel(piece: PieceAtSquare): string {
  const names: Record<string, string> = { p: "Pawn", n: "Knight", b: "Bishop", r: "Rook", q: "Queen", k: "King" };
  return names[piece.type] ?? "Piece";
}
function renderThreats() {
  if (!threatList) return;
  const side = core.turn;
  const enemy = side === "w" ? "b" : "w";
  const threatened: string[] = [];
  const targets: string[] = [];
  const board = core.board;
  for (let row = 0; row < 8; row += 1) {
    for (let file = 0; file < 8; file += 1) {
      const piece = board[row]?.[file] ?? null;
      if (!piece) continue;
      const square = squareName(row, file);
      if (piece.color === side && core.isSquareAttacked(square, enemy)) {
        const defended = core.isSquareAttacked(square, side);
        threatened.push(`${pieceLabel(piece)} on ${square} · ${defended ? "defended" : "no friendly defender detected"}`);
      } else if (piece.color === enemy && core.isSquareAttacked(square, side)) {
        targets.push(`${pieceLabel(piece)} on ${square}`);
      }
    }
  }
  const sections: string[] = [];
  if (core.status.inCheck) sections.push(`<strong class="threat-check">CHECK</strong><span>Your king is under attack.</span>`);
  if (threatened.length) sections.push(`<strong>Pieces under attack</strong><span>${threatened.slice(0, 4).join(" · ")}</span>`);
  if (targets.length) sections.push(`<strong>Attacked enemy pieces</strong><span>${targets.slice(0, 4).join(" · ")}</span>`);
  threatList.replaceChildren();
  if (!sections.length) {
    const quiet = document.createElement("p");
    quiet.className = "muted";
    quiet.textContent = "No direct piece attacks detected for the side to move.";
    threatList.append(quiet);
    return;
  }
  for (let index = 0; index < sections.length; index += 1) {
    const block = document.createElement("div");
    block.className = "threat-item";
    const [heading, detail] = sections[index].split("<span>");
    const title = document.createElement("strong");
    title.textContent = heading.replace(/<[^>]*>/g, "");
    if (heading.includes("threat-check")) title.classList.add("threat-check");
    const description = document.createElement("span");
    description.textContent = detail.replace("</span>", "");
    block.append(title, description);
    threatList.append(block);
  }
}
function renderBoard() {
  if (!boardElement) return;
  boardElement.replaceChildren();
  const board = core.board;
  const targets = new Set(selected ? core.legalMoves(selected).map((move) => move.to) : []);
  for (let row = 0; row < 8; row += 1) {
    for (let file = 0; file < 8; file += 1) {
      const square = squareName(row, file);
      const piece = board[row]?.[file] ?? null;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `square ${(row + file) % 2 === 0 ? "light" : "dark"}`;
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", `${square}${piece ? `, ${piece.color === "w" ? "white" : "black"} ${piece.type}` : ""}`);
      button.disabled = aiThinking || (autopilotEnabled && core.turn === autopilotSide);
      if (selected === square) button.classList.add("selected");
      if (targets.has(square)) button.classList.add("legal-target");
      if (piece) {
        const span = document.createElement("span");
        span.className = `piece ${piece.color === "w" ? "piece-white" : "piece-black"}`;
        span.textContent = glyphs[piece.color + piece.type];
        button.append(span);
      }
      if (file === 0) {
        const coordinate = document.createElement("small");
        coordinate.className = "coordinate rank";
        coordinate.textContent = String(8 - row);
        button.append(coordinate);
      }
      if (row === 7) {
        const coordinate = document.createElement("small");
        coordinate.className = "coordinate file";
        coordinate.textContent = String.fromCharCode(97 + file);
        button.append(coordinate);
      }
      button.addEventListener("click", () => handleSquare(square, piece));
      boardElement.append(button);
    }
  }
  if (analysisMove) {
    const svgNs = "http://www.w3.org/2000/svg";
    const overlay = document.createElementNS(svgNs, "svg");
    overlay.setAttribute("class", "move-arrow-overlay");
    overlay.setAttribute("viewBox", "0 0 800 800");
    overlay.setAttribute("aria-hidden", "true");
    const defs = document.createElementNS(svgNs, "defs");
    const marker = document.createElementNS(svgNs, "marker");
    marker.setAttribute("id", "neural-arrow-head");
    marker.setAttribute("markerWidth", "7");
    marker.setAttribute("markerHeight", "7");
    marker.setAttribute("refX", "5.5");
    marker.setAttribute("refY", "3.5");
    marker.setAttribute("orient", "auto");
    const head = document.createElementNS(svgNs, "path");
    head.setAttribute("d", "M0,0 L7,3.5 L0,7 Z");
    head.setAttribute("fill", "#f2a64b");
    marker.append(head);
    defs.append(marker);
    overlay.append(defs);
    const squarePoint = (name: ChessSquare) => ({
      x: (name.charCodeAt(0) - 97) * 100 + 50,
      y: (8 - Number(name[1])) * 100 + 50
    });
    const from = squarePoint(analysisMove.from);
    const to = squarePoint(analysisMove.to);
    const line = document.createElementNS(svgNs, "line");
    line.setAttribute("x1", String(from.x));
    line.setAttribute("y1", String(from.y));
    line.setAttribute("x2", String(to.x));
    line.setAttribute("y2", String(to.y));
    line.setAttribute("class", "neural-move-arrow");
    line.setAttribute("marker-end", "url(#neural-arrow-head)");
    overlay.append(line);
    boardElement.append(overlay);
  }
  renderStatus();
  renderThreats();
  renderClocks();
  renderEngine();
}
async function analyzePosition() {
  if (!inference || aiThinking || finished) return;
  const epoch = gameEpoch;
  const fen = core.fen;
  try {
    const analysis = await decideNeuralMove(core, inference);
    if (epoch !== gameEpoch || fen !== core.fen || aiThinking || finished) return;
    analysisMove = { from: analysis.bestMove.from, to: analysis.bestMove.to };
    renderBoard();
  } catch (error) {
    if (epoch === gameEpoch) {
      aiError = error instanceof Error ? error.message : "Neural analysis failed.";
      renderEngine();
    }
  }
}
async function runNeuralTurn() {
  if (!autopilotEnabled || !inference || aiThinking || finished || core.turn !== autopilotSide) return;
  const turnEpoch = gameEpoch;
  aiThinking = true;
  aiError = null;
  selected = null;
  renderBoard();
  try {
    const decision = await decideNeuralMove(core, inference, getPersonalityProfile(personality));
    if (turnEpoch !== gameEpoch || finished || !autopilotEnabled || core.turn !== autopilotSide) return;
    analysisMove = null;
    core.play({
      from: decision.move.from,
      to: decision.move.to,
      ...(decision.move.promotion ? { promotion: decision.move.promotion as "q" | "r" | "b" | "n" } : {})
    });
    if (autopilotSide === "w") whiteMs += incrementSeconds * 1000;
    else blackMs += incrementSeconds * 1000;
    lastTick = Date.now();
  } catch (error) {
    if (turnEpoch === gameEpoch) {
      aiError = error instanceof Error ? error.message : "Neural inference failed.";
      autopilotEnabled = false;
    }
  } finally {
    if (turnEpoch === gameEpoch) {
      aiThinking = false;
      renderBoard();
      if (!finished) void analyzePosition();
    }
  }
}
function handleSquare(square: ChessSquare, piece: PieceAtSquare | null) {
  if (finished || aiThinking || (autopilotEnabled && core.turn === autopilotSide)) return;
  if (selected) {
    const options = core.legalMoves(selected).filter((move) => move.to === square);
    if (options.length) {
      const move = options.find((candidate) => candidate.promotion === "q") ?? options[0];
      core.play({
        from: move.from,
        to: move.to,
        ...(move.promotion ? { promotion: move.promotion as "q" | "r" | "b" | "n" } : {})
      });
      if (started) {
        if (core.turn === "b") whiteMs += incrementSeconds * 1000;
        else blackMs += incrementSeconds * 1000;
      } else started = true;
      selected = null;
      analysisMove = null;
      lastTick = Date.now();
      renderBoard();
      if (autopilotEnabled && core.turn === autopilotSide && !core.status.gameOver) void runNeuralTurn();
      else void analyzePosition();
      return;
    }
  }
  selected = piece && piece.color === core.turn ? square : null;
  renderBoard();
}
function resetGame() {
  gameEpoch += 1;
  core = new ChessCore();
  selected = null;
  started = false;
  finished = false;
  aiThinking = false;
  aiError = null;
  const time = selectedTime();
  whiteMs = time.baseMs;
  blackMs = time.baseMs;
  incrementSeconds = time.increment;
  lastTick = Date.now();
  analysisMove = null;
  renderBoard();
  if (autopilotEnabled && autopilotSide === "w") void runNeuralTurn();
  else void analyzePosition();
}
async function loadNeuralModel() {
  try {
    const manifestResponse = await fetch(extensionUrl("models/manifest.json"));
    if (!manifestResponse.ok) throw new Error(`Model manifest request failed (${manifestResponse.status}).`);
    modelManifest = validateModelManifest(await manifestResponse.json());
    if (modelManifest.status !== "ready" || !modelManifest.modelUrl || !modelManifest.sha256) {
      throw new Error("No trained model is registered.");
    }
    const modelUrl = extensionUrl(modelManifest.modelUrl);
    const modelResponse = await fetch(modelUrl);
    if (!modelResponse.ok) throw new Error(`ONNX model request failed (${modelResponse.status}).`);
    const modelBytes = await modelResponse.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", modelBytes);
    const checksum = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (checksum !== modelManifest.sha256.toLowerCase()) throw new Error("ONNX model checksum does not match its manifest.");
    const workerUrl = extensionUrl("inference-worker.js");
    inference = await NeuralInferenceClient.load(workerUrl, modelUrl, modelManifest.modelVersion, new Uint8Array(modelBytes));
  } catch (error) {
    aiError = error instanceof Error ? error.message : "Unable to initialize neural inference.";
  }
  renderBoard();
  if (inference) void analyzePosition();
}
timeControl?.addEventListener("change", () => {
  if (customTime) customTime.hidden = timeControl.value !== "custom";
  resetGame();
});
customMinutes?.addEventListener("change", resetGame);
customIncrement?.addEventListener("change", resetGame);
newGameButton?.addEventListener("click", resetGame);
function toggleAutopilot() {
  if (!inference) return;
  autopilotEnabled = !autopilotEnabled;
  aiError = null;
  renderBoard();
  if (autopilotEnabled && core.turn === autopilotSide) void runNeuralTurn();
}
engineButton?.addEventListener("click", toggleAutopilot);
autopilotButton?.addEventListener("click", toggleAutopilot);
personalitySelect?.addEventListener("change", () => {
  const value = personalitySelect.value;
  personality = value === "aggressive" || value === "positional" || value === "creative" || value === "tactical" ? value : "balanced";
  aiError = null;
  renderBoard();
});
autopilotSideSelect?.addEventListener("change", () => {
  autopilotSide = autopilotSideSelect.value === "w" ? "w" : "b";
  aiError = null;
  renderBoard();
  if (autopilotEnabled && core.turn === autopilotSide) void runNeuralTurn();
});
window.setInterval(() => {
  const now = Date.now();
  const elapsed = now - lastTick;
  lastTick = now;
  if (!started || finished || elapsed <= 0) return;
  if (core.turn === "w") {
    whiteMs = Math.max(0, whiteMs - elapsed);
    if (whiteMs === 0) {
      finished = true;
      autopilotEnabled = false;
      if (statusElement) statusElement.textContent = "Black wins on time";
      if (detailElement) detailElement.textContent = "White's clock expired.";
    }
  } else {
    blackMs = Math.max(0, blackMs - elapsed);
    if (blackMs === 0) {
      finished = true;
      if (statusElement) statusElement.textContent = "White wins on time";
      if (detailElement) detailElement.textContent = "Black's clock expired.";
      autopilotEnabled = false;
    }
  }
  renderClocks();
  renderEngine();
}, 250);
if (customTime) customTime.hidden = true;
resetGame();
void loadNeuralModel();
