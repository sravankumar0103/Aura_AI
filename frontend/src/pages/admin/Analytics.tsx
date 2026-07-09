import { useEffect, useState } from "react";
import { BarChart, Donut, LineChart } from "../../components/charts";
import { emotionMeta } from "../../lib/emotion";
import { attendanceTrend, emotionDistribution, leaderboard, moodTrend } from "../../data/service";

const shortDay = (d: string) => d.slice(5); // MM-DD

function moodLabel(score: number) {
  if (score > 0.3) return { text: "Positive", color: "#5EE6B8" };
  if (score < -0.3) return { text: "Needs care", color: "#FB7185" };
  return { text: "Neutral", color: "#8B93A7" };
}

export default function Analytics() {
  const [trend, setTrend] = useState<any[]>([]);
  const [mood, setMood] = useState<any[]>([]);
  const [emotions, setEmotions] = useState<any[]>([]);
  const [board, setBoard] = useState<any[]>([]);

  useEffect(() => {
    attendanceTrend(14).then(setTrend);
    moodTrend(14).then(setMood);
    emotionDistribution().then(setEmotions);
    leaderboard().then(setBoard);
  }, []);

  const avgMood = mood.length ? mood.reduce((s, m) => s + m.score * m.count, 0) / Math.max(1, mood.reduce((s, m) => s + m.count, 0)) : 0;
  const ml = moodLabel(avgMood);
  const donutData = emotions.map((e) => ({ label: e.emotion, value: e.count, color: emotionMeta(e.emotion).color }));
  const maxHours = Math.max(1, ...board.map((b) => b.total_hours));

  return (
    <div className="space-y-5">
      <div className="grid lg:grid-cols-2 gap-5">
        <Card title="Attendance — last 14 days" hint="People present per day">
          <BarChart data={trend.map((t) => ({ label: shortDay(t.day), value: t.present }))} accent="#5EB8F0" />
        </Card>

        <Card title="Team wellbeing trend" hint={<span>Avg mood · now <b style={{ color: ml.color }}>{ml.text}</b></span>}>
          <LineChart
            data={mood.map((m) => ({ label: shortDay(m.day), value: m.score }))}
            color={ml.color} yMin={-1} yMax={1} zeroLine
          />
          <p className="text-[10px] text-[var(--text-faint)] mt-1">+1 = happy · 0 = neutral · −1 = low. Aggregated from check-in emotions.</p>
        </Card>

        <Card title="Average hours — last 14 days" hint="Completed days only">
          <LineChart data={trend.map((t) => ({ label: shortDay(t.day), value: t.avgHours }))} color="#F5B968" suffix="h" />
        </Card>

        <Card title="Mood mix" hint="All check-in emotions">
          {donutData.length ? <Donut data={donutData} /> : <Empty />}
        </Card>
      </div>

      <Card title="Participation" hint="Total hours per person">
        {board.length ? (
          <div className="space-y-2.5">
            {board.slice(0, 10).map((b, i) => (
              <div key={b.user_id} className="flex items-center gap-3">
                <span className="w-5 text-xs text-[var(--text-faint)]">{i + 1}</span>
                <div className="w-36 truncate font-600 text-sm">{b.name}<div className="text-xs text-[var(--text-faint)] font-400">{b.days_present} days</div></div>
                <div className="flex-1 h-6 rounded-lg bg-white/[0.03] overflow-hidden">
                  <div className="h-full rounded-lg flex items-center justify-end pr-2 text-xs font-700 text-[#14101f]"
                    style={{ width: `${Math.max(8, (b.total_hours / maxHours) * 100)}%`, background: "var(--aura)" }}>{b.total_hours}h</div>
                </div>
              </div>
            ))}
          </div>
        ) : <Empty />}
      </Card>
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="p-5 rounded-xl bg-white/[0.02] border border-[var(--border)]">
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="font-600">{title}</h3>
        {hint && <span className="text-xs text-[var(--text-faint)]">{hint}</span>}
      </div>
      {children}
    </div>
  );
}
function Empty() {
  return <div className="text-sm text-[var(--text-faint)] py-8 text-center">Not enough data yet.</div>;
}
