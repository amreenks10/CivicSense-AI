import React, { useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { fetchAnalyticsData, fetchMasterTickets } from '../services/api';
import { CATEGORIES } from '../constants/categories';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const INK = '#a1a1a8';
const GRID = 'rgba(255,255,255,0.06)';

const baseOptions = (horizontal = false) => ({
  responsive: true,
  maintainAspectRatio: false,
  indexAxis: horizontal ? 'y' : 'x',
  plugins: {
    legend: { display: false },
    tooltip: { backgroundColor: '#1b1c20', borderColor: '#34373d', borderWidth: 1, titleColor: '#ededee', bodyColor: '#a1a1a8', padding: 10, cornerRadius: 6, displayColors: false },
  },
  scales: {
    x: { ticks: { color: INK, font: { family: 'Geist' }, precision: 0 }, grid: { color: horizontal ? GRID : 'transparent' }, border: { color: GRID } },
    y: { ticks: { color: INK, font: { family: 'Geist' }, precision: 0 }, grid: { color: horizontal ? 'transparent' : GRID }, border: { color: GRID } },
  },
});

const catLabel = (k) => CATEGORIES.find((c) => c.value === k || c.value.replace('-', '_') === k)?.label || k.replace(/_/g, ' ');

function ChartCard({ title, sub, children, height = 280 }) {
  return (
    <div className="glass-card" style={{ padding: '1.4rem', minWidth: 0 }}>
      <h3 style={{ fontSize: '1rem' }}>{title}</h3>
      {sub && <p style={{ fontSize: '0.82rem', color: 'var(--text-dim)', marginTop: '0.2rem' }}>{sub}</p>}
      <div style={{ height, marginTop: '1rem' }}>{children}</div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [tickets, setTickets] = useState([]);

  useEffect(() => {
    fetchAnalyticsData().then(setData).catch(console.error);
    fetchMasterTickets('all', 'pui').then((r) => setTickets(r.tickets || [])).catch(() => {});
  }, []);

  const byCity = useMemo(() => {
    const m = {};
    tickets.filter((t) => t.status !== 'resolved').forEach((t) => { const c = t.city || 'Other'; m[c] = (m[c] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [tickets]);

  if (!data) {
    return (
      <div className="page">
        <div className="glass-card skeleton" style={{ height: 120, marginBottom: '1rem' }} />
        <div className="glass-card skeleton" style={{ height: 320 }} />
      </div>
    );
  }

  const { metrics, categoryDistribution, puiHistogram } = data;
  const cats = Object.entries(categoryDistribution).filter(([, v]) => v > 0);

  return (
    <div className="page">
      <section style={{ marginBottom: '2rem', maxWidth: 720 }}>
        <p className="eyebrow" style={{ marginBottom: '0.85rem' }}>Impact</p>
        <h1 className="display" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.2rem)' }}>What your reports <em>add up to</em></h1>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>
          Live numbers from across the platform — and how the technology behind it compares with earlier systems.
        </p>
      </section>

      {/* KPIs */}
      <div className="glass-card stat-strip kpis" style={{ marginBottom: '1.5rem' }}>
        {[
          ['Duplicate reports merged', `${metrics.deduplicationRatePercent}%`, `${metrics.totalRawComplaints} reports → ${metrics.totalMasterTickets} tickets`],
          ['Average severity', `${metrics.averageVsi}`, 'out of 10, from photos'],
          ['Photo matches description', `${(metrics.averageMccvScore * 100).toFixed(0)}%`, 'helps filter fake reports'],
          ['Urgent right now', metrics.activeHighPuiAlerts, 'critical-priority tickets'],
          ['Resolved', metrics.resolvedCount, 'closed with proof'],
        ].map(([k, v, sub]) => (
          <div key={k}>
            <div className="eyebrow" style={{ fontSize: '0.66rem' }}>{k}</div>
            <div className="display" style={{ fontSize: '2.3rem', marginTop: '0.15rem' }}>{v}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>{sub}</div>
          </div>
        ))}
      </div>

      <div className="chart-grid" style={{ marginBottom: '1.5rem' }}>
        <ChartCard title="Reports by type" sub="What citizens report most">
          <Bar
            options={baseOptions(true)}
            data={{
              labels: cats.map(([k]) => catLabel(k)),
              datasets: [{ data: cats.map(([, v]) => v), backgroundColor: '#c9f26b', borderRadius: 4, barThickness: 18 }],
            }}
          />
        </ChartCard>
        <ChartCard title="Tickets by priority" sub="Most tickets land in the high band">
          <Bar
            options={baseOptions()}
            data={{
              labels: puiHistogram.map((h) => h.range.replace(/^[^(]*\(|\)$/g, '')),
              datasets: [{ data: puiHistogram.map((h) => h.count), backgroundColor: ['#5fd39a', '#8ab4f8', '#f2b45c', '#f2766b'], borderRadius: 4, barThickness: 36 }],
            }}
          />
        </ChartCard>
        <ChartCard title="Open tickets by city" sub="Where crews are needed now">
          {byCity.length ? (
            <Bar
              options={baseOptions(true)}
              data={{
                labels: byCity.map(([c]) => c),
                datasets: [{ data: byCity.map(([, n]) => n), backgroundColor: '#8ab4f8', borderRadius: 4, barThickness: 14 }],
              }}
            />
          ) : (
            <p style={{ color: 'var(--text-muted)' }}>No open tickets.</p>
          )}
        </ChartCard>
      </div>

      {/* Benchmark */}
      <div className="glass-card" style={{ padding: '1.4rem' }}>
        <h3 style={{ fontSize: '1rem' }}>Compared with earlier approaches</h3>
        <p style={{ fontSize: '0.82rem', color: 'var(--text-dim)', marginTop: '0.2rem' }}>Evaluated on 3,000 annotated civic images (paper §V).</p>
        <div style={{ overflowX: 'auto', marginTop: '1rem' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Approach</th>
                <th>Detection accuracy<br /><span>mAP@0.5</span></th>
                <th>Fewer duplicate tickets</th>
                <th>Checks photo vs. text</th>
                <th>Speed<br /><span>per image</span></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>SpotGarbage (AlexNet CNN)</td><td>74.2%</td><td>—</td>
                <td><X size={15} color="var(--accent-rose)" /> Image only</td><td>320 ms</td>
              </tr>
              <tr>
                <td>YOLOv8 on its own</td><td>84.6%</td><td>—</td>
                <td><X size={15} color="var(--accent-rose)" /> Boxes only</td><td>18 ms</td>
              </tr>
              <tr className="ours">
                <td>Civic Sense <span className="badge" style={{ marginLeft: 6 }}>Ours</span></td><td>89.4%</td><td>58.3%</td>
                <td><Check size={15} color="var(--accent-emerald)" /> Yes</td><td>42 ms</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
