import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initSimulation, runFullSimulation, stepForward } from '../src/logic/simulator.ts';
import { PRESET_EXAMPLES } from '../src/data/examples.ts';
import { makeMachine } from './helpers.ts';

const run = (machine: Parameters<typeof initSimulation>[0], input: string) =>
  runFullSimulation(machine, input).finalState;

// Accepts strings ending in "01", written as an NFA.
const endsIn01 = makeMachine(
  ['q0', 'q1', 'q2'],
  ['q2'],
  [
    ['q0', '0', 'q0'],
    ['q0', '1', 'q0'],
    ['q0', '0', 'q1'],
    ['q1', '1', 'q2'],
  ]
);

test('NFA accepts when any path accepts, not only the first transition', () => {
  assert.equal(run(endsIn01, '1101').status, 'accepted');
  assert.equal(run(endsIn01, '110').status, 'rejected');
});

test('NFA keeps every branch alive', () => {
  const state = stepForward(endsIn01, initSimulation(endsIn01, '01'));
  assert.deepEqual(state.currentStateIds, ['q0', 'q1']);
  assert.equal(state.activeTransitionIds.length, 2);
});

test('epsilon moves are followed, including for the empty string', () => {
  const machine = makeMachine(['a', 'b', 'c'], ['c'], [['a', '', 'b'], ['b', 'ε', 'c']]);
  assert.equal(run(machine, '').status, 'accepted');
  assert.deepEqual(initSimulation(machine, '').currentStateIds, ['a', 'b', 'c']);
});

test('a manual step pauses instead of starting auto-run', () => {
  const state = stepForward(endsIn01, initSimulation(endsIn01, '01'));
  assert.equal(state.status, 'paused');
});

test('a running simulation stays running between symbols', () => {
  const start = { ...initSimulation(endsIn01, '01'), status: 'running' as const };
  assert.equal(stepForward(endsIn01, start).status, 'running');
});

test('rejects when no branch can move and keeps the last states visible', () => {
  const machine = makeMachine(['a', 'b'], ['b'], [['a', '1', 'b']]);
  const final = run(machine, '11');
  assert.equal(final.status, 'rejected');
  assert.deepEqual(final.currentStateIds, ['b']);
  assert.match(final.rejectionReason!, /No transition/);
});

test('rejects a machine with no initial state', () => {
  assert.equal(run(makeMachine(['a'], ['a'], [], null), '1').status, 'rejected');
});

for (const example of PRESET_EXAMPLES) {
  test(`preset "${example.name}" matches its own samples`, () => {
    for (const input of example.acceptedInputsSample) {
      assert.equal(run(example.machine, input).status, 'accepted', `should accept ${input}`);
    }
    for (const input of example.rejectedInputsSample) {
      assert.equal(run(example.machine, input).status, 'rejected', `should reject ${input}`);
    }
  });
}
