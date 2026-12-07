// dates.js: checks for the dates the user sends (NFR04).
// A date is text like '2026-11-30' (year-month-day). Written like this, two dates can be compared as text.

// Is this text a real date? '2026-11-30' is, but 'hello' and '2026-13-45' are not.
function isDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  // Make a date from the text. If the day or month is impossible, JavaScript moves it
  // (2026-13-45 becomes another day), so the text we get back is different from the one we sent.
  const date = new Date(text + 'T00:00:00Z');
  return !isNaN(date) && date.toISOString().slice(0, 10) === text;
}

// Checks a period. Gives back an error message, or null if the period is fine.
// "from" and "to" are optional here: only the ones that are given are checked.
function checkPeriod(from, to) {
  if ((from !== undefined && !isDate(from)) || (to !== undefined && !isDate(to))) {
    return 'Dates must look like 2026-11-30';
  }
  if (from !== undefined && to !== undefined && from > to) {
    return 'The start date (from) cannot be after the end date (to)';
  }
  return null;
}

module.exports = { isDate, checkPeriod };
