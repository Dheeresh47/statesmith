import React, { useEffect, useMemo, useState } from 'react';
import { X, Play, Pause, SkipBack, SkipForward, Wand2, ArrowDownToLine } from 'lucide-react';
import { clsx } from 'clsx';
import type { FSMMachine } from '../../types/machine';
import { convertToDFA, minimizeMachine, type MinimizeResult, type SubsetResult } from '../../logic/conversion';
import { Diagram } from './Diagram';

type Mode = 'subset' | 'minimize';

interface ConversionLabProps {
  machine: FSMMachine;
  onClose: () => void;
  onLoad: (machine: FSMMachine) => void;
}

const GROUP_TONES = [
  { circle: 'fill-indigo-950 stroke-indigo-400', chip: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40' },
  { circle: 'fill-emerald-950 stroke-emerald-400', chip: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { circle: 'fill-amber-950 stroke-amber-400', chip: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  { circle: 'fill-rose-950 stroke-rose-400', chip: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  { circle: 'fill-sky-950 stroke-sky-400', chip: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  { circle: 'fill-fuchsia-950 stroke-fuchsia-400', chip: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40' },
];

const headCell = 'p-2 border-b border-slate-800 text-left';
const cell = 'p-2 border-b border-slate-800/60';

const SubsetView: React.FC<{ result: SubsetResult; index: number }> = ({ result, index }) => {
  const step = result.steps[index];
  const edges = result.edges.slice(0, step.edgeCount);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 h-full min-h-0">
      <div className="lg:col-span-3 bg-slate-950 border border-slate-800 rounded-xl min-h-[240px]">
        <Diagram
          nodes={result.states.map((s) => ({
            id: s.name,
            isAccepting: s.isAccepting,
            tone:
              s.name === step.activeTarget
                ? 'fill-emerald-950 stroke-emerald-400'
                : s.name === step.activeSource
                ? 'fill-sky-950 stroke-sky-400'
                : undefined,
          }))}
          edges={result.edges}
          initialId="A"
          visibleNodes={step.stateCount}
          visibleEdges={step.edgeCount}
          activeEdge={step.activeSource ? { source: step.activeSource, symbol: step.symbol! } : undefined}
        />
      </div>

      <div className="lg:col-span-2 bg-slate-950 border border-slate-800 rounded-xl overflow-auto min-h-0">
        <table className="w-full text-xs font-mono border-collapse">
          <thead className="text-slate-400">
            <tr>
              <th className={headCell}>DFA</th>
              <th className={headCell}>NFA states</th>
              {result.alphabet.map((sym) => (
                <th key={sym} className={headCell}>
                  {sym}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.states.slice(0, step.stateCount).map((state) => (
              <tr key={state.name} className={clsx(state.name === step.activeSource && 'bg-sky-500/10')}>
                <td className={clsx(cell, 'font-bold', state.isAccepting ? 'text-emerald-300' : 'text-slate-200')}>
                  {state.name}
                  {state.isAccepting && ' *'}
                </td>
                <td className={clsx(cell, 'text-slate-400')}>{state.members}</td>
                {result.alphabet.map((sym) => (
                  <td
                    key={sym}
                    className={clsx(
                      cell,
                      state.name === step.activeSource && sym === step.symbol ? 'text-slate-950 bg-sky-400 font-bold' : 'text-sky-300'
                    )}
                  >
                    {edges.find((e) => e.source === state.name && e.symbol === sym)?.target ?? '·'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[10px] text-slate-500 p-2 m-0">* accepting state</p>
      </div>
    </div>
  );
};

const MinimizeView: React.FC<{ result: MinimizeResult; index: number }> = ({ result, index }) => {
  const step = result.steps[index];
  const toneOf = (name: string) => GROUP_TONES[step.groups.findIndex((g) => g.members.includes(name)) % GROUP_TONES.length];
  const minimal = result.machine!;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 h-full min-h-0">
      <div className="lg:col-span-3 bg-slate-950 border border-slate-800 rounded-xl min-h-[240px]">
        {step.merged ? (
          <Diagram
            nodes={minimal.states.map((s, i) => ({
              id: s.id,
              isAccepting: minimal.acceptingStateIds.includes(s.id),
              tone: GROUP_TONES[i % GROUP_TONES.length].circle,
            }))}
            edges={minimal.transitions.flatMap((t) => t.symbols.map((symbol) => ({ source: t.source, target: t.target, symbol })))}
            initialId={minimal.initialStateId!}
          />
        ) : (
          <Diagram
            nodes={result.source.states.map((s) => ({ id: s.name, isAccepting: s.isAccepting, tone: toneOf(s.name).circle }))}
            edges={result.source.edges}
            initialId={result.source.initial}
          />
        )}
      </div>

      <div className="lg:col-span-2 bg-slate-950 border border-slate-800 rounded-xl overflow-auto p-3 space-y-2 min-h-0">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          {step.merged ? 'New states' : `Groups (${step.groups.length})`}
        </span>
        {step.groups.map((group, i) => (
          <div key={group.members.join()} className={clsx('border rounded-lg px-3 py-2 text-xs font-mono', GROUP_TONES[i % GROUP_TONES.length].chip)}>
            <span className="font-bold">{group.name}</span> = {`{${group.members.join(', ')}}`}
          </div>
        ))}
      </div>
    </div>
  );
};

/** Step-by-step NFA to DFA conversion and DFA minimisation. */
export const ConversionLab: React.FC<ConversionLabProps> = ({ machine, onClose, onLoad }) => {
  const [mode, setMode] = useState<Mode>('subset');
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const subset = useMemo(() => convertToDFA(machine), [machine]);
  const minimized = useMemo(() => minimizeMachine(machine), [machine]);
  const result = mode === 'subset' ? subset : minimized;
  const total = result.error ? 0 : result.steps.length;
  const atEnd = index >= total - 1;
  const playing = isPlaying && !atEnd;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), 1100);
    return () => clearTimeout(timer);
  }, [playing, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex((i) => Math.max(0, Math.min(i + 1, total - 1)));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, total]);

  const selectMode = (next: Mode) => {
    setMode(next);
    setIndex(0);
    setIsPlaying(false);
  };

  const controlButton =
    'flex items-center gap-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-medium text-xs py-2 px-3 rounded-lg border border-slate-700 transition-colors cursor-pointer';

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-label="Conversion lab"
        className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-6xl h-[85vh] flex flex-col p-4 gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Wand2 className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-bold text-slate-100 m-0 mr-2">Conversion Lab</h2>
            {(
              [
                ['subset', 'NFA to DFA'],
                ['minimize', 'Minimise DFA'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                onClick={() => selectMode(value)}
                className={clsx(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer',
                  mode === value ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40' : 'text-slate-400 border-transparent hover:text-slate-200'
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={onClose} title="Close" className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {result.error ? (
          <div className="flex-1 flex items-center justify-center text-sm text-amber-300">{result.error}</div>
        ) : (
          <>
            <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-sky-300">{result.steps[index].title}</span>
                <span className="font-mono text-slate-500">
                  Step {index + 1} / {total}
                </span>
              </div>
              <p className="text-xs text-slate-300 m-0 mt-1 leading-relaxed">{result.steps[index].detail}</p>
              <div className="h-1 bg-slate-800 rounded mt-2 overflow-hidden">
                <div
                  className={clsx('h-full transition-all duration-300', atEnd ? 'bg-emerald-400' : 'bg-sky-400')}
                  style={{ width: `${((index + 1) / total) * 100}%` }}
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto">
              {mode === 'subset' ? <SubsetView result={subset} index={index} /> : <MinimizeView result={minimized} index={index} />}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <button onClick={() => setIndex(Math.max(index - 1, 0))} disabled={index === 0} className={controlButton}>
                  <SkipBack className="w-3.5 h-3.5 text-sky-400" />
                  Back
                </button>
                <button
                  onClick={() => {
                    if (atEnd) setIndex(0);
                    setIsPlaying(!playing);
                  }}
                  className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs py-2 px-4 rounded-lg cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : atEnd ? 'Replay' : 'Play'}
                </button>
                <button onClick={() => setIndex(Math.min(index + 1, total - 1))} disabled={atEnd} className={controlButton}>
                  <SkipForward className="w-3.5 h-3.5 text-sky-400" />
                  Next
                </button>
              </div>
              <button onClick={() => onLoad(result.machine!)} className={controlButton}>
                <ArrowDownToLine className="w-3.5 h-3.5 text-emerald-400" />
                Load result onto canvas
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
