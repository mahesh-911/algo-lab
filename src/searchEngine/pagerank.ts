export interface PageRankResult {
  iterations: Float64Array[]; // ranks after each iteration; iterations[0] is the uniform start
  deltas: number[];           // L1 change made by each iteration (deltas[0] = 0)
  converged: boolean;
  damping: number;
}

/**
 * Power iteration. Each round, every page passes `damping` of its rank along its links, split evenly;
 * the rest (and the rank of pages with no links) is shared by everyone: the random surfer's jump.
 */
export function pageRank(links: readonly (readonly number[])[], damping = 0.85, tolerance = 1e-6, maxIterations = 300): PageRankResult {
  const n = links.length;
  const iterations = [new Float64Array(n).fill(n ? 1 / n : 0)], deltas = [0];
  let converged = n === 0;
  for (let it = 0; it < maxIterations && !converged; it++) {
    const r = iterations[iterations.length - 1], next = new Float64Array(n);
    let dangling = 0;
    for (let u = 0; u < n; u++) {
      if (!links[u].length) { dangling += r[u]; continue; }
      const share = (damping * r[u]) / links[u].length;
      for (const v of links[u]) next[v] += share;
    }
    const base = (1 - damping) / n + (damping * dangling) / n;
    let delta = 0;
    for (let v = 0; v < n; v++) { next[v] += base; delta += Math.abs(next[v] - r[v]); }
    iterations.push(next);
    deltas.push(delta);
    converged = delta < tolerance;
  }
  return { iterations, deltas, converged, damping };
}
