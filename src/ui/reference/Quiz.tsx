import { useCallback, useEffect, useState } from 'react';
import { makeQuiz, QUIZ_GROUPS, questionBank, type Question, type QuizGroup, type QuizStats } from '../../reference/quiz';
import { QUIZ_COUNTS, type QuizMode } from '../../persist/labState';

interface Props {
  active: boolean;
  groups: QuizGroup[];
  setGroups: (g: QuizGroup[]) => void;
  count: number;
  setCount: (n: number) => void;
  mode: QuizMode;
  setMode: (m: QuizMode) => void;
  stats: QuizStats;
  onAnswer: (id: string, right: boolean) => void;
  onLookUp: (entryId: string) => void;
}

interface Session { questions: Question[]; index: number; picked: number | null; flipped: boolean; results: boolean[]; mode: QuizMode }

const LETTERS = ['1', '2', '3', '4'];

export function Quiz({ active, groups, setGroups, count, setCount, mode, setMode, stats, onAnswer, onLookUp }: Props) {
  const [session, setSession] = useState<Session | null>(null);
  const bankSize = questionBank().filter((t) => groups.includes(t.group)).length;
  const missedEver = questionBank().filter((t) => groups.includes(t.group) && (stats[t.id]?.wrong ?? 0) > 0).map((t) => t.id);

  const start = useCallback((only?: string[]) => {
    const questions = makeQuiz({ count: only ? only.length : count, seed: Math.floor(Math.random() * 2 ** 31), groups, stats, only });
    if (questions.length) setSession({ questions, index: 0, picked: null, flipped: false, results: [], mode });
  }, [count, groups, stats, mode]);

  const q = session && session.index < session.questions.length ? session.questions[session.index] : null;
  const finished = session !== null && q === null;

  const answer = useCallback((right: boolean, picked: number | null) => {
    if (!session || !q) return;
    onAnswer(q.id, right);
    setSession({ ...session, picked: picked ?? q.answer, results: [...session.results, right] });
  }, [session, q, onAnswer]);
  const pick = useCallback((i: number) => { if (q && session?.picked === null) answer(i === q.answer, i); }, [q, session, answer]);
  const next = useCallback(() => { if (session && session.picked !== null) setSession({ ...session, index: session.index + 1, picked: null, flipped: false }); }, [session]);
  const flip = useCallback(() => { if (session && !session.flipped) setSession({ ...session, flipped: true }); }, [session]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!session) { if (e.key === 'Enter') { e.preventDefault(); start(); } return; }
      if (finished) { if (e.key === 'Enter') { e.preventDefault(); start(); } return; }
      if (!q) return;
      const answered = session.picked !== null;
      if (answered && (e.key === 'Enter' || e.key === 'ArrowRight')) { e.preventDefault(); next(); return; }
      if (session.mode === 'choice' && !answered) {
        const i = LETTERS.indexOf(e.key);
        if (i >= 0 && i < q.options.length) { e.preventDefault(); pick(i); }
      } else if (session.mode === 'flash' && !answered) {
        if (!session.flipped && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); flip(); }
        else if (session.flipped && e.key === '1') { e.preventDefault(); answer(false, null); }
        else if (session.flipped && e.key === '2') { e.preventDefault(); answer(true, null); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, session, q, finished, start, next, pick, flip, answer]);

  const toggleGroup = (g: QuizGroup) => {
    const nextGroups = groups.includes(g) ? groups.filter((x) => x !== g) : QUIZ_GROUPS.filter((x) => x === g || groups.includes(x));
    if (nextGroups.length) setGroups(nextGroups);
  };

  if (!session) {
    return (
      <div className="quiz">
        <div className="quiz-card setup">
          <h2>Complexity quiz</h2>
          <p className="note">Questions come straight from the cheat sheet, plus concept questions with explanations. Ones you miss come back more often. Answers are the usual tight bounds.</p>
          <fieldset>
            <legend>Topics</legend>
            <div className="chips">
              {QUIZ_GROUPS.map((g) => (
                <button key={g} className={groups.includes(g) ? 'chip active' : 'chip'} aria-pressed={groups.includes(g)} onClick={() => toggleGroup(g)}>{g}</button>
              ))}
            </div>
            <p className="note">{bankSize} questions in these topics.</p>
          </fieldset>
          <fieldset>
            <legend>Mode</legend>
            <div className="chips">
              <button className={mode === 'choice' ? 'chip active' : 'chip'} aria-pressed={mode === 'choice'} onClick={() => setMode('choice')}>Multiple choice</button>
              <button className={mode === 'flash' ? 'chip active' : 'chip'} aria-pressed={mode === 'flash'} onClick={() => setMode('flash')}>Flashcards</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Questions</legend>
            <div className="chips">
              {QUIZ_COUNTS.map((n) => <button key={n} className={count === n ? 'chip active' : 'chip'} aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
            </div>
          </fieldset>
          <div className="row">
            <button className="primary" onClick={() => start()}>Start quiz</button>
            {missedEver.length > 0 && <button onClick={() => start(missedEver.slice(0, 40))}>Practise the {missedEver.length} you&rsquo;ve missed before</button>}
          </div>
        </div>
      </div>
    );
  }

  if (finished) {
    const right = session.results.filter(Boolean).length;
    const missed = session.questions.filter((_, i) => !session.results[i]);
    return (
      <div className="quiz">
        <div className="quiz-card">
          <h2>{right} / {session.questions.length} correct</h2>
          <p className="note">{right === session.questions.length ? 'A clean sweep.' : 'The ones you missed will come up more often next time.'}</p>
          <div className="row">
            {missed.length > 0 && <button className="primary" onClick={() => start(missed.map((m) => m.id))}>Review the {missed.length} missed</button>}
            <button className={missed.length ? '' : 'primary'} onClick={() => start()}>New quiz</button>
            <button onClick={() => setSession(null)}>Change settings</button>
          </div>
          {missed.length > 0 && (
            <ol className="missed">
              {missed.map((m) => (
                <li key={m.id}>
                  <div>{m.prompt}</div>
                  <div className="answer">{m.options[m.answer]}</div>
                  <div className="note">{m.explanation}</div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    );
  }

  const answered = session.picked !== null;
  const lastRight = answered ? session.results[session.results.length - 1] : null;
  return (
    <div className="quiz">
      <div className="quiz-progress" aria-label={`Question ${session.index + 1} of ${session.questions.length}`}>
        {session.questions.map((_, i) => (
          <span key={i} className={i < session.results.length ? (session.results[i] ? 'dot right' : 'dot wrong') : i === session.index ? 'dot current' : 'dot'} />
        ))}
      </div>
      <div className="quiz-card">
        <p className="note">Question {session.index + 1} of {session.questions.length} · {q!.group}</p>
        <h2 className="prompt">{q!.prompt}</h2>
        {session.mode === 'choice' ? (
          <ol className="options">
            {q!.options.map((o, i) => {
              const cls = !answered ? '' : i === q!.answer ? 'right' : i === session.picked ? 'wrong' : 'dim';
              return (
                <li key={o}>
                  <button className={`option ${cls}`} onClick={() => pick(i)} disabled={answered} aria-keyshortcuts={LETTERS[i]}>
                    <kbd>{LETTERS[i]}</kbd> {o}
                  </button>
                </li>
              );
            })}
          </ol>
        ) : !session.flipped ? (
          <div className="row"><button className="primary" onClick={flip}>Show answer <kbd>Space</kbd></button></div>
        ) : (
          <div className="flash-back">
            <div className="answer">{q!.options[q!.answer]}</div>
            {!answered && (
              <div className="row">
                <button onClick={() => answer(false, null)}><kbd>1</kbd> I missed it</button>
                <button className="primary" onClick={() => answer(true, null)}><kbd>2</kbd> I knew it</button>
              </div>
            )}
          </div>
        )}
        {answered && (
          <div className={`feedback ${lastRight ? 'right' : 'wrong'}`}>
            {session.mode === 'choice' && <strong>{lastRight ? 'Right.' : `Not quite: it’s ${q!.options[q!.answer]}.`} </strong>}
            {q!.explanation}
          </div>
        )}
        {(answered || (session.mode === 'flash' && session.flipped)) && (
          <div className="row">
            {answered && <button className="primary" onClick={next}>{session.index + 1 < session.questions.length ? 'Next' : 'See results'} <kbd>Enter</kbd></button>}
            {q!.entryId && <button onClick={() => onLookUp(q!.entryId!)}>Look it up in the cheat sheet</button>}
          </div>
        )}
      </div>
    </div>
  );
}
