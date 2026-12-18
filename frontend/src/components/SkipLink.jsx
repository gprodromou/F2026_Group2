// SkipLink.jsx: the "Skip to main content" link (Bogdan C, week 9).
// It is the first thing the Tab key reaches on every page. It is invisible until it has the focus,
// then it appears in the top left corner. Pressing Enter jumps over the logo and the menu straight
// to the content (the element with id="main-content" in Layout, AuthLayout and AppShell), so a
// keyboard user does not have to Tab through up to ten header links on every page.

import './SkipLink.css';

export const MAIN_CONTENT_ID = 'main-content';

export default function SkipLink() {
  return (
    <a href={`#${MAIN_CONTENT_ID}`} className="skip-link">
      Skip to main content
    </a>
  );
}
