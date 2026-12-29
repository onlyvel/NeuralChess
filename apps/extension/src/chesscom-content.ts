import { ChessCore, type ChessSquare } from "../../../engine/core/src/index.js";
import { decideNeuralMove } from "../../../engine/neural/src/agent.js";
import { NeuralInferenceClient } from "../../../runtime/src/client.js";
import { validateModelManifest, type NeuralModelManifest } from "../../../runtime/src/model-manifest.js";
import { buildChessComSnapshotFen, parseChessComPieceClass, parseChessComSideToMove } from "./chesscom-position.js";

type RuntimeApi = { getURL(path: string): string };
type ExtensionGlobal = typeof globalThis & {
  browser?: { runtime?: RuntimeApi };
  chrome?: { runtime?: RuntimeApi };
};

const ROOT_ID = "neuralchess-chesscom-root";
const PIECE_LABELS: Record<string, string> = { p: "Pawn", n: "Knight", b: "Bishop", r: "Rook", q: "Queen", k: "King" };

let inference: NeuralInferenceClient | null = null;
let modelManifest: NeuralModelManifest | null = null;
let activeBoard: HTMLElement | null = null;
let observer: MutationObserver | null = null;
let currentArrow: SVGSVGElement | null = null;
let currentArrowMove: { board: HTMLElement; from: ChessSquare; to: ChessSquare } | null = null;
let analyzing = false;
let lastFen = "";
let panelStatus: HTMLElement | null = null;
let panelResult: HTMLElement | null = null;
let analyzeButton: HTMLButtonElement | null = null;
let panel: HTMLElement | null = null;
let lastMoveText = "";

function runtimeUrl(path: string): string {
  const globals = globalThis as ExtensionGlobal;
  const runtime = globals.browser?.runtime ?? globals.chrome?.runtime;
  if (!runtime) throw new Error("Firefox extension runtime is unavailable.");
  return runtime.getURL(path);
}

function boardCandidates(): HTMLElement[] {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(
    "wc-chess-board, chess-board, .board"
  )).filter((node) => node.querySelector(".piece"));
  return candidates.sort((a, b) => {
    const priority = (node: HTMLElement) =>
      node.matches("wc-chess-board") ? 0 : node.matches("chess-board") ? 1 : 2;
    const priorityDifference = priority(a) - priority(b);
    if (priorityDifference !== 0) return priorityDifference;
    const aspectDifference = (node: HTMLElement) => {
      const rect = node.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 ? Math.abs(rect.width / rect.height - 1) : 2;
    };
    return aspectDifference(a) - aspectDifference(b);
  });
}

function classText(element: Element): string {
  return typeof element.className === "string"
    ? element.className
    : element.getAttribute("class") ?? "";
}

function readPosition(board: HTMLElement): { fen: string; core: ChessCore; limitation: string } {
  const fenCandidates = [
    board.getAttribute("fen"),
    board.getAttribute("data-fen"),
    board.getAttribute("position"),
    board.getAttribute("data-position"),
    document.querySelector<HTMLElement>("[data-fen]")?.dataset.fen
  ];
  for (const suppliedFen of fenCandidates) {
    if (!suppliedFen || suppliedFen.split(" ").length < 4) continue;
    try {
      const core = new ChessCore(suppliedFen);
      return { fen: core.fen, core, limitation: "" };
    } catch {
      // Ignore unrelated or stale page attributes and use the visible board snapshot.
    }
  }

  const pieces = Array.from(board.querySelectorAll<HTMLElement>(".piece"))
    .map((piece) => parseChessComPieceClass(classText(piece)))
    .filter((piece) => piece !== null);
  if (pieces.length < 2) throw new Error("Could not read the pieces from the Chess.com board.");

  const turn = readSideToMove(board);
  if (!turn) throw new Error("Cannot identify whose turn it is. Wait for the active clock indicator, then try again.");
  const fen = buildChessComSnapshotFen(pieces, turn);
  const core = new ChessCore(fen);
  return {
    fen: core.fen,
    core,
    limitation: "Board snapshot mode: castling and en-passant rights are not available unless Chess.com exposes its full FEN."
  };
}

