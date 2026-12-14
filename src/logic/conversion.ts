import type { FSMMachine } from '../types/machine.ts';
import { epsilonClosure, getAlphabet, readSymbol } from './automata.ts';
import { layeredLayout } from './layout.ts';

export const MAX_DFA_STATES = 64;
const TRAP = '∅';

export interface Edge {
  source: string;
  target: string;
  symbol: string;
}

export interface DFAState {
  name: string;
  members: string; // the source states this DFA state stands for, e.g. "{q0, q1}"
  isAccepting: boolean;
}

export interface SubsetStep {
  title: string;
  detail: string;
  /** How many DFA states and edges exist after this step. */
  stateCount: number;
  edgeCount: number;
  activeSource?: string;
  activeTarget?: string;
  symbol?: string;
}

export interface SubsetResult {
  error?: string;
  alphabet: string[];
  states: DFAState[];
  edges: Edge[];
  steps: SubsetStep[];
  machine?: FSMMachine;
}

export interface Group {
  name: string;
  members: string[];
}

export interface MinimizeStep {
  title: string;
  detail: string;
  groups: Group[];
  /** Set on the last step, when the groups have become states. */
  merged: boolean;
}

export interface MinimizeResult {
  error?: string;
  alphabet: string[];
  /** The complete DFA that the algorithm works on. */
  source: { states: DFAState[]; edges: Edge[]; initial: string };
  steps: MinimizeStep[];
  machine?: FSMMachine;
}

/** 0 -> A, 25 -> Z, 26 -> A1. */
const letter = (i: number) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : '');

export function buildMachine(
  names: string[],
  accepting: string[],
  edges: Edge[],
  initial: string
): FSMMachine {
  const positions = layeredLayout(names, edges, initial);
  const merged = new Map<string, { source: string; target: string; symbols: string[] }>();
  for (const e of edges) {
    const key = JSON.stringify([e.source, e.target]);
    const existing = merged.get(key);
    if (existing) existing.symbols.push(e.symbol);
    else merged.set(key, { source: e.source, target: e.target, symbols: [e.symbol] });
  }

  return {
    states: names.map((name) => ({
      id: name,
      name,
      ...positions[name],
      isInitial: name === initial,
      isAccepting: accepting.includes(name),
    })),
    transitions: [...merged.values()].map((t, i) => ({ id: `t${i}`, ...t })),
    initialStateId: initial,
    acceptingStateIds: accepting,
    alphabet: getAlphabetFromEdges(edges),
  };
}

const getAlphabetFromEdges = (edges: Edge[]) => [...new Set(edges.map((e) => e.symbol))].sort();

const hasStart = (machine: FSMMachine) => machine.states.some((s) => s.id === machine.initialStateId);

/** NFA (with or without ε-moves) to DFA using the subset construction. */
export function convertToDFA(machine: FSMMachine): SubsetResult {
  const alphabet = getAlphabet(machine);
  const result: SubsetResult = { alphabet, states: [], edges: [], steps: [] };
  if (!hasStart(machine)) {
    return { ...result, error: 'Set an initial state before converting.' };
  }

  const nameOf = (id: string) => machine.states.find((s) => s.id === id)?.name ?? id;
  const describe = (ids: string[]) => (ids.length === 0 ? TRAP : `{${ids.map(nameOf).join(', ')}}`);
  const subsets: string[][] = [];
  const indexByKey = new Map<string, number>();

  const addSubset = (ids: string[]) => {
    const key = JSON.stringify(ids);
    const existing = indexByKey.get(key);
    if (existing !== undefined) return { name: result.states[existing].name, isNew: false };

    indexByKey.set(key, subsets.length);
    subsets.push(ids);
    const name = ids.length === 0 ? TRAP : letter(result.states.filter((s) => s.name !== TRAP).length);
    result.states.push({
      name,
      members: describe(ids),
      isAccepting: ids.some((id) => machine.acceptingStateIds.includes(id)),
    });
    return { name, isNew: true };
  };

  const start = epsilonClosure(machine, [machine.initialStateId!]).stateIds;
  addSubset(start);
  result.steps.push({
    title: 'Start state',
    detail: `A = ε-closure(${nameOf(machine.initialStateId!)}) = ${describe(start)}`,
    stateCount: 1,
    edgeCount: 0,
    activeTarget: 'A',
  });

  for (let i = 0; i < subsets.length; i++) {
    const source = result.states[i].name;
    for (const symbol of alphabet) {
      const targetIds = readSymbol(machine, subsets[i], symbol).stateIds;
      const target = addSubset(targetIds);
      if (result.states.length > MAX_DFA_STATES) {
        return { ...result, error: `The DFA would need more than ${MAX_DFA_STATES} states. Try a smaller machine.` };
      }
      result.edges.push({ source, target: target.name, symbol });
      result.steps.push({
        title: `Read '${symbol}' from ${source}`,
        detail: `${source} = ${result.states[i].members} on '${symbol}' reaches ${describe(targetIds)}. ${
          target.isNew ? `New state ${target.name}.` : `This is ${target.name}.`
        }`,
        stateCount: result.states.length,
        edgeCount: result.edges.length,
        activeSource: source,
        activeTarget: target.name,
        symbol,
      });
    }
  }

  const accepting = result.states.filter((s) => s.isAccepting).map((s) => s.name);
  result.steps.push({
    title: 'Done',
    detail: `${result.states.length} DFA states. Accepting: ${accepting.join(', ') || 'none'} (each contains an accepting NFA state).`,
    stateCount: result.states.length,
    edgeCount: result.edges.length,
  });
  result.machine = buildMachine(
    result.states.map((s) => s.name),
    accepting,
    result.edges,
    'A'
  );
  return result;
}

