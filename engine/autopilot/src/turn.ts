import { ChessCore, type LegalMove } from "../../core/src/index.js";
import { decideNeuralMove } from "../../neural/src/agent.js";
import { allocateThinkingTime, DEFAULT_HUMAN_STYLE } from "../../human-model/src/index.js";
import type { HumanStyleProfile } from "../../human-model/src/types.js";
import type { NeuralModel } from "../../neural/src/types.js";

export interface AutopilotClock {
  remainingMs: number;
  incrementMs: number;
  phaseTimeMultiplier?: number;
}

export interface AutopilotTurnResult {
  move: LegalMove;
  thinkMs: number;
  modelValue: number;
  policyEntropy: number;
  policyConfidence: number;
}

/** Performs neural inference, waits within the clock budget, then revalidates before playing. */
export async function runNeuralTurn(
  core: ChessCore,
  model: NeuralModel,
  clock: AutopilotClock,
  profile: HumanStyleProfile = DEFAULT_HUMAN_STYLE,
  signal?: AbortSignal
): Promise<AutopilotTurnResult> {
  const startingFen = core.fen;
  const decision = await decideNeuralMove(core, model, profile);
  const budget = allocateThinkingTime({
    remainingMs: clock.remainingMs,
    incrementMs: clock.incrementMs,
    legalMoveCount: core.legalMoves().length,
    policyEntropy: decision.entropy,
    value: decision.value,
    phaseTimeMultiplier: clock.phaseTimeMultiplier
  }, profile);

  await wait(budget.thinkMs, signal);
  if (signal?.aborted) throw new DOMException("Neural turn cancelled.", "AbortError");
  if (core.fen !== startingFen) {
    throw new Error("Position changed while the neural engine was thinking; move was not applied.");
  }

  const stillLegal = core.legalMoves().some(
    (move) => move.from === decision.move.from &&
      move.to === decision.move.to &&
      move.promotion === decision.move.promotion
  );
  if (!stillLegal) throw new Error("Neural action is no longer legal.");

  const move = core.play({
    from: decision.move.from,
    to: decision.move.to,
    ...(decision.move.promotion ? { promotion: decision.move.promotion as "q" | "r" | "b" | "n" } : {})
  });

  return {
    move,
    thinkMs: budget.thinkMs,
    modelValue: decision.value,
    policyEntropy: decision.entropy,
    policyConfidence: decision.confidence
  };
}

function wait(milliseconds: number, signal?: AbortSignal): Promise<void> {
  if (milliseconds <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Neural turn cancelled.", "AbortError"));
      return;
    }
    const timer = globalThis.setTimeout(() => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    }, milliseconds);
    const cancel = () => {
      globalThis.clearTimeout(timer);
      reject(new DOMException("Neural turn cancelled.", "AbortError"));
    };
    signal?.addEventListener("abort", cancel, { once: true });
  });
}
