// DataTable.jsx: one reusable table for the admin screens, with sorting and paging (Bogdan C, week 7).
// Written once and used by the admin template list, and by the admin users screen when it lands,
// so every admin table sorts, pages and looks the same (NFR05).
//
// How to use it:
//
//   const columns = [
//     { key: 'name', label: 'Name' },                              // sorts by row.name
//     { key: 'created', label: 'Created', sortValue: (r) => r.created_at },  // sort by another value
//     { key: 'actions', label: 'Actions', sortable: false, render: (r) => <Button>Delete</Button> },
//   ];
//   <DataTable columns={columns} rows={users} rowKey="user_id" pageSize={10} caption="Users" />
//
// The table does not fetch anything: the page gives it the rows, the table only decides the order
// and which page of them is on screen. Clicking a column title sorts by it (A to Z), clicking it
// again turns the order round (Z to A). Previous / Next move between pages.

import { useMemo, useState } from 'react';
import { Button, EmptyState } from '../ui';
import './DataTable.css';

// The value a row is sorted by: the column's own sortValue if it has one, else row[key].
function valueOf(column, row) {
  return column.sortValue ? column.sortValue(row) : row[column.key];
}

// Compares two values for sorting. Numbers as numbers (so 10 comes after 9), text A to Z
// without caring about capital letters ("numeric" puts "Week 2" before "Week 10").
// Empty values always go to the end, whichever way the table is sorted.
function compare(a, b) {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
}

// Returns a sorted COPY of the rows (the page's own list is never changed).
// sort is { key, direction: 'asc' | 'desc' } or null for "the order the page gave".
export function sortRows(rows, columns, sort) {
  if (!sort) return rows.slice();
  const column = columns.find((c) => c.key === sort.key);
  if (!column) return rows.slice();
  const sign = sort.direction === 'desc' ? -1 : 1;
  return rows.slice().sort((x, y) => {
    const a = valueOf(column, x);
    const b = valueOf(column, y);
    const aEmpty = a === null || a === undefined || a === '';
    const bEmpty = b === null || b === undefined || b === '';
    if (aEmpty || bEmpty) return compare(a, b); // empty stays last, not flipped by desc
    return sign * compare(a, b);
  });
}

// How many pages, and the rows on one page. Pages are counted from 1. There is always at
// least one page, so an empty table still says "Page 1 of 1".
export function pageCount(total, pageSize) {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function pageRows(rows, page, pageSize) {
  const start = (page - 1) * pageSize;
  return rows.slice(start, start + pageSize);
}

export default function DataTable({
  columns,
  rows = [],
  rowKey = 'id',          // a field name, or a function row => key
  pageSize = 10,
  caption,                // the table's name, read out by screen readers
  emptyText = 'Nothing to show yet.',
  initialSort = null,     // e.g. { key: 'name', direction: 'asc' }
}) {
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => sortRows(rows, columns, sort), [rows, columns, sort]);
  const pages = pageCount(sorted.length, pageSize);
  // If rows were deleted and the page we were on no longer exists, show the last page instead.
  const current = Math.min(page, pages);
  const visible = pageRows(sorted, current, pageSize);

  // Click on a column title: sort by it A to Z, or turn the order round if it is already sorted.
  function sortBy(key) {
    setSort((old) =>
      old && old.key === key
        ? { key, direction: old.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' }
    );
    setPage(1); // a new order starts from the first page
  }

  const keyOf = (row) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey]);
  const first = sorted.length === 0 ? 0 : (current - 1) * pageSize + 1;
  const last = Math.min(current * pageSize, sorted.length);

  return (
    <div className="data-table">
      {/* The table sits in its own box that scrolls sideways on a narrow screen. */}
      <div className="data-table__scroll">
        <table className="data-table__table">
          {caption && <caption className="data-table__caption">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((column) => {
                const sortable = column.sortable !== false;
                const active = sort && sort.key === column.key;
                // aria-sort tells screen readers which column the table is sorted by.
                const ariaSort = active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined;
                return (
                  <th key={column.key} scope="col" aria-sort={ariaSort}>
                    {sortable ? (
                      <button type="button" className="data-table__sort" onClick={() => sortBy(column.key)}>
                        {column.label}
                        <span className="data-table__arrow" aria-hidden="true">
                          {active ? (sort.direction === 'asc' ? '▲' : '▼') : '↕'}
                        </span>
                      </button>
                    ) : (
                      column.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td className="data-table__empty" colSpan={columns.length}>
                  <EmptyState title={emptyText} />
                </td>
              </tr>
            ) : (
              visible.map((row) => (
                <tr key={keyOf(row)}>
                  {columns.map((column) => (
                    <td key={column.key}>{column.render ? column.render(row) : row[column.key]}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Paging: only shown when there is more than one page. */}
      {pages > 1 && (
        <nav className="data-table__pager" aria-label="Table pages">
          <Button variant="secondary" disabled={current === 1} onClick={() => setPage(current - 1)}>
            Previous
          </Button>
          <span className="data-table__status" aria-live="polite">
            Page {current} of {pages} ({first}–{last} of {sorted.length})
          </span>
          <Button variant="secondary" disabled={current === pages} onClick={() => setPage(current + 1)}>
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}
