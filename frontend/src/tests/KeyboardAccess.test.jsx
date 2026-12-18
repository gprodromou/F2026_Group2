// KeyboardAccess.test.jsx: week 9 (Bogdan C), cross-browser and keyboard fixes (NFR05).
//   1. Modal: focus moves in, Tab stays inside, Escape closes, focus goes back to the opener.
//   2. Skip link: the first Tab stop of every page frame, pointing at the content.
//   3. DateSelect: the invisible calendar input is not a Tab stop (the three dropdowns are).
//   4. The CSS files: no focus ring is removed without a replacement, the body margin is gone,
//      the high-contrast rule is there, and nothing uses a positive tabindex.
// The CSS checks read the .css and .jsx files as text, because jsdom does not apply stylesheets.

import fs from 'fs';
import path from 'path';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import Layout from '../components/Layout';
import AuthLayout from '../components/AuthLayout';
import AppShell from '../components/AppShell';
import DateSelect from '../components/DateSelect';
import { AuthProvider } from '../state/AuthContext';

// ---------- 1. Modal ----------

function Opener({ onClose = () => {} }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Delete user</button>
      <Modal
        open={open}
        title="Delete user"
        onClose={() => { onClose(); setOpen(false); }}
      >
        <p>Are you sure?</p>
        <Button>Yes, delete</Button>
      </Modal>
    </>
  );
}