function readSideToMove(board: HTMLElement): "w" | "b" | null {
  const explicitValues = [
    board.getAttribute("turn"),
    board.getAttribute("data-turn"),
    board.getAttribute("data-side-to-move"),
    board.dataset.turn,
    board.dataset.sideToMove,
    document.querySelector<HTMLElement>("[data-turn]")?.dataset.turn,
    document.querySelector<HTMLElement>("[data-side-to-move]")?.dataset.sideToMove
  ];
  for (const value of explicitValues) {
    const side = parseChessComSideToMove(value);
    if (side) return side;
  }

  const active = Array.from(document.querySelectorAll<HTMLElement>(
    ".clock-player-turn, .clock-component.clock-player-turn, [class*='clock-player-turn']"
  ));
  for (const clock of active) {
    const own = parseChessComSideToMove(
      classText(clock) + " " + clock.getAttribute("data-color") + " " + clock.getAttribute("aria-label")
    );
    if (own) return own;
    const parent = clock.parentElement;
    const parentSide = parseChessComSideToMove(
      (parent ? classText(parent) : "") + " " + parent?.getAttribute("data-color")
    );
    if (parentSide) return parentSide;
  }
  return null;
}

function ensurePanel(): void {
  if (document.getElementById(ROOT_ID)) return;
  const host = document.createElement("div");
  host.id = ROOT_ID;
  host.style.cssText = "all:initial;position:fixed;right:calc(12px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147483647;font-family:Inter,system-ui,sans-serif;color:#f4f4f4;max-width:calc(100vw - 24px);";
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `
    :host{all:initial}
    *{box-sizing:border-box}
    .launcher{border:1px solid #81582e;border-radius:999px;background:#211b14;color:#f4f4f4;padding:12px 16px;font:800 12px Inter,system-ui,sans-serif;letter-spacing:.03em;box-shadow:0 6px 24px #0008;cursor:pointer}
    .launcher b{color:#efa94f}
    .panel{display:none;width:280px;max-width:calc(100vw - 24px);margin-bottom:10px;padding:15px;border:1px solid #54412b;border-radius:14px;background:#17191d;box-shadow:0 12px 38px #000a}
    .panel.open{display:block}
    .top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
    .brand{font-size:13px;font-weight:850;letter-spacing:.02em}.brand span{color:#efa94f}
    .close{border:0;background:transparent;color:#9ca3af;font-size:20px;cursor:pointer}
    .status{color:#c4c8ce;font-size:11px;line-height:1.55;margin:8px 0}
    .result{padding:10px;border-radius:9px;background:#25211b;color:#f0c58f;font-size:12px;line-height:1.5;white-space:pre-line}
    .action{width:100%;border:0;border-radius:8px;background:#e99a3c;color:#1b140d;padding:10px;font:800 11px Inter,system-ui,sans-serif;cursor:pointer}
    .action:disabled{opacity:.5;cursor:wait}
    .hint{margin:9px 0 0;color:#858b94;font-size:10px;line-height:1.5}
  `;
  panel = document.createElement("section");
  panel.className = "panel";
  panel.innerHTML = `
    <div class="top"><div class="brand"><span>N</span> NeuralChess</div><button class="close" type="button" aria-label="Close">×</button></div>
    <div class="status" data-status>Neural model is loading…</div>
    <button class="action" type="button" data-analyze>Analyze position</button>
    <div class="result" data-result hidden></div>
    <p class="hint">Analysis overlay only. Use the standalone NeuralChess board for Autopilot and practice games.</p>
  `;
  const launcher = document.createElement("button");
  launcher.className = "launcher";
  launcher.type = "button";
  launcher.innerHTML = "<b>N</b> NeuralChess";
  shadow.append(style, panel, launcher);
  document.documentElement.append(host);
  panelStatus = panel.querySelector("[data-status]");
  panelResult = panel.querySelector("[data-result]");
  analyzeButton = panel.querySelector("[data-analyze]");
  if (analyzeButton) analyzeButton.disabled = true;
  launcher.addEventListener("click", () => panel?.classList.toggle("open"));
  panel.querySelector(".close")?.addEventListener("click", () => panel?.classList.remove("open"));
  analyzeButton?.addEventListener("click", () => void analyzeCurrentPosition());
}

function clearArrow(): void {
  currentArrow?.remove();
  currentArrow = null;
  currentArrowMove = null;
}

