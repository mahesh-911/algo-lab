import { statsSummary, type QuizStats } from '../../reference/quiz';

export function QuizInspector({ stats, onReset }: { stats: QuizStats; onReset: () => void }) {
  const s = statsSummary(stats);
  return (
    <div className="inspector">
      <h3>Your progress</h3>
      <dl>
        <dt>Questions seen</dt><dd>{s.seen} / {s.total}</dd>
        <dt>Answers given</dt><dd>{s.answered.toLocaleString()}</dd>
        <dt>Accuracy</dt><dd>{s.correctRate === null ? '—' : `${Math.round(s.correctRate * 100)}%`}</dd>
      </dl>
      <div className="meter" role="img" aria-label={`${s.seen} of ${s.total} questions seen`}>
        <span style={{ width: `${(100 * s.seen) / Math.max(1, s.total)}%` }} />
      </div>
      {s.weakest.length > 0 && (
        <>
          <h4>Most often missed</h4>
          <ol className="weak">
            {s.weakest.map((t) => (
              <li key={t.id}>
                <div>{t.prompt}</div>
                <div className="answer">{t.correct.length === 1 ? t.correct[0] : `e.g. ${t.correct[0]}`}</div>
                <div className="note">missed {stats[t.id].wrong} of {stats[t.id].seen}</div>
              </li>
            ))}
          </ol>
        </>
      )}
      <h4>Keys</h4>
      <p className="note"><kbd>1</kbd>–<kbd>4</kbd> answer · <kbd>Enter</kbd> next · <kbd>Space</kbd> flip a flashcard</p>
      {s.answered > 0 && <p><button onClick={onReset}>Reset quiz progress</button></p>}
    </div>
  );
}
