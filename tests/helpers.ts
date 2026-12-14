import type { FSMMachine } from '../src/types/machine.ts';

/** Build a machine from [source, symbol, target] triples. Use '' for an ε-move. */
export function makeMachine(
  stateIds: string[],
  accepting: string[],
  edges: [string, string, string][],
  initial: string | null = stateIds[0] ?? null
): FSMMachine {
  return {
    states: stateIds.map((id) => ({
      id,
      name: id,
      x: 0,
      y: 0,
      isInitial: id === initial,
      isAccepting: accepting.includes(id),
    })),
    transitions: edges.map(([source, symbol, target], i) => ({
      id: `t${i}`,
      source,
      target,
      symbols: symbol ? [symbol] : [],
    })),
    initialStateId: initial,
    acceptingStateIds: accepting,
    alphabet: [],
  };
}

/** Every string over the alphabet up to maxLength, as token arrays. */
export function allWords(alphabet: string[], maxLength: number): string[][] {
  const words: string[][] = [[]];
  let frontier: string[][] = [[]];
  for (let length = 1; length <= maxLength; length++) {
    frontier = frontier.flatMap((w) => alphabet.map((s) => [...w, s]));
    words.push(...frontier);
  }
  return words;
}