function renderArrow(board: HTMLElement, from: ChessSquare, to: ChessSquare): void {
  clearArrow();
  const rect = board.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const flipped = /flipped/.test(classText(board)) || /flipped/.test(classText(board.parentElement ?? board));
  const point = (square: ChessSquare) => {
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]) - 1;
    return {
      x: ((flipped ? 7 - file : file) + 0.5) * rect.width / 8,
      y: ((flipped ? rank : 7 - rank) + 0.5) * rect.height / 8
    };
  };
  const start = point(from);
  const end = point(to);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 800 800");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.style.cssText = "position:fixed;pointer-events:none;z-index:2147483000;left:" + rect.left + "px;top:" + rect.top + "px;width:" + rect.width + "px;height:" + rect.height + "px;overflow:visible;";
  const defs = document.createElementNS(svg.namespaceURI, "defs");
  const marker = document.createElementNS(svg.namespaceURI, "marker");
  marker.setAttribute("id", "nc-arrow-head");
  marker.setAttribute("markerWidth", "8");
  marker.setAttribute("markerHeight", "8");
  marker.setAttribute("refX", "6");
  marker.setAttribute("refY", "4");
  marker.setAttribute("orient", "auto");
  const head = document.createElementNS(svg.namespaceURI, "path");
  head.setAttribute("d", "M0 0 L8 4 L0 8 Z");
  head.setAttribute("fill", "#f2a64b");
  marker.append(head);
  defs.append(marker);
  const line = document.createElementNS(svg.namespaceURI, "line");
  line.setAttribute("x1", String(start.x / rect.width * 800));
  line.setAttribute("y1", String(start.y / rect.height * 800));
  line.setAttribute("x2", String(end.x / rect.width * 800));
  line.setAttribute("y2", String(end.y / rect.height * 800));
  line.setAttribute("stroke", "#f2a64b");
  line.setAttribute("stroke-width", "13");
  line.setAttribute("stroke-linecap", "round");
  line.setAttribute("opacity", ".9");
  line.setAttribute("marker-end", "url(#nc-arrow-head)");
  svg.append(defs, line);
  document.documentElement.append(svg);
  currentArrow = svg;
  currentArrowMove = { board, from, to };
}

function refreshArrow(): void {
  if (!currentArrowMove || currentArrowMove.board !== activeBoard) return;
  const move = currentArrowMove;
  renderArrow(move.board, move.from, move.to);
}

function renderThreatSummary(core: ChessCore): string {
  const side = core.turn;
  const enemy = side === "w" ? "b" : "w";
  const attacked: string[] = [];
  const board = core.board;
  for (let row = 0; row < 8; row += 1) {
    for (let file = 0; file < 8; file += 1) {
      const piece = board[row]?.[file];
      if (!piece || piece.color !== side) continue;
      const square = (String.fromCharCode(97 + file) + (8 - row)) as ChessSquare;
      if (core.isSquareAttacked(square, enemy)) {
        attacked.push(PIECE_LABELS[piece.type] + " " + square);
      }
    }
  }
  const check = core.status.inCheck ? "King is in check. " : "";
  return check + (attacked.length ? "Friendly pieces under attack: " + attacked.slice(0, 4).join(", ") : "No direct attacks on friendly pieces detected.");
}

async function analyzeCurrentPosition(): Promise<void> {
  if (!inference || !activeBoard || analyzing) return;
  analyzing = true;
  const boardAtStart = activeBoard;
  if (analyzeButton) analyzeButton.disabled = true;
  if (panelStatus) panelStatus.textContent = "Reading board and running neural inference…";
  if (panelResult) panelResult.hidden = true;
  try {
    const position = readPosition(boardAtStart);
    const decision = await decideNeuralMove(position.core, inference);
    if (activeBoard !== boardAtStart || readPosition(boardAtStart).fen !== position.fen) {
      if (panelStatus) panelStatus.textContent = "The board changed during analysis. Run analysis again.";
      return;
    }
    renderArrow(boardAtStart, decision.bestMove.from, decision.bestMove.to);
    if (panelResult) {
      panelResult.hidden = false;
      panelResult.textContent =
        "Best move: " + decision.bestMove.san + "\n" +
        "Top-move probability: " + Math.round(decision.confidence * 100) + "%\n" +
        "Position value: " + decision.value.toFixed(3) + "\n" +
        renderThreatSummary(position.core);
    }
    if (panelStatus) panelStatus.textContent = "Analysis complete · " + inference.backend.toUpperCase() + (position.limitation ? "\n" + position.limitation : "");
  } catch (error) {
    clearArrow();
    if (panelStatus) panelStatus.textContent = error instanceof Error ? error.message : "Could not analyze this position.";
  } finally {
    analyzing = false;
    if (analyzeButton) analyzeButton.disabled = !inference || !activeBoard;
  }
}

