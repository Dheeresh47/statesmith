import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStateName } from '../src/logic/validation.ts';
import { makeMachine } from './helpers.ts';

test('a new state never reuses an existing name after a deletion', () => {
  // q0 was deleted, so q1 is the only state left.
  assert.equal(nextStateName(makeMachine(['q1'], [], []).states), 'q0');
  assert.equal(nextStateName(makeMachine(['q0', 'q2'], [], []).states), 'q1');
  assert.equal(nextStateName([]), 'q0');
});
