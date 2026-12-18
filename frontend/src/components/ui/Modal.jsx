// Modal.jsx: the pop-up window in front of the page (the "Are you sure you want to delete?" boxes
// on the admin Users and Templates screens).
//
// Keyboard (Bogdan C, week 9). Before, the window only opened and closed with the mouse and the
// Tab key could walk out of it into the page behind it. Now:
//   - when it opens, the focus moves into the window (and a screen reader reads its title);
//   - Tab and Shift+Tab stay inside the window, going round from the last control to the first;
//   - Escape closes it;
//   - when it closes, the focus goes back to the button that opened it.
// Clicking the dark area outside the window still closes it, and "Close" still calls onClose.

import { useEffect, useId, useRef } from 'react';
import './Modal.css';
import Button from './Button';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// The hooks live in an inner component so that they only run while the window is open.
function ModalWindow({ title, onClose, children }) {
  const dialog = useRef(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement; // the button that was pressed to open the window
    dialog.current?.focus();
    return () => {
      // back to the opener, unless that button has been removed from the page in the meantime
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus();
    };
  }, []);

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCloseRef.current();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = Array.from(dialog.current.querySelectorAll(FOCUSABLE));
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialog.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => onCloseRef.current()}>
      <div
        ref={dialog}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
      >
        {title && <h3 id={titleId} className="modal__title">{title}</h3>}
        {children}
        <Button variant="secondary" onClick={() => onCloseRef.current()}>Close</Button>
      </div>
    </div>
  );
}

export default function Modal({ open, title, onClose, children }) {
  if (!open) return null;
  return <ModalWindow title={title} onClose={onClose}>{children}</ModalWindow>;
}
