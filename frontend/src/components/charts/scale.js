// scale.js: small helpers shared by the two charts (Bogdan C, week 8).

// Round numbers for the value axis, from 0 up to at least `max`, about `count` steps.
// The step is 1, 2 or 5 times a power of ten, so the axis reads 0, 200, 400, 600
// instead of 0, 187, 374, 561.   niceTicks(530) -> [0, 200, 400, 600]
export function niceTicks(max, count = 4) {
  const top = Number(max);
  if (!Number.isFinite(top) || top <= 0) return [0, 1];
  const rough = top / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough);
  const ticks = [];
  for (let value = 0; value < top + step; value += step) {
    ticks.push(Number(value.toFixed(10)));   // toFixed: no 0.30000000000000004
    if (value >= top) break;
  }
  return ticks;
}

// Which x labels to show when there are many points: about `most` of them, always the last.
// Long date axes would otherwise turn into an unreadable grey line.
export function labelsToShow(total, most = 7) {
  if (total <= most) return Array.from({ length: total }, (_, i) => i);
  const every = Math.ceil(total / most);
  const shown = [];
  for (let i = 0; i < total; i += every) shown.push(i);
  if (shown[shown.length - 1] !== total - 1) {
    // drop the one before the last if it would sit too close to it
    if (total - 1 - shown[shown.length - 1] < every) shown.pop();
    shown.push(total - 1);
  }
  return shown;
}
