// LineChart.jsx: a line chart, e.g. calories burned per day (Bogdan C, week 8, RQ15).
// Drawn as SVG (the same kind of picture as the icons), with no charting library: the
// project needs one line and two axes, so one small file is easier to explain and adds
// no new package. It only draws numbers it is given and knows nothing about the API.
//
//   <LineChart
//     title="Calories burned per day"
//     data={[{ label: '10 Nov', value: 300 }, { label: '12 Nov', value: 450 }]}  // oldest first
//     xTitle="Day"  yTitle="Calories (kcal)"
//   />
//
// Parts of the picture: the y axis with round numbers (niceTicks), light grid lines,
// the x axis with the labels (only about 7 of them when there are many points), the
// line through the points, and a dot on each point with its value as a tooltip.

import { niceTicks, labelsToShow } from './scale';
import './charts.css';

// The drawing area inside the SVG, in SVG units (the picture scales to the box it is in).
const WIDTH = 600;
const HEIGHT = 260;
const PAD = { top: 16, right: 20, bottom: 52, left: 64 };

export default function LineChart({ title, data = [], xTitle, yTitle, formatValue = (v) => String(v) }) {
  const values = data.map((d) => Number(d.value) || 0);
  const ticks = niceTicks(Math.max(0, ...values));
  const top = ticks[ticks.length - 1];

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  // x: points spread evenly; one point sits in the middle. y: 0 at the bottom, `top` at the top.
  const x = (i) => PAD.left + (data.length === 1 ? plotW / 2 : (i * plotW) / (data.length - 1));
  const y = (v) => PAD.top + plotH - (v / top) * plotH;

  const line = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const shown = new Set(labelsToShow(data.length));

  // A short text version of the chart for screen readers, e.g. "10 Nov: 300, 12 Nov: 450".
  const summary = data.map((d, i) => `${d.label}: ${formatValue(values[i])}`).join(', ');

  return (
    <figure className="chart line-chart">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`${title}. ${summary}`} className="line-chart__svg">
        {/* y axis: grid line and number for each tick */}
        {ticks.map((t) => (
          <g key={t} className="line-chart__tick">
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(t)} y2={y(t)} className="line-chart__grid" />
            <text x={PAD.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="line-chart__tick-label">
              {t.toLocaleString('en-US')}
            </text>
          </g>
        ))}

        {/* x axis line and the labels under it */}
        <line x1={PAD.left} x2={WIDTH - PAD.right} y1={PAD.top + plotH} y2={PAD.top + plotH} className="line-chart__axis" />
        {data.map((d, i) =>
          shown.has(i) ? (
            <text key={d.label} x={x(i)} y={PAD.top + plotH + 18} textAnchor="middle" className="line-chart__tick-label">
              {d.label}
            </text>
          ) : null
        )}

        {/* axis titles */}
        {xTitle && (
          <text x={PAD.left + plotW / 2} y={HEIGHT - 6} textAnchor="middle" className="line-chart__axis-title">{xTitle}</text>
        )}
        {yTitle && (
          <text x={14} y={PAD.top + plotH / 2} textAnchor="middle" transform={`rotate(-90 14 ${PAD.top + plotH / 2})`}
            className="line-chart__axis-title">{yTitle}</text>
        )}

        {/* the line and its points */}
        {data.length > 1 && <polyline points={line} className="line-chart__line" />}
        {data.map((d, i) => (
          <circle key={d.label} cx={x(i)} cy={y(values[i])} r="4.5" className="line-chart__point">
            <title>{`${d.label}: ${formatValue(values[i])}`}</title>
          </circle>
        ))}
      </svg>
    </figure>
  );
}
