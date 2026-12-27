import "./styles.css";
import { ChessCore, type ChessSquare, type PieceAtSquare } from "../../../../engine/core/src/index.js";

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
const glyphs: Record<string,string> = {wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟"};
let core = new ChessCore();
let selected: ChessSquare | null = null;
let started = false;
let finished = false;
let incrementSeconds = 0;
let whiteMs = 600000;
let blackMs = 600000;
let lastTick = Date.now();

function selectedTime() {
 const preset=timeControl?.value??"rapid";
 if(preset==="bullet") return {baseMs:60000,increment:0};
 if(preset==="blitz") return {baseMs:180000,increment:2};
 if(preset==="custom") return {baseMs:Math.min(180,Math.max(1,Number(customMinutes?.value)||10))*60000,increment:Math.min(60,Math.max(0,Number(customIncrement?.value)||0))};
 return {baseMs:600000,increment:0};
}
function formatClock(ms:number) { const s=Math.max(0,Math.ceil(ms/1000)); return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`; }
function renderClocks() { if(whiteClockElement) whiteClockElement.textContent=formatClock(whiteMs); if(blackClockElement) blackClockElement.textContent=formatClock(blackMs); }
function renderStatus() {
 const s=core.status;
 if(s.checkmate){if(statusElement)statusElement.textContent=`${s.winner==="w"?"White":"Black"} wins`;if(detailElement)detailElement.textContent="Checkmate.";finished=true;}
 else if(s.stalemate||s.draw){if(statusElement)statusElement.textContent="Game drawn";if(detailElement)detailElement.textContent=s.drawReason??"Draw.";finished=true;}
 else {if(statusElement)statusElement.textContent=`${s.turn==="w"?"White":"Black"} to move`;if(detailElement)detailElement.textContent=s.inCheck?"Check.":"Choose a square to see legal moves.";}
}
function squareName(row:number,file:number):ChessSquare{return `${String.fromCharCode(97+file)}${8-row}` as ChessSquare;}
function renderBoard(){
 if(!boardElement)return; boardElement.replaceChildren(); const board=core.board;
 const targets=new Set(selected?core.legalMoves(selected).map(m=>m.to):[]);
 for(let row=0;row<8;row++)for(let file=0;file<8;file++){
  const square=squareName(row,file);const piece=board[row]?.[file]??null;const button=document.createElement("button");
  button.type="button";button.className=`square ${(row+file)%2===0?"light":"dark"}`;button.setAttribute("role","gridcell");
  button.setAttribute("aria-label",`${square}${piece?`, ${piece.color==="w"?"white":"black"} ${piece.type}`:""}`);
  if(selected===square)button.classList.add("selected");if(targets.has(square))button.classList.add("legal-target");
  if(piece){const span=document.createElement("span");span.className=`piece ${piece.color==="w"?"piece-white":"piece-black"}`;span.textContent=glyphs[piece.color+piece.type];button.append(span);}
  if(file===0){const c=document.createElement("small");c.className="coordinate rank";c.textContent=String(8-row);button.append(c);}
  if(row===7){const c=document.createElement("small");c.className="coordinate file";c.textContent=String.fromCharCode(97+file);button.append(c);}
  button.addEventListener("click",()=>handleSquare(square,piece));boardElement.append(button);
 }
 renderStatus();renderClocks();
}
function handleSquare(square:ChessSquare,piece:PieceAtSquare|null){
 if(finished)return;
 if(selected){const options=core.legalMoves(selected).filter(m=>m.to===square);if(options.length){const move=options.find(m=>m.promotion==="q")??options[0];core.play({from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion as "q"|"r"|"b"|"n"}:{})});if(started){if(core.turn==="b")whiteMs+=incrementSeconds*1000;else blackMs+=incrementSeconds*1000;}else started=true;selected=null;lastTick=Date.now();renderBoard();return;}}
 selected=piece&&piece.color===core.turn?square:null;renderBoard();
}
function resetGame(){core=new ChessCore();selected=null;started=false;finished=false;const t=selectedTime();whiteMs=t.baseMs;blackMs=t.baseMs;incrementSeconds=t.increment;lastTick=Date.now();renderBoard();}
timeControl?.addEventListener("change",()=>{if(customTime)customTime.hidden=timeControl.value!=="custom";resetGame();});
customMinutes?.addEventListener("change",resetGame);customIncrement?.addEventListener("change",resetGame);newGameButton?.addEventListener("click",resetGame);
window.setInterval(()=>{const now=Date.now();const elapsed=now-lastTick;lastTick=now;if(!started||finished||elapsed<=0)return;
 if(core.turn==="w"){whiteMs=Math.max(0,whiteMs-elapsed);if(whiteMs===0){finished=true;if(statusElement)statusElement.textContent="Black wins on time";if(detailElement)detailElement.textContent="White's clock expired.";}}
 else{blackMs=Math.max(0,blackMs-elapsed);if(blackMs===0){finished=true;if(statusElement)statusElement.textContent="White wins on time";if(detailElement)detailElement.textContent="Black's clock expired.";}}
 renderClocks();
},250);
if(customTime)customTime.hidden=true;resetGame();
