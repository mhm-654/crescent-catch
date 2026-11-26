import { useEffect, useState } from "react";
import { api, API_URL } from "../lib/api";
import { pct } from "../lib/format";

type Score = Awaited<ReturnType<typeof api.scorecard>>;

export function Scorecard({ refreshKey }: { refreshKey: number }) {
  const [score, setScore] = useState<Score | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!API_URL) return;
    api.scorecard().then(setScore).catch((e) => setError((e as Error).message));
  }, [refreshKey]);

  return (
    <section className="card">
      <p className="eyebrow">4 · Scorecard</p>
      <h2>How well each criterion matches reports</h2>
      {!API_URL && <p className="small muted">Connect a back end to see live scores.</p>}
      {error && <p className="warn small">{error}</p>}
      {score && (
        <>
          <p className="small muted">{score.usable} usable reports (clear-sky, not impossible).</p>
          <table>
            <thead>
              <tr>
                <th>Criterion</th>
                <th>Accuracy</th>
                <th>Brier</th>
              </tr>
            </thead>
            <tbody>
              {score.scores.map((s) => (
                <tr key={s.criterion}>
                  <td>{s.criterion}</td>
                  <td>{s.accuracy === null ? "—" : pct(s.accuracy)}</td>
                  <td>{s.brier === null ? "—" : s.brier.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
