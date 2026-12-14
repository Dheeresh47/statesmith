import type { FSMMachine, FSMTransition } from '../types/machine.ts';

export const EPSILON = 'ε';

/** A transition with no symbols (drawn as ε) or with the ε symbol is an empty move. */
export function isEpsilonTransition(t: FSMTransition): boolean {
  return t.symbols.length === 0 || t.symbols.includes(EPSILON);
}

export function getAlphabet(machine: FSMMachine): string[] {
  const symbols = machine.transitions.flatMap((t) => t.symbols.map((s) => s.trim()));
  return [...new Set(symbols.filter((s) => s !== '' && s !== EPSILON))].sort();
}

/**
 * Split an input string into symbols. Commas always separate symbols. Without a comma,
 * machines with multi-character symbols (e.g. "Coin") split on spaces, and all other
 * machines read one character at a time.
 */
export function tokenizeInput(input: string, alphabet: string[]): string[] {
  const trimmed = input.trim();
  if (!trimmed) return [];
  if (trimmed.includes(',')) return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  if (alphabet.includes(trimmed)) return [trimmed];
  if (alphabet.some((s) => s.length > 1)) return trimmed.split(/\s+/);
  return trimmed.split('');
}

/** Keep state ids in the order the machine lists its states. */
function inMachineOrder(machine: FSMMachine, ids: Set<string>): string[] {
  return machine.states.filter((s) => ids.has(s.id)).map((s) => s.id);
}

export interface MoveResult {
  stateIds: string[];
  transitionIds: string[];
}

/** All states reachable from the given states using only ε-moves (including themselves). */
export function epsilonClosure(machine: FSMMachine, stateIds: string[]): MoveResult {
  const seen = new Set(stateIds);
  const used: string[] = [];
  const queue = [...stateIds];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const t of machine.transitions) {
      if (t.source !== current || !isEpsilonTransition(t)) continue;
      used.push(t.id);
      if (!seen.has(t.target)) {
        seen.add(t.target);
        queue.push(t.target);
      }
    }
  }

  return { stateIds: inMachineOrder(machine, seen), transitionIds: used };
}

/** Read one symbol from a set of states, then follow ε-moves. */
export function readSymbol(machine: FSMMachine, stateIds: string[], symbol: string): MoveResult {
  const from = new Set(stateIds);
  const matching = machine.transitions.filter(
    (t) => from.has(t.source) && symbol !== EPSILON && t.symbols.includes(symbol)
  );
  const closure = epsilonClosure(machine, matching.map((t) => t.target));

  return {
    stateIds: closure.stateIds,
    transitionIds: [...matching.map((t) => t.id), ...closure.transitionIds],
  };
}

export function acceptsTokens(machine: FSMMachine, tokens: string[]): boolean {
  if (!machine.initialStateId) return false;
  let current = epsilonClosure(machine, [machine.initialStateId]).stateIds;
  for (const token of tokens) {
    current = readSymbol(machine, current, token).stateIds;
  }
  return current.some((id) => machine.acceptingStateIds.includes(id));
}
