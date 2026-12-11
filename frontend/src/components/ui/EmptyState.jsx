// EmptyState.jsx: the empty and error states (Bogdan C, week 8).
// Shown instead of a blank area when a list has nothing in it, or when it could not be loaded.
// It says what is going on and, if there is one, offers the next step as a button or link (NFR05).
//
//   <EmptyState title="You have not set any goals yet." message="Add your first one on the left." />
//   <EmptyState title="No exercise plans yet." action={<Link to="/">Back home</Link>} />
//   <EmptyState tone="error" title="Could not load the exercise plans." action={<Button onClick={retry}>Try again</Button>} />
//
// tone="error" uses role="alert", so a screen reader reads it out at once.

import './EmptyState.css';

// Two small line icons in the petrol style: an empty tray, and a warning sign for errors.
function Icon({ tone }) {
  return (
    <svg className="empty-state__icon" viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {tone === 'error' ? (
        <>
          <path d="M12 3 2.5 20h19L12 3Z" />
          <path d="M12 10v4.5" />
          <path d="M12 17.2v.1" />
        </>
      ) : (
        <>
          <path d="M3 13.5 5.5 5h13L21 13.5V19H3v-5.5Z" />
          <path d="M3 13.5h5l1.5 2.5h5l1.5-2.5h5" />
        </>
      )}
    </svg>
  );
}

export default function EmptyState({ title, message, action, tone = 'empty', className = '' }) {
  return (
    <div className={`empty-state empty-state--${tone} ${className}`.trim()} role={tone === 'error' ? 'alert' : undefined}>
      <Icon tone={tone} />
      <p className="empty-state__title">{title}</p>
      {message && <p className="empty-state__message">{message}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