/** Turn a machine into a complete DFA over plain names, converting it first if needed. */
function toCompleteDFA(machine: FSMMachine) {
  const alphabet = getAlphabet(machine);
  const isDeterministic = machine.states.every((state) => {
    const outgoing = machine.transitions.filter((t) => t.source === state.id);
    return (
      outgoing.every((t) => t.symbols.length > 0 && !t.symbols.includes('ε')) &&
      alphabet.every((sym) => new Set(outgoing.filter((t) => t.symbols.includes(sym)).map((t) => t.target)).size <= 1)
    );
  });

  if (!isDeterministic) {
    const converted = convertToDFA(machine);
    return {
      alphabet,
      error: converted.error,
      states: converted.states,
      edges: converted.edges,
      initial: 'A',
      addedTrap: converted.states.some((s) => s.name === TRAP),
      note: `The machine is non-deterministic, so it is first converted to a ${converted.states.length}-state DFA.`,
    };
  }

  const nameById = new Map(machine.states.map((s) => [s.id, s.name]));
  const states: DFAState[] = machine.states.map((s) => ({
    name: s.name,
    members: s.name,
    isAccepting: machine.acceptingStateIds.includes(s.id),
  }));
  const edges: Edge[] = [];
  let addedTrap = false;
  let trapName = TRAP;
  while (states.some((s) => s.name === trapName)) trapName += "'";

  for (const state of machine.states) {
    for (const symbol of alphabet) {
      const t = machine.transitions.find((tr) => tr.source === state.id && tr.symbols.includes(symbol));
      if (!t) addedTrap = true;
      edges.push({ source: state.name, target: t ? nameById.get(t.target)! : trapName, symbol });
    }
  }
  if (addedTrap) {
    states.push({ name: trapName, members: trapName, isAccepting: false });
    for (const symbol of alphabet) edges.push({ source: trapName, target: trapName, symbol });
  }

  return {
    alphabet,
    error: undefined,
    states,
    edges,
    initial: nameById.get(machine.initialStateId!)!,
    addedTrap,
    note: addedTrap ? `Missing transitions are sent to a trap state ${trapName}.` : 'The machine is already deterministic.',
  };
}

