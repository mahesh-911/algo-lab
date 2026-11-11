import { useEffect, useRef, useState, type ReactNode } from 'react';
import { entryById, type Entry, type Group } from '../../reference/complexity';
import { recordAnswer, type QuizGroup, type QuizStats } from '../../reference/quiz';
import { TONE_LABELS } from '../../reference/tone';
import type { Category, QuizMode, ReferenceLabState, ReferenceSettings, ReferenceView } from '../../persist/labState';
import { save, saveSoon } from '../../persist/store';
import { useMeasurements } from '../../viz/reference/useMeasurements';
import { Layout } from '../Layout';
import { CheatSheet } from './CheatSheet';
import { EntryInspector } from './EntryInspector';
import { Quiz } from './Quiz';
import { QuizInspector } from './QuizInspector';

interface Props {
  initial: ReferenceLabState;
  active: boolean;
  view: ReferenceView;
  sidebar: ReactNode;
  headerActions: ReactNode;
  onSelect: (category: Category, id: string) => void;
}

/** Interview prep: the complexity cheat sheet and the quiz built from it. */
export function ReferenceLab({ initial, active, view, sidebar, headerActions, onSelect }: Props) {
  const s0 = initial.settings;
  const [group, setGroup] = useState<Group | 'all'>(s0.group);
  const [query, setQuery] = useState(s0.query);
  const [entryId, setEntryId] = useState<string | null>(s0.entryId);
  const [quizGroups, setQuizGroups] = useState<QuizGroup[]>(s0.quizGroups);
  const [quizCount, setQuizCount] = useState(s0.quizCount);
  const [quizMode, setQuizMode] = useState<QuizMode>(s0.quizMode);
  const [stats, setStats] = useState<QuizStats>(initial.stats);
  const measures = useMeasurements();
  const searchRef = useRef<HTMLInputElement>(null);

  const settings: ReferenceSettings = { view, group, query, entryId, quizGroups, quizCount, quizMode };
  const settingsJson = JSON.stringify(settings);
  useEffect(() => { saveSoon('reference-settings', settings, 300); }, [settingsJson]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!active || view !== 'cheatsheet') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, view]);

  const onAnswer = (id: string, right: boolean) => setStats((s) => { const next = recordAnswer(s, id, right); void save('quiz-stats', next); return next; });
  const resetStats = () => {
    if (!window.confirm('Forget which quiz questions you have answered and missed?')) return;
    setStats({});
    void save('quiz-stats', {});
  };
  const lookUp = (id: string) => { setEntryId(id); setQuery(''); setGroup('all'); onSelect('reference', 'cheatsheet'); };
  const openLab = (e: Entry) => { if (e.lab) onSelect(e.lab.category, e.lab.id); };

  const main = (
    <div className="main">
      <div className="panel" hidden={view !== 'cheatsheet'}>
        <CheatSheet group={group} setGroup={setGroup} query={query} setQuery={setQuery} entryId={entryId} setEntryId={setEntryId} searchRef={searchRef} />
      </div>
      <div className="panel" hidden={view !== 'quiz'}>
        <Quiz active={active && view === 'quiz'} groups={quizGroups} setGroups={setQuizGroups} count={quizCount} setCount={setQuizCount}
          mode={quizMode} setMode={setQuizMode} stats={stats} onAnswer={onAnswer} onLookUp={lookUp} />
      </div>
    </div>
  );

  const controls = view === 'cheatsheet' ? (
    <div className="controls">
      <div className="row legend-row">
        <span className="note">Colour bands:</span>
        {Object.entries(TONE_LABELS).map(([tone, label]) => <span key={tone} className={`cost t-${tone}`}>{label}</span>)}
        <span className="note">Costs are time unless marked; n = items, V/E = vertices/edges, m = pattern or second string length.</span>
      </div>
    </div>
  ) : (
    <div className="controls">
      <div className="row"><span className="note">Answer with <kbd>1</kbd>–<kbd>4</kbd>, go on with <kbd>Enter</kbd>, flip flashcards with <kbd>Space</kbd>. Progress is saved in this browser.</span></div>
    </div>
  );

  return (
    <Layout
      headerActions={headerActions}
      sidebar={sidebar}
      main={main}
      inspector={view === 'cheatsheet'
        ? <EntryInspector entry={entryId ? entryById(entryId) ?? null : null} measures={measures.byId} onMeasure={measures.run} onOpenLab={openLab} />
        : <QuizInspector stats={stats} onReset={resetStats} />}
      controls={controls}
    />
  );
}
