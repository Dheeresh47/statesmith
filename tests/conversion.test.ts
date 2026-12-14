import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertToDFA, minimizeMachine } from '../src/logic/conversion.ts';
import { acceptsTokens, getAlphabet } from '../src/logic/automata.ts';
import { analyzeMachine } from '../src/logic/machineAnalysis.ts';
import { PRESET_EXAMPLES } from '../src/data/examples.ts';
import type { FSMMachine } from '../src/types/machine.ts';
import { allWords, makeMachine } from './helpers.ts';

function assertSameLanguage(a: FSMMachine, b: FSMMachine, alphabet = getAlphabet(a)) {
  for (const word of allWords(alphabet, alphabet.length > 2 ? 4 : 6)) {
    assert.equal(acceptsTokens(b, word), acceptsTokens(a, word), `differs on "${word.join(',')}"`);
  }
}

// Small seeded generator so failures can be reproduced.
function randomMachine(seed: number): FSMMachine {
  let value = seed;
  const next = (max: number) => {
    value = (value * 48271) % 2147483647;
    return value % max;
  };
  const ids = Array.from({ length: 2 + next(4) }, (_, i) => `s${i}`);
  const edges: [string, string, string][] = [];
  for (let i = 0, count = 2 + next(9); i < count; i++) {
    edges.push([ids[next(ids.length)], ['0', '1', '0', '1', ''][next(5)], ids[next(ids.length)]]);
  }
  return makeMachine(ids, ids.filter(() => next(3) === 0), edges);
}

test('conversion and minimisation keep the language for 300 random NFAs', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const nfa = randomMachine(seed);
    const alphabet = getAlphabet(nfa);
    const dfa = convertToDFA(nfa).machine!;
    const minimal = minimizeMachine(nfa).machine!;
    assert.ok(analyzeMachine(dfa).isDeterministic, `seed ${seed}: DFA not deterministic`);
    assert.ok(analyzeMachine(minimal).isDeterministic, `seed ${seed}: minimal not deterministic`);
    assert.ok(minimal.states.length <= dfa.states.length + 1, `seed ${seed}: grew`);
    assertSameLanguage(nfa, dfa, alphabet);
    assertSameLanguage(nfa, minimal, alphabet);
  }
});

test('minimisation merges equivalent states', () => {
  // q1 and q2 behave identically.
  const machine = makeMachine(
    ['q0', 'q1', 'q2'],
    ['q1', 'q2'],
    [['q0', 'a', 'q1'], ['q0', 'b', 'q2'], ['q1', 'a', 'q1'], ['q1', 'b', 'q1'], ['q2', 'a', 'q2'], ['q2', 'b', 'q2']]
  );
  assert.equal(minimizeMachine(machine).machine!.states.length, 2);
});

test('minimisation removes unreachable states', () => {
  const machine = makeMachine(['a', 'b', 'z'], ['b'], [['a', '1', 'b'], ['z', '1', 'b']]);
  assert.equal(minimizeMachine(machine).machine!.states.length, 2);
});

test('a partial DFA does not gain a trap state when minimised', () => {
  for (const example of PRESET_EXAMPLES) {
    const minimal = minimizeMachine(example.machine).machine!;
    assert.ok(minimal.states.length <= example.machine.states.length, example.name);
    assertSameLanguage(example.machine, minimal);
  }
});

test('subset construction records one step per state and symbol', () => {
  const nfa = makeMachine(['q0', 'q1'], ['q1'], [['q0', '0', 'q0'], ['q0', '0', 'q1']]);
  const result = convertToDFA(nfa);
  // A = {q0}, B = {q0,q1}; one symbol each, plus the start and finish steps.
  assert.equal(result.machine!.states.length, 2);
  assert.equal(result.steps.length, 4);
});

test('reports why a machine cannot be converted', () => {
  assert.match(convertToDFA(makeMachine(['a'], [], [], null)).error!, /initial state/);
  assert.match(minimizeMachine(makeMachine([], [], [])).error!, /initial state/);
});

test('stops before the subset construction explodes', () => {
  // "The 8th symbol from the end is 1" needs 256 DFA states.
  const ids = Array.from({ length: 9 }, (_, i) => `q${i}`);
  const edges: [string, string, string][] = [['q0', '0', 'q0'], ['q0', '1', 'q0'], ['q0', '1', 'q1']];
  for (let i = 1; i < 8; i++) edges.push([`q${i}`, '0', `q${i + 1}`], [`q${i}`, '1', `q${i + 1}`]);
  assert.match(convertToDFA(makeMachine(ids, ['q8'], edges)).error!, /more than/);
});
