# StateSmith – Interactive Finite-State-Machine Design & Simulation Studio

StateSmith is an interactive web-based studio for designing, visualizing, analyzing, and simulating Finite-State Machines (FSMs). It provides a visual environment for creating states and transitions, testing input sequences, and understanding machine behavior.

## Screenshots

**Simulation:** the reached accepting state turns green.

![An accepted input string with the final state highlighted in green](docs/screenshots/simulation.png)

**Non-deterministic simulation:** every possible state is active at once.

![Three states of a non-deterministic machine highlighted together](docs/screenshots/nfa-simulation.png)

**Conversion Lab:** NFA to DFA, one transition at a time.

![The subset construction shown as a growing diagram and table](docs/screenshots/conversion-lab.png)

## Features

- **Visual FSM Designer:** Create and connect states and transitions using an interactive canvas.
- **Machine Simulation:** Execute input sequences and observe state transitions step by step. Non-deterministic machines and ε-moves are simulated by following every possible path at once.
- **NFA to DFA:** Watch the subset construction build the DFA one transition at a time.
- **DFA Minimisation:** Watch equivalent states get grouped and merged by partition refinement.
- **Machine Analysis:** Inspect machine properties and analyze its structure.
- **Transition Table:** View the machine's transitions in a structured tabular format.
- **Example Machines:** Explore predefined FSM examples to understand different machine designs.
- **Import and Export:** Use the available import/export functionality to save or load machine definitions.
- **Validation:** Check machine definitions for structural or configuration issues.
- **Simulation Trace:** Follow execution history to understand how the machine processes inputs.

## Results

- **Correctness:** for 300 randomly generated NFAs, the converted DFA and the minimised DFA accept exactly the same strings as the original, checked on every string up to length 6.
- **Defects found and fixed:** non-deterministic machines were judged by the first matching transition only, two example machines could not read their multi-character symbols, and **Step** started an automatic run.
- **Limit:** conversion stops at 64 DFA states, because the subset construction can grow exponentially.

## Tech Stack

- React
- TypeScript
- Vite
- React Flow (`@xyflow/react`)
- Tailwind CSS

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/Dheeresh47/statesmith.git
   ```

2. Navigate to the project directory:

   ```bash
   cd statesmith
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open the local URL displayed in the terminal.

## Input Format

- Single-character symbols can be typed together: `1101`.
- Longer symbols are separated by commas: `Coin,Push,Coin`.
- To add an ε-move, enter `ε` as the transition symbol.

## Tests

```bash
npm test
```

The tests cover the simulator, every example machine, and both conversions. The conversions are checked against 300 generated NFAs to confirm that the accepted strings do not change. Tests need Node.js 22.6 or later.

GitHub Actions runs lint, tests and a build on each push and pull request.

## Build

To create a production build, run:

```bash
npm run build
```

To preview the production build locally, run:

```bash
npm run preview
```

## Project Structure

```text
src/
├── components/
│   ├── AnalysisPanel/
│   ├── Canvas/
│   ├── ExampleMachines/
│   ├── HelpModal/
│   ├── ImportExport/
│   ├── SimulationPanel/
│   ├── Toolbar/
│   └── TransitionTable/
├── data/
├── logic/
└── types/
tests/
```

- `components/` — User interface components for designing, analyzing, and simulating machines.
- `data/` — Example machine definitions.
- `logic/` — Simulation, validation, analysis, and serialization logic.
- `types/` — TypeScript types for machine definitions.

## Purpose

StateSmith brings FSM design and execution into one interactive environment, making it easier to experiment with state-based systems, inspect transitions, and understand machine behavior.

## Future Enhancements

Potential improvements include support for additional automata models (such as pushdown automata), regular expression to NFA conversion, and exporting simulation traces.