describe('Modal keyboard behaviour', () => {
  test('stays out of the page while closed, and is named by its title when open', () => {
    render(<Opener />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Delete user' }));
    expect(screen.getByRole('dialog', { name: 'Delete user' })).toBeInTheDocument();
  });

  test('moves the focus into the window when it opens', () => {
    render(<Opener />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete user' }));
    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  test('Escape closes it, calls onClose once, and gives the focus back to the opener', () => {
    const onClose = jest.fn();
    render(<Opener onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Delete user' });
    opener.focus();
    fireEvent.click(opener);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  test('Tab from the last control goes round to the first, and Shift+Tab back to the last', () => {
    render(<Opener />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete user' }));
    const dialog = screen.getByRole('dialog');
    const yes = screen.getByRole('button', { name: 'Yes, delete' });
    const close = screen.getByRole('button', { name: 'Close' });

    close.focus();
    fireEvent.keyDown(close, { key: 'Tab' });
    expect(yes).toHaveFocus();

    fireEvent.keyDown(yes, { key: 'Tab', shiftKey: true });
    expect(close).toHaveFocus();

    dialog.focus();
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(close).toHaveFocus();
  });

  test('Tab between the two controls in the middle is left to the browser', () => {
    render(<Opener />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete user' }));
    const yes = screen.getByRole('button', { name: 'Yes, delete' });
    yes.focus();
    const notCancelled = fireEvent.keyDown(yes, { key: 'Tab' });
    expect(notCancelled).toBe(true); // preventDefault was not called
  });

  test('the Close button and a click on the dark area still close it', () => {
    render(<Opener />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete user' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Delete user' }));
    fireEvent.click(screen.getByRole('dialog').parentElement); // the backdrop
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

// ---------- 2. Skip link ----------

function renderFrame(element, path = '/') {
  localStorage.clear();
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route element={element}>
            <Route path={path} element={<p>Page content</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Skip link', () => {
  const frames = [
    ['Layout', <Layout />],
    ['AuthLayout', <AuthLayout />],
  ];

  test.each(frames)('%s: the first link on the page is "Skip to main content"', (name, element) => {
    renderFrame(element);
    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveTextContent('Skip to main content');
  });

  test.each(frames)('%s: the skip link points at an element that exists and can take focus', (name, element) => {
    const { container } = renderFrame(element);
    const target = screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href');
    expect(target).toBe('#main-content');
    const main = container.querySelector(target);
    expect(main).not.toBeNull();
    expect(main.getAttribute('tabindex')).toBe('-1');
    expect(main).toHaveTextContent('Page content');
  });

  test('AppShell: the skip link comes first and points at the <main> element', () => {
    localStorage.clear();
    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <AppShell title="Goals"><p>Page content</p></AppShell>
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getAllByRole('link')[0]).toHaveTextContent('Skip to main content');
    const main = container.querySelector('#main-content');
    expect(main.tagName).toBe('MAIN');
    expect(main).toHaveTextContent('Page content');
  });
});

// ---------- 3. DateSelect ----------

describe('DateSelect keyboard behaviour', () => {
  function renderDate() {
    return render(
      <DateSelect
        ids={{ day: 'd', month: 'm', year: 'y' }}
        value={{ day: '', month: '', year: '' }}
        onChange={() => {}}
        years={[2026, 2025]}
        min="2025-01-01"
        max="2026-12-31"
      />
    );
  }

  test('the invisible calendar input is not in the Tab order', () => {
    renderDate();
    expect(screen.getByLabelText('Choose from a calendar')).toHaveAttribute('tabindex', '-1');
  });

  test('the Day, Month and Year dropdowns are in the Tab order', () => {
    renderDate();
    ['Day', 'Month', 'Year'].forEach((name) => {
      const select = screen.getByLabelText(name);
      expect(select.tagName).toBe('SELECT');
      expect(select.getAttribute('tabindex')).toBeNull();
    });
  });
});

// ---------- 4. The style sheets and the source files ----------

const SRC = path.resolve(__dirname, '..');

function filesUnder(dir, extension) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'tests' ? [] : filesUnder(full, extension);
    return full.endsWith(extension) ? [full] : [];
  });
}

// The innermost { } blocks of a style sheet, as [selector, body]. Comments are cut out first.
function cssRules(text) {
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2]]);
}

const CODE_FOCUS = ['.modal:focus', '.layout__main:focus, .auth-layout__main:focus, .app-shell__main:focus'];

describe('Focus styles and page base', () => {
  const cssFiles = filesUnder(SRC, '.css');

  test('every rule that takes a focus ring away puts something else visible in its place', () => {
    const problems = [];
    cssFiles.forEach((file) => {
      cssRules(fs.readFileSync(file, 'utf8')).forEach(([selector, body]) => {
        const isFocusRule = /:focus(-visible)?(?![\w-])/.test(selector);
        const removesOutline = /outline:\s*none/.test(body);
        if (!isFocusRule || !removesOutline) return;
        const hasRing = /box-shadow:\s*(?!none)/.test(body);
        // these are only ever focused by code (the pop-up window, the skip link target), never by Tab
        const focusedByCodeOnly = CODE_FOCUS.includes(selector.replace(/\s+/g, ' '));
        // the open list of a dropdown highlights the chosen row with a background instead
        const isListOption = /\boption\b/.test(selector) && /background/.test(body);
        if (!hasRing && !isListOption && !focusedByCodeOnly) problems.push(`${path.relative(SRC, file)}: ${selector}`);
      });
    });
    expect(problems).toEqual([]);
  });

  test('the Services dropdown items get a ring when they are reached with the keyboard', () => {
    const css = fs.readFileSync(path.join(SRC, 'components/Layout.css'), 'utf8');
    const rule = cssRules(css).find(([s, b]) => s === '.nav-dropdown__item:focus-visible' && /box-shadow/.test(b));
    expect(rule).toBeDefined();
  });

  test('base.css removes the 8px body margin and keeps a ring in high-contrast mode', () => {
    const css = fs.readFileSync(path.join(SRC, 'styles/base.css'), 'utf8');
    const rules = cssRules(css);
    const body = rules.find(([s]) => s === 'body');
    expect(body[1]).toMatch(/margin:\s*0/);
    const forced = rules.find(([s]) => s === ':focus-visible');
    expect(css).toMatch(/@media \(forced-colors: active\)/);
    expect(forced[1]).toMatch(/outline:[^;]*solid CanvasText/);
  });

  test('App.jsx loads base.css after the tokens', () => {
    const app = fs.readFileSync(path.join(SRC, 'App.jsx'), 'utf8');
    expect(app.indexOf("./styles/tokens.css")).toBeGreaterThan(-1);
    expect(app.indexOf("./styles/base.css")).toBeGreaterThan(app.indexOf("./styles/tokens.css"));
  });

  test('no component uses a positive tabindex, which would break the natural Tab order', () => {
    const offenders = filesUnder(SRC, '.jsx')
      .filter((file) => /tabIndex=\{?["']?[1-9]/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  test('the old hand-made history bar styles are gone (the BarChart replaced them in week 8)', () => {
    const css = fs.readFileSync(path.join(SRC, 'pages/WorkoutList.css'), 'utf8');
    expect(css).not.toMatch(/\.history-bar/);
  });
});
