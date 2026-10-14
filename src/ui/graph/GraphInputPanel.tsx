import { useRef, useState } from 'react';
import { MAX_GRAPH_EDGES, MAX_GRAPH_NODES } from '../../core/graph/generators';
import { parseGraph, type GraphParseResult } from '../../core/graph/parseGraph';
import type { GraphCustomInput } from '../../persist/labState';

const EXAMPLE = `# One edge per line: from to [weight]
A B 4
A C 2
B C 5
B D 10
C E 3
E D 4
D F 11`;

interface Props { current: GraphCustomInput | null; onUse: (input: Omit<GraphCustomInput, 'version'>) => void }

export function GraphInputPanel({ current, onUse }: Props) {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [directed, setDirected] = useState(current?.directed ?? false);
  const [result, setResult] = useState<GraphParseResult | null>(null);

  const check = () => { const r = parseGraph(textRef.current?.value ?? '', directed); setResult(r); return r; };
  const use = () => {
    const r = check();
    if (r.ok) onUse({ graph: r.graph, text: textRef.current?.value ?? '', directed });
  };
  const loadFile = async (file: File | undefined) => {
    if (!file || !textRef.current) return;
    textRef.current.value = await file.text();
    setResult(parseGraph(textRef.current.value, directed));
  };

  return (
    <div className="custom">
      <p className="note">
        One edge per line: <code>A B</code> or <code>A B 4</code> with a weight. <code>A -&gt; B 4</code> and commas also work.
        A name on its own adds an isolated node; <code>#</code> starts a comment.
        Up to {MAX_GRAPH_NODES.toLocaleString()} nodes and {MAX_GRAPH_EDGES.toLocaleString()} edges.
      </p>
      <textarea ref={textRef} spellCheck={false} defaultValue={current?.text ?? EXAMPLE} onInput={() => setResult(null)} aria-label="Graph edges" />
      <div className="row">
        <label><input type="checkbox" checked={directed} onChange={(e) => { setDirected(e.target.checked); setResult(null); }} /> Directed edges</label>
        <button onClick={use}>Use this graph</button>
        <button onClick={check}>Check</button>
        <label className="file-btn">
          Load from file…
          <input type="file" accept=".txt,.csv,text/plain" onChange={(e) => { void loadFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {current && <span className="note">Current custom graph: {current.graph.labels.length} nodes, {current.graph.edges.length} edges (saved)</span>}
      </div>
      {result && !result.ok && <p className="error">{result.error}</p>}
      {result?.ok && (
        <p className="note">
          {result.stats.nodes} nodes, {result.stats.edges} edges, {result.graph.directed ? 'directed' : 'undirected'},{' '}
          {result.graph.weighted ? 'weighted' : 'unweighted (every edge counts as 1)'}.
          {result.stats.selfLoops > 0 && ` ${result.stats.selfLoops} self-loop(s) kept; they are not drawn.`}
        </p>
      )}
    </div>
  );
}
