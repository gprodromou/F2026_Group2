// DataTable.test.jsx: tests for the admin data table (NFR05).
//   - the plan's test: it sorts by a column and pages through more rows than fit on one page
//   - clicking the same column again turns the order round; numbers sort as numbers
//   - an empty table shows a message; a column can switch sorting off and draw its own cell
//   - the helper functions (sortRows, pageRows, pageCount) on their own

import { render, screen, fireEvent, within } from '@testing-library/react';
import DataTable, { sortRows, pageRows, pageCount } from '../components/admin/DataTable';

// 23 made-up users: more than fit on one page of 10.
const USERS = Array.from({ length: 23 }, (_, i) => ({
  user_id: i + 1,
  name: `User ${String.fromCharCode(65 + ((i * 7) % 23))}`, // names in a mixed-up order
  workouts: (i * 5) % 17,
}));

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'workouts', label: 'Workouts' },
];

// The text of the first cell in every row of the table body, top to bottom.
function firstColumn() {
  const body = screen.getAllByRole('rowgroup')[1];
  return within(body).getAllByRole('row').map((row) => within(row).getAllByRole('cell')[0].textContent);
}

function columnButton(name) {
  return screen.getByRole('button', { name: new RegExp(`^${name}`) });
}

test('sorts by a column when its title is clicked, and back the other way on a second click', () => {
  render(<DataTable columns={COLUMNS} rows={USERS} rowKey="user_id" pageSize={10} />);

  fireEvent.click(columnButton('Name'));
  expect(firstColumn().slice(0, 3)).toEqual(['User A', 'User B', 'User C']);
  expect(screen.getByRole('columnheader', { name: /Name/ }).getAttribute('aria-sort')).toBe('ascending');

  fireEvent.click(columnButton('Name'));
  expect(firstColumn()[0]).toBe('User W');
  expect(screen.getByRole('columnheader', { name: /Name/ }).getAttribute('aria-sort')).toBe('descending');
});

test('pages through more rows than fit on one page', () => {
  render(<DataTable columns={COLUMNS} rows={USERS} rowKey="user_id" pageSize={10} initialSort={{ key: 'name', direction: 'asc' }} />);

  // Page 1: rows 1-10, "Previous" switched off.
  expect(firstColumn()).toHaveLength(10);
  expect(screen.getByText('Page 1 of 3 (1–10 of 23)')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Previous' }).disabled).toBe(true);

  // Page 2: the next ten, starting where page 1 stopped.
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(firstColumn()[0]).toBe('User K');
  expect(screen.getByText('Page 2 of 3 (11–20 of 23)')).toBeTruthy();

  // Page 3: only the 3 left over, "Next" switched off.
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(firstColumn()).toEqual(['User U', 'User V', 'User W']);
  expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(true);

  // Sorting again goes back to page 1.
  fireEvent.click(columnButton('Workouts'));
  expect(screen.getByText('Page 1 of 3 (1–10 of 23)')).toBeTruthy();
});

test('numbers sort as numbers, so 10 comes after 9', () => {
  const rows = [{ id: 1, n: 10 }, { id: 2, n: 9 }, { id: 3, n: 100 }];
  render(<DataTable columns={[{ key: 'n', label: 'Count' }]} rows={rows} />);
  fireEvent.click(columnButton('Count'));
  expect(firstColumn()).toEqual(['9', '10', '100']);
});

test('no paging buttons when everything fits on one page', () => {
  render(<DataTable columns={COLUMNS} rows={USERS.slice(0, 4)} rowKey="user_id" pageSize={10} />);
  expect(firstColumn()).toHaveLength(4);
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
});

test('an empty table shows a message instead of a blank area', () => {
  render(<DataTable columns={COLUMNS} rows={[]} emptyText="No users yet." />);
  expect(screen.getByText('No users yet.')).toBeTruthy();
});

test('a column can switch sorting off and draw its own cell', () => {
  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'actions', label: 'Actions', sortable: false, render: (row) => <button type="button">Delete {row.name}</button> },
  ];
  render(<DataTable columns={columns} rows={USERS.slice(0, 2)} rowKey="user_id" />);
  expect(screen.queryByRole('button', { name: /^Actions/ })).toBeNull(); // plain title, not a button
  expect(screen.getByRole('button', { name: `Delete ${USERS[0].name}` })).toBeTruthy();
});

describe('helper functions', () => {
  test('sortRows returns a sorted copy and leaves the original list alone', () => {
    const rows = [{ name: 'b' }, { name: 'A' }, { name: '' }, { name: 'c' }];
    const sorted = sortRows(rows, [{ key: 'name' }], { key: 'name', direction: 'asc' });
    expect(sorted.map((r) => r.name)).toEqual(['A', 'b', 'c', '']);       // empty goes last
    expect(rows.map((r) => r.name)).toEqual(['b', 'A', '', 'c']);         // original unchanged
    const desc = sortRows(rows, [{ key: 'name' }], { key: 'name', direction: 'desc' });
    expect(desc.map((r) => r.name)).toEqual(['c', 'b', 'A', '']);         // still last
  });

  test('pageCount and pageRows split a list into pages', () => {
    expect(pageCount(23, 10)).toBe(3);
    expect(pageCount(20, 10)).toBe(2);
    expect(pageCount(0, 10)).toBe(1);
    expect(pageRows([1, 2, 3, 4, 5], 2, 2)).toEqual([3, 4]);
    expect(pageRows([1, 2, 3, 4, 5], 3, 2)).toEqual([5]);
  });
});
