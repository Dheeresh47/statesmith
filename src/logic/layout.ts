/** Place states in columns by their distance from the start state. */
export function layeredLayout(
  ids: string[],
  edges: { source: string; target: string }[],
  initialId: string | null,
  columnGap = 220,
  rowGap = 140
): Record<string, { x: number; y: number }> {
  const depth = new Map<string, number>();
  const queue: string[] = [];
  const start = initialId ?? ids[0];
  if (start !== undefined) {
    depth.set(start, 0);
    queue.push(start);
  }
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const e of edges) {
      if (e.source === current && !depth.has(e.target)) {
        depth.set(e.target, depth.get(current)! + 1);
        queue.push(e.target);
      }
    }
  }

  const columns: string[][] = [];
  for (const id of ids) {
    const column = depth.get(id) ?? 0;
    (columns[column] ??= []).push(id);
  }

  const positions: Record<string, { x: number; y: number }> = {};
  const tallest = Math.max(1, ...columns.map((c) => c?.length ?? 0));
  columns.forEach((column, x) => {
    column.forEach((id, row) => {
      const offset = (tallest - column.length) / 2;
      // A slight stagger keeps long back edges from running through states.
      positions[id] = { x: 150 + x * columnGap, y: 150 + (row + offset) * rowGap + (x % 2) * 40 };
    });
  });
  return positions;
}
