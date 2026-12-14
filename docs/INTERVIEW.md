# StateSmith: interview notes

## 30-second pitch

StateSmith is a browser studio for finite-state machines, built with React and TypeScript. You draw a machine, run an input and watch every active state light up. It also converts an NFA to a DFA and minimises a DFA one step at a time, so you can see why the result is what it is.

## Questions and answers

**What is the difference between a DFA and an NFA?**
A DFA has at most one next state for each state and symbol. An NFA can have several, or can move without reading anything (an ε-move). Both accept the same class of languages.

**How do you simulate an NFA?**
I keep a set of active states, not one. For each symbol I follow every matching transition, then add everything reachable by ε-moves. The input is accepted if the final set holds an accepting state. See `src/logic/automata.ts`.

**What is an ε-closure?**
All states reachable from a set using only ε-moves, including the set itself. It is a breadth-first search, and the visited set stops ε-cycles from looping.

**Explain the subset construction.**
Each DFA state stands for a set of NFA states. Start with the ε-closure of the start state. For every set and symbol, compute the set reached. A new set becomes a new DFA state. A set is accepting if it contains an accepting NFA state.

**What is its worst case?**
An NFA with n states can need 2^n DFA states. The example "the 8th symbol from the end is 1" has 9 NFA states and needs 256. I stop at 64 and show a message.

**How does your minimisation work?**
I remove unreachable states. I split the rest into accepting and non-accepting groups. Then I split any group whose states go to different groups on the same symbol, until nothing changes. Each group becomes one state.

**Why not Hopcroft's algorithm?**
Hopcroft runs in O(kn log n). Mine is partition refinement, which is O(kn²) for n states and k symbols. With at most 64 states from conversion the difference does not matter, and refinement rounds are easier to show on screen.

**What if the DFA has missing transitions?**
The algorithm needs a complete DFA, so I add a trap state. If I added it, I leave it out of the result, so a partial machine does not grow.

**How did you test the conversions?**
The tests generate 300 small NFAs from a fixed seed. For each, they compare the NFA, the DFA and the minimised DFA on every string up to length 6. A fixed seed means a failure can be reproduced.

**Does that prove the code is correct?**
No. It checks short strings on small machines. It is strong evidence, not a proof.

**How is the code organised?**
All automata logic is plain TypeScript in `src/logic`, with no React. The components only draw state. That is why the logic can be tested without a browser.

**Why React Flow?**
It provides dragging, connecting, panning and zooming. I wrote the state node and the transition line myself.

## Bugs worth telling

1. **NFA results were wrong.** The simulator took only the first matching transition, so it could reject a string that another path accepted. I changed it to track a set of states.
2. **Two examples never worked.** The simulator read input one character at a time, so `Coin` was read as `C`. I added a tokenizer.
3. **Step behaved like Run.** A single step set the status to running, which started the timer. A manual step now pauses.
4. **Duplicate state names.** After deleting a state, the next new state could reuse a name. It now takes the first unused one.

## Results

- 20 automated tests.
- 300 generated NFAs keep the same language after conversion and minimisation, for strings up to length 6.

## Weak points

- No live deployment.
- The tests cover the logic, not the user interface.
- Large converted machines look crowded on the main canvas.
- State names must be unique before minimising.
- There is no undo.
- It does not handle pushdown automata or regular expressions.