async function loadModel(): Promise<void> {
  try {
    if (panelStatus) panelStatus.textContent = "Loading model manifest…";
    const response = await fetch(runtimeUrl("models/manifest.json"));
    if (!response.ok) throw new Error("Could not load the model manifest (" + response.status + ").");
    modelManifest = validateModelManifest(await response.json());
    if (modelManifest.status !== "ready" || !modelManifest.modelUrl || !modelManifest.sha256) {
      throw new Error("No trained NeuralChess model is available.");
    }
    const modelUrl = runtimeUrl(modelManifest.modelUrl);
    if (panelStatus) panelStatus.textContent = "Downloading neural model…";
    const modelResponse = await fetch(modelUrl);
    if (!modelResponse.ok) throw new Error("Could not load the neural model (" + modelResponse.status + ").");
    const bytes = await modelResponse.arrayBuffer();
    if (panelStatus) panelStatus.textContent = "Verifying model integrity…";
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const checksum = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
    if (checksum !== modelManifest.sha256.toLowerCase()) throw new Error("Neural model checksum verification failed.");
    if (panelStatus) panelStatus.textContent = "Initializing neural runtime…";
    inference = await NeuralInferenceClient.load(runtimeUrl("inference-worker.js"), modelUrl, modelManifest.modelVersion, bytes);
    if (panelStatus) panelStatus.textContent = activeBoard
      ? "Neural model ready · " + inference.backend.toUpperCase()
      : "Neural model ready. Open a Chess.com board.";
    if (analyzeButton) analyzeButton.disabled = !activeBoard;
  } catch (error) {
    if (panelStatus) panelStatus.textContent = error instanceof Error ? error.message : "Neural model failed to load.";
    if (analyzeButton) analyzeButton.disabled = true;
  }
}

function isSupportedChessComPage(): boolean {
  const path = location.pathname;
  // Keep NeuralChess off live human-vs-human competition pages.
  if (/^\/play\/online(?:\/|$)/.test(path)) return false;
  if (/^\/game\/(?:live|daily)(?:\/|$)/.test(path)) return false;
  return true;
}

function syncBoard(): void {
  if (!isSupportedChessComPage()) {
    activeBoard = null;
    clearArrow();
    document.getElementById(ROOT_ID)?.remove();
    panel = null;
    panelStatus = null;
    panelResult = null;
    analyzeButton = null;
    return;
  }
  if (!document.getElementById(ROOT_ID)) ensurePanel();
  const next = boardCandidates()[0] ?? null;
  if (next === activeBoard) return;
  activeBoard = next;
  clearArrow();
  if (activeBoard) {
    if (analyzeButton) analyzeButton.disabled = !inference;
    if (panelStatus) panelStatus.textContent = inference ? "Analysis board detected. Select Analyze position." : "Analysis board detected. Loading neural model…";
  } else {
    if (analyzeButton) analyzeButton.disabled = true;
    if (panelStatus) panelStatus.textContent = "Open a Chess.com board to use NeuralChess.";
  }
}

function observe(): void {
  ensurePanel();
  syncBoard();
  observer?.disconnect();
  observer = new MutationObserver(() => {
    const previous = activeBoard;
    syncBoard();
    if (previous !== activeBoard) return;
    if (!activeBoard) return;
    const signature = [classText(activeBoard), activeBoard.getAttribute("fen"), activeBoard.getAttribute("data-fen"), activeBoard.getAttribute("data-position"), readSideToMove(activeBoard) ?? "unknown", ...Array.from(activeBoard.querySelectorAll(".piece")).map((piece) => classText(piece)).sort()].join("|");
    if (signature !== lastMoveText) {
      lastMoveText = signature;
      clearArrow();
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "data-fen", "data-position", "data-turn", "data-side-to-move", "fen", "turn"] });
  window.addEventListener("resize", refreshArrow, { passive: true });
  window.addEventListener("scroll", refreshArrow, { passive: true, capture: true });
  window.setInterval(syncBoard, 1800);
}

if (location.hostname === "chess.com" || location.hostname.endsWith(".chess.com")) {
  observe();
  void loadModel();
}
