import type { FSMMachine, SimulationState, StepTrace } from '../types/machine.ts';
import { epsilonClosure, getAlphabet, readSymbol, tokenizeInput } from './automata.ts';

/** "q1" for one state, "{q0, q1}" for several. */
export function formatStates(machine: FSMMachine, ids: string[]): string {
  const names = ids.map((id) => machine.states.find((s) => s.id === id)?.name ?? id);
  return names.length === 1 ? names[0] : `{${names.join(', ')}}`;
}

const isAccepting = (machine: FSMMachine, ids: string[]) =>
  ids.some((id) => machine.acceptingStateIds.includes(id));

export function initSimulation(machine: FSMMachine, inputString: string, speedMs = 800): SimulationState {
  const tokens = tokenizeInput(inputString, getAlphabet(machine));
  const base = { inputString, tokens, currentIndex: 0, speedMs };
  const initialState = machine.states.find((s) => s.id === machine.initialStateId);

  if (!initialState) {
    return {
      ...base,
      currentStateIds: [],
      status: 'rejected',
      activeTransitionIds: [],
      history: [],
      rejectionReason: 'No initial state defined for this machine.',
    };
  }

  const start = epsilonClosure(machine, [initialState.id]);
  const trace: StepTrace = {
    stepIndex: 0,
    currentStateIds: start.stateIds,
    symbolProcessed: null,
    transitionIds: start.transitionIds,
    nextStateIds: [],
    remainingInput: tokens.length > 0 ? inputString : 'ε (empty string)',
    isAccepted: null,
  };
  const state: SimulationState = {
    ...base,
    currentStateIds: start.stateIds,
    status: 'idle',
    activeTransitionIds: start.transitionIds,
    history: [trace],
  };

  if (tokens.length > 0) return state;

  const accepted = isAccepting(machine, start.stateIds);
  const where = formatStates(machine, start.stateIds);
  trace.isAccepted = accepted;
  trace.reason = accepted
    ? `Empty string accepted at initial state ${where}.`
    : `Empty string rejected: initial state ${where} is not accepting.`;

  return {
    ...state,
    status: accepted ? 'accepted' : 'rejected',
    rejectionReason: accepted ? undefined : trace.reason,
  };
}

export function stepForward(machine: FSMMachine, state: SimulationState): SimulationState {
  if (state.status === 'accepted' || state.status === 'rejected') return state;
  if (state.currentIndex >= state.tokens.length) return state;

  const symbol = state.tokens[state.currentIndex];
  const next = readSymbol(machine, state.currentStateIds, symbol);
  const step = {
    stepIndex: state.history.length,
    currentStateIds: state.currentStateIds,
    symbolProcessed: symbol,
    transitionIds: next.transitionIds,
    nextStateIds: next.stateIds,
  };

  if (next.stateIds.length === 0) {
    const reason = `No transition defined from ${formatStates(machine, state.currentStateIds)} on symbol '${symbol}'.`;
    return {
      ...state,
      status: 'rejected',
      activeTransitionIds: [],
      rejectionReason: reason,
      history: [
        ...state.history,
        { ...step, remainingInput: state.tokens.slice(state.currentIndex).join(' '), isAccepted: false, reason },
      ],
    };
  }

  const currentIndex = state.currentIndex + 1;
  const finished = currentIndex === state.tokens.length;
  const accepted = finished ? isAccepting(machine, next.stateIds) : null;
  const where = formatStates(machine, next.stateIds);
  const reason = !finished
    ? undefined
    : accepted
    ? `Reached accepting state ${where} on symbol '${symbol}'.`
    : `Ended in non-accepting state ${where} on symbol '${symbol}'.`;

  return {
    ...state,
    currentIndex,
    currentStateIds: next.stateIds,
    activeTransitionIds: next.transitionIds,
    // A manual step from a stopped machine pauses; only "Run" keeps it running.
    status: finished ? (accepted ? 'accepted' : 'rejected') : state.status === 'running' ? 'running' : 'paused',
    rejectionReason: accepted === false ? reason : undefined,
    history: [
      ...state.history,
      {
        ...step,
        remainingInput: state.tokens.slice(currentIndex).join(' ') || 'ε',
        isAccepted: accepted,
        reason,
      },
    ],
  };
}

export function runFullSimulation(machine: FSMMachine, inputString: string): { finalState: SimulationState; trace: StepTrace[] } {
  let simState = initSimulation(machine, inputString);
  for (let i = 0; i < simState.tokens.length; i++) {
    simState = stepForward(machine, simState);
  }
  return { finalState: simState, trace: simState.history };
}