/** Minimise by removing unreachable states, then refining the accepting / non-accepting partition. */
export function minimizeMachine(machine: FSMMachine): MinimizeResult {
  const empty: MinimizeResult = { alphabet: [], source: { states: [], edges: [], initial: '' }, steps: [] };
  if (!hasStart(machine)) {
    return { ...empty, error: 'Set an initial state before minimising.' };
  }
  // Names identify states from here on, so they must be unique.
  if (new Set(machine.states.map((s) => s.name)).size !== machine.states.length) {
    return { ...empty, error: 'Give every state a different name before minimising.' };
  }

  const dfa = toCompleteDFA(machine);
  if (dfa.error) return { ...empty, error: dfa.error };

  const target = new Map(dfa.edges.map((e) => [JSON.stringify([e.source, e.symbol]), e.target]));
  const next = (state: string, symbol: string) => target.get(JSON.stringify([state, symbol]))!;

  const reachable = new Set([dfa.initial]);
  const queue = [dfa.initial];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const symbol of dfa.alphabet) {
      const to = next(current, symbol);
      if (!reachable.has(to)) {
        reachable.add(to);
        queue.push(to);
      }
    }
  }

  const states = dfa.states.filter((s) => reachable.has(s.name));
  const removed = dfa.states.filter((s) => !reachable.has(s.name)).map((s) => s.name);
  const named = (groups: string[][]): Group[] => groups.map((members, i) => ({ name: `G${i + 1}`, members }));

  let groups = [
    states.filter((s) => s.isAccepting).map((s) => s.name),
    states.filter((s) => !s.isAccepting).map((s) => s.name),
  ].filter((g) => g.length > 0);

  const steps: MinimizeStep[] = [
    {
      title: 'Prepare',
      detail: `${dfa.note} ${removed.length ? `Unreachable states removed: ${removed.join(', ')}.` : 'Every state is reachable.'}`,
      groups: named([states.map((s) => s.name)]),
      merged: false,
    },
    {
      title: 'First split',
      detail: 'Accepting and non-accepting states can never be equivalent, so they start in different groups.',
      groups: named(groups),
      merged: false,
    },
  ];

  for (;;) {
    const groupOf = new Map(groups.flatMap((g, i) => g.map((s) => [s, i] as const)));
    const reasons: string[] = [];
    const refined = groups.flatMap((group) => {
      const buckets = new Map<string, string[]>();
      for (const state of group) {
        const signature = dfa.alphabet.map((sym) => groupOf.get(next(state, sym))!).join(',');
        buckets.set(signature, [...(buckets.get(signature) ?? []), state]);
      }
      if (buckets.size > 1) {
        const symbol = dfa.alphabet.find(
          (sym) => new Set(group.map((s) => groupOf.get(next(s, sym)))).size > 1
        )!;
        reasons.push(
          `{${group.join(', ')}} splits: on '${symbol}', ${group
            .map((s) => `${s} goes to G${groupOf.get(next(s, symbol))! + 1}`)
            .join(', ')}.`
        );
      }
      return [...buckets.values()];
    });

    if (refined.length === groups.length) break;
    groups = refined;
    steps.push({ title: `Refine ${steps.length - 1}`, detail: reasons.join(' '), groups: named(groups), merged: false });
  }

  // A partial DFA stays partial: drop the group that only exists because of the added trap.
  const isDead = (group: string[]) =>
    dfa.addedTrap &&
    !group.includes(dfa.initial) &&
    group.every((s) => !states.find((st) => st.name === s)!.isAccepting) &&
    dfa.alphabet.every((sym) => group.includes(next(group[0], sym)));

  // The start group is listed first so it gets the first name.
  const kept = groups.filter((g) => !isDead(g)).sort((a, b) => Number(b.includes(dfa.initial)) - Number(a.includes(dfa.initial)));
  const label = (group: string[]) => {
    const joined = group.join(',');
    return joined.length <= 6 ? joined : `${group[0]}+${group.length - 1}`;
  };
  const labelOf = new Map(kept.flatMap((g) => g.map((s) => [s, label(g)] as const)));
  const edges: Edge[] = kept.flatMap((group) =>
    dfa.alphabet
      .filter((sym) => labelOf.has(next(group[0], sym)))
      .map((symbol) => ({ source: label(group), target: labelOf.get(next(group[0], symbol))!, symbol }))
  );
  const accepting = kept.filter((g) => states.find((s) => s.name === g[0])!.isAccepting).map(label);

  steps.push({
    title: 'Merge',
    detail:
      kept.length === states.length
        ? `No two states are equivalent, so this DFA is already minimal with ${kept.length} states.`
        : `No group can split further. Each group becomes one state: ${states.length} states become ${kept.length}.${
            kept.length < groups.length ? ' The dead trap group is left out.' : ''
          }`,
    groups: kept.map((g) => ({ name: label(g), members: g })),
    merged: true,
  });

  return {
    alphabet: dfa.alphabet,
    source: { states, edges: dfa.edges.filter((e) => reachable.has(e.source)), initial: dfa.initial },
    steps,
    machine: buildMachine(kept.map(label), accepting, edges, labelOf.get(dfa.initial)!),
  };
}
