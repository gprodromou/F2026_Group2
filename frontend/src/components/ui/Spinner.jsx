// Spinner.jsx: the loading state (Bogdan C, week 8).
// A turning circle plus a short text, shown while a request is on its way, so the user sees
// that something is happening instead of an empty area (NFR05).
//
//   <Spinner label="Loading your goals…" />
//   <Spinner label="Loading progress..." size="small" />   // a small one inside a row
//
// role="status" makes screen readers read the text out. The circle is only decoration
// (aria-hidden), and it stops turning for people who switched off animations in their system.

import './Spinner.css';

export default function Spinner({ label = 'Loading…', size = 'medium', className = '' }) {
  return (
    <div className={`spinner spinner--${size} ${className}`.trim()} role="status">
      <span className="spinner__circle" aria-hidden="true" />
      <span className="spinner__label">{label}</span>
    </div>
  );
}
