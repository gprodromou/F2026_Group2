// Charts.test.jsx: the line and bar chart components (Bogdan C, week 8, RQ15, UC08).
//   - the plan's test: a known series is drawn with the correct axis labels
//   - bars: order, length as a share of the longest, the text at the end of each bar
//   - helpers: round axis numbers (niceTicks), fewer x labels on long series (labelsToShow),
//     calories per day for the history screen (caloriesByDay)
//   - the history screen draws both charts from the workouts that are shown

import { render, screen, within } from '@testing-library/react';
import { BarChart, LineChart, niceTicks, labelsToShow } from '../components/charts';
import { caloriesByDay } from '../pages/WorkoutList';

const WEEK = [
  { label: '1 Dec', value: 300 },
  { label: '2 Dec', value: 0 },
  { label: '3 Dec', value: 450 },
  { label: '4 Dec', value: 520 },
];

describe('LineChart', () => {
  test('draws a known series with the correct axis labels', () => {
    const { container } = render(
      <LineChart title="Calories burned per day" data={WEEK} xTitle="Day" yTitle="Calories (kcal)" />
    );
    // x axis: one label per day; axis titles
    WEEK.forEach((d) => expect(screen.getByText(d.label)).toBeTruthy());
    expect(screen.getByText('Day')).toBeTruthy();
    expect(screen.getByText('Calories (kcal)')).toBeTruthy();
    // y axis: round numbers from 0 to just above the biggest value (520)
    const ticks = [...container.querySelectorAll('.line-chart__tick text')].map((t) => t.textContent);
    expect(ticks).toEqual(['0', '200', '400', '600']);
    // one point per value, and the line through them
    expect(container.querySelectorAll('circle')).toHaveLength(4);
    expect(container.querySelector('polyline')).not.toBeNull();
  });

  test('a higher value is drawn higher up, and 0 sits on the x axis', () => {
    const { container } = render(<LineChart title="t" data={WEEK} />);
    const ys = [...container.querySelectorAll('circle')].map((c) => Number(c.getAttribute('cy')));
    expect(ys[3]).toBeLessThan(ys[2]);   // 520 above 450 (SVG y grows downwards)
    expect(ys[2]).toBeLessThan(ys[0]);   // 450 above 300
    const axisY = Number(container.querySelector('.line-chart__axis').getAttribute('y1'));
    expect(ys[1]).toBe(axisY);           // 0 kcal is on the axis
  });

  test('screen readers get the chart as text, and each point has a tooltip', () => {
    const { container } = render(
      <LineChart title="Calories burned per day" data={WEEK.slice(0, 2)} formatValue={(v) => `${v} kcal`} />
    );
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Calories burned per day. 1 Dec: 300 kcal, 2 Dec: 0 kcal');
    expect(container.querySelector('circle title').textContent).toBe('1 Dec: 300 kcal');
  });

  test('one day is one point, no line; no data does not crash', () => {
    const { container, rerender } = render(<LineChart title="t" data={[{ label: '1 Dec', value: 300 }]} />);
    expect(container.querySelectorAll('circle')).toHaveLength(1);
    expect(container.querySelector('polyline')).toBeNull();
    rerender(<LineChart title="t" data={[]} />);
    expect(container.querySelectorAll('circle')).toHaveLength(0);
  });
});

describe('BarChart', () => {
  const BARS = [
    { label: 'Strength & Resistance', value: 90 },
    { label: 'Boxing', value: 45 },
    { label: 'HIIT', value: 2 },
  ];

  test('draws one bar per value, in order, with its label and value', () => {
    render(<BarChart title="Minutes by workout type" data={BARS} formatValue={(v) => `${v} min`} valueTitle="Minutes" />);
    const bars = within(screen.getByRole('list', { name: 'Minutes by workout type' })).getAllByRole('listitem');
    expect(bars.map((b) => b.textContent)).toEqual(['Strength & Resistance90 min', 'Boxing45 min', 'HIIT2 min']);
    expect(screen.getByText('Minutes')).toBeTruthy(); // value axis title
  });

  test('bar length is the share of the longest bar, at least 4% so a tiny bar still shows', () => {
    const { container } = render(<BarChart title="t" data={BARS} />);
    const widths = [...container.querySelectorAll('.bar-chart__fill')].map((f) => f.style.width);
    expect(widths).toEqual(['100%', '50%', '4%']);
  });
});

describe('helpers', () => {
  test('niceTicks gives round numbers up to at least the biggest value', () => {
    expect(niceTicks(520)).toEqual([0, 200, 400, 600]);
    expect(niceTicks(100)).toEqual([0, 50, 100]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(niceTicks(0)).toEqual([0, 1]);   // nothing burned yet: still a usable axis
  });

  test('labelsToShow keeps about 7 labels on a long axis, always the first and the last', () => {
    expect(labelsToShow(5)).toEqual([0, 1, 2, 3, 4]);
    const shown = labelsToShow(30);
    expect(shown[0]).toBe(0);
    expect(shown[shown.length - 1]).toBe(29);
    expect(shown.length).toBeLessThanOrEqual(8);
  });

  test('caloriesByDay adds up each day, oldest first, and skips workouts with no calories', () => {
    const workouts = [
      { workout_date: '2026-11-10', calories_burned: 450 },
      { workout_date: '2026-11-02', calories_burned: 300 },
      { workout_date: '2026-11-10', calories_burned: 50 },
      { workout_date: '2026-11-05', calories_burned: null },
    ];
    expect(caloriesByDay(workouts)).toEqual([
      { label: '2 Nov', value: 300 },
      { label: '10 Nov', value: 500 },
    ]);
  });
});
