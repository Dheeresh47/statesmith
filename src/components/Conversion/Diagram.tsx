import React from 'react';
import { clsx } from 'clsx';
import type { Edge } from '../../logic/conversion';
import { layeredLayout } from '../../logic/layout';

export interface DiagramNode {
  id: string;
  isAccepting: boolean;
  tone?: string; // Tailwind classes for the circle
}

interface DiagramProps {
  nodes: DiagramNode[];
  edges: Edge[];
  initialId: string;
  /** Only these are drawn; the layout still reserves room for the rest. */
  visibleNodes?: number;
  visibleEdges?: number;
  activeEdge?: { source: string; symbol: string };
}

const RADIUS = 26;

/** A small read-only state diagram. */
export const Diagram: React.FC<DiagramProps> = ({
  nodes,
  edges,
  initialId,
  visibleNodes = nodes.length,
  visibleEdges = edges.length,
  activeEdge,
}) => {
  const positions = layeredLayout(nodes.map((n) => n.id), edges, initialId, 170, 120);
  const points = Object.values(positions);
  const minX = Math.min(...points.map((p) => p.x)) - 90;
  const minY = Math.min(...points.map((p) => p.y)) - 100;
  const width = Math.max(...points.map((p) => p.x)) - minX + 80;
  const height = Math.max(...points.map((p) => p.y)) - minY + 80;

  // One arrow per pair of states, labelled with all of its symbols.
  const pairs = new Map<string, { source: string; target: string; symbols: string[]; active: boolean }>();
  edges.slice(0, visibleEdges).forEach((e) => {
    const key = JSON.stringify([e.source, e.target]);
    const pair = pairs.get(key) ?? { source: e.source, target: e.target, symbols: [], active: false };
    pair.symbols.push(e.symbol);
    pair.active ||= activeEdge?.source === e.source && activeEdge.symbol === e.symbol;
    pairs.set(key, pair);
  });

  return (
    <svg viewBox={`${minX} ${minY} ${width} ${height}`} className="w-full h-full" role="img" aria-label="State diagram">
      <defs>
        {[
          ['arrow', '#64748b'],
          ['arrow-active', '#38bdf8'],
        ].map(([id, color]) => (
          <marker key={id} id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
          </marker>
        ))}
      </defs>

      {[...pairs.values()].map((pair) => {
        const a = positions[pair.source];
        const b = positions[pair.target];
        let path: string;
        let labelX: number;
        let labelY: number;

        if (pair.source === pair.target) {
          path = `M ${a.x - 14} ${a.y - 22} C ${a.x - 45} ${a.y - 82}, ${a.x + 45} ${a.y - 82}, ${a.x + 14} ${a.y - 22}`;
          labelX = a.x;
          labelY = a.y - 72;
        } else {
          const length = Math.hypot(b.x - a.x, b.y - a.y);
          const ux = (b.x - a.x) / length;
          const uy = (b.y - a.y) / length;
          // Bend every arrow a little so opposite directions do not overlap.
          const bend = Math.min(70, length * 0.18);
          const cx = (a.x + b.x) / 2 + uy * bend;
          const cy = (a.y + b.y) / 2 - ux * bend;
          const trim = (from: { x: number; y: number }, by: number) => {
            const d = Math.hypot(cx - from.x, cy - from.y);
            return { x: from.x + ((cx - from.x) / d) * by, y: from.y + ((cy - from.y) / d) * by };
          };
          const start = trim(a, RADIUS);
          const end = trim(b, RADIUS + 2);
          path = `M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}`;
          labelX = (start.x + 2 * cx + end.x) / 4;
          labelY = (start.y + 2 * cy + end.y) / 4;
        }

        const label = pair.symbols.join(', ');
        return (
          <g key={`${pair.source}>${pair.target}`}>
            <path
              d={path}
              fill="none"
              stroke={pair.active ? '#38bdf8' : '#64748b'}
              strokeWidth={pair.active ? 3 : 1.5}
              markerEnd={`url(#${pair.active ? 'arrow-active' : 'arrow'})`}
              className={clsx(pair.active && 'animated-edge-path')}
            />
            <rect
              x={labelX - label.length * 3.8 - 6}
              y={labelY - 9}
              width={label.length * 7.6 + 12}
              height={18}
              rx={9}
              className={pair.active ? 'fill-sky-500' : 'fill-slate-900 stroke-slate-700'}
            />
            <text
              x={labelX}
              y={labelY + 4}
              textAnchor="middle"
              className={clsx('text-[12px] font-mono font-bold', pair.active ? 'fill-slate-950' : 'fill-slate-200')}
            >
              {label}
            </text>
          </g>
        );
      })}

      {nodes.slice(0, visibleNodes).map((node) => {
        const { x, y } = positions[node.id];
        const tone = node.tone ?? 'fill-slate-900 stroke-slate-600';
        return (
          <g key={node.id} className="diagram-node">
            {node.id === initialId && (
              <line x1={x - RADIUS - 30} y1={y} x2={x - RADIUS - 2} y2={y} stroke="#fbbf24" strokeWidth={2.5} markerEnd="url(#arrow)" />
            )}
            <circle cx={x} cy={y} r={RADIUS} strokeWidth={2} className={clsx('transition-all duration-300', tone)} />
            {node.isAccepting && <circle cx={x} cy={y} r={RADIUS - 5} fill="none" strokeWidth={1.5} className="stroke-emerald-400" />}
            <text x={x} y={y + 5} textAnchor="middle" className="text-[14px] font-mono font-bold fill-slate-100">
              {node.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
