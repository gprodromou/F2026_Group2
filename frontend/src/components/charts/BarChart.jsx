// BarChart.jsx: a horizontal bar chart, e.g. minutes by workout type (Bogdan C, week 8, RQ15).
// It only draws numbers it is given and knows nothing about the API, so the history screen
// and the dashboard can both use it.
//
//   <BarChart
//     title="Minutes by workout type"                   // name of the chart, read by screen readers
//     data={[{ label: 'Running', value: 90 }, { label: 'Yoga', value: 30 }]}
//     formatValue={(v) => `${v} min`}                   // text at the end of each bar
//     valueTitle="Minutes"                              // title of the value axis
//   />
//
// The bars are a real list (one item per bar), so a screen reader reads "Running 90 min".
// Each bar's length is its share of the longest one, so the longest always fills the track.
// Bars are drawn in the order they are given.

import './charts.css';

export default function BarChart({ title, data = [], formatValue = (v) => String(v), valueTitle }) {
  const longest = Math.max(0, ...data.map((d) => Number(d.value) || 0));

  return (
    <figure className="chart bar-chart">
      <ul className="bar-chart__bars" aria-label={title}>
        {data.map((d) => {
          const value = Number(d.value) || 0;
          // at least 4% so a very small bar can still be seen
          const percent = longest ? Math.max(4, Math.round((value / longest) * 100)) : 0;
          return (
            <li className="bar-chart__bar" key={d.label}>
              <span className="bar-chart__label">{d.label}</span>
              <span className="bar-chart__track" aria-hidden="true">
                <span className="bar-chart__fill" style={{ width: `${percent}%` }} />
              </span>
              <span className="bar-chart__value">{formatValue(value)}</span>
            </li>
          );
        })}
      </ul>
      {valueTitle && <figcaption className="chart__axis-title chart__axis-title--x">{valueTitle}</figcaption>}
    </figure>
  );
}
