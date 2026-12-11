import { ArcElement, BarController, BarElement, CategoryScale, Chart as ChartJS, DoughnutController, Legend, LinearScale, Tooltip } from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { CHART_COLORS } from './data';

ChartJS.register(ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Legend, LinearScale, Tooltip);

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const baseOptions = () => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: reduceMotion() ? false : { duration: 400 },
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } } },
});

const summary = (labels, values) => labels.map((l, i) => `${l}: ${values[i]}`).join(', ');

// Doughnut with a text fallback; shows an empty note when every value is 0.
export function DoughnutChart({ title, labels, values }) {
    const total = values.reduce((a, b) => a + b, 0);
    if (!total) return <p className="dash-chart__empty">No data yet.</p>;
    return (
        <div className="dash-chart">
            <Doughnut
                role="img"
                aria-label={`${title}. ${summary(labels, values)}`}
                data={{ labels, datasets: [{ data: values, backgroundColor: CHART_COLORS, borderColor: '#fff', borderWidth: 2 }] }}
                options={{ ...baseOptions(), cutout: '62%' }}
            />
        </div>
    );
}

// Grouped bar chart: `datasets` = [{ label, values }]
export function BarChart({ title, labels, datasets }) {
    const total = datasets.reduce((a, d) => a + d.values.reduce((x, y) => x + y, 0), 0);
    if (!total) return <p className="dash-chart__empty">No data yet.</p>;
    return (
        <div className="dash-chart">
            <Bar
                role="img"
                aria-label={`${title}. ${datasets.map((d) => `${d.label}: ${summary(labels, d.values)}`).join('. ')}`}
                data={{
                    labels,
                    datasets: datasets.map((d, i) => ({ label: d.label, data: d.values, backgroundColor: CHART_COLORS[i], borderRadius: 4, maxBarThickness: 28 })),
                }}
                options={{
                    ...baseOptions(),
                    scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } },
                }}
            />
        </div>
    );
}
