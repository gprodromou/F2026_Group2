// TemplateList.test.jsx: checks the admin template list screen.
// The API is replaced by a fake, so no server is needed.

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import TemplateList from '../pages/admin/TemplateList';

// The fake API: get gives back one exercise plan and one goal template, del records the call.
const mockApi = {
  get: jest.fn((path) =>
    Promise.resolve(
      path === '/admin/exercise-plans'
        ? [{ exercise_template_id: 1, template_name: 'Leg day', category: 'strength', description: '' }]
        : [{ goal_template_id: 1, template_name: 'Run 5 km', goal_type: 'distance', description: '' }]
    )
  ),
  del: jest.fn(() => Promise.resolve({ deleted: true })),
};

jest.mock('../api/client', () => ({ useApi: () => mockApi }));

function showScreen() {
  render(
    <MemoryRouter>
      <TemplateList />
    </MemoryRouter>
  );
}

beforeEach(() => {
  mockApi.del.mockClear();
});

test('lists both kinds of template', async () => {
  showScreen();
  expect(await screen.findByText('Leg day')).toBeTruthy();
  expect(screen.getByText('Run 5 km')).toBeTruthy();
  expect(screen.getByText('Exercise plan')).toBeTruthy();
  expect(screen.getByText('Goal')).toBeTruthy();
});

test('delete asks for confirmation first, then deletes', async () => {
  showScreen();
  await screen.findByText('Leg day');

  // Press the first Delete button (the Leg day row).
  fireEvent.click(screen.getAllByText('Delete')[0]);

  // The question is shown and nothing was deleted yet.
  expect(screen.getByText(/Are you sure/)).toBeTruthy();
  expect(mockApi.del).not.toHaveBeenCalled();

  // Confirm: now the API is called and the row disappears.
  fireEvent.click(screen.getByText('Yes, delete'));
  await waitFor(() => expect(mockApi.del).toHaveBeenCalledWith('/admin/exercise-plans/1'));
  await waitFor(() => expect(screen.queryByText('Leg day')).toBeNull());
});

test('closing the confirmation does not delete', async () => {
  showScreen();
  await screen.findByText('Run 5 km');

  fireEvent.click(screen.getAllByText('Delete')[1]); // the Run 5 km row
  fireEvent.click(screen.getByText('Close'));

  expect(mockApi.del).not.toHaveBeenCalled();
  expect(screen.getByText('Run 5 km')).toBeTruthy();
});

test('Edit opens the form for that template', async () => {
  render(
    <MemoryRouter initialEntries={['/admin/templates']}>
      <Routes>
        <Route path="/admin/templates" element={<TemplateList />} />
        <Route path="/admin/templates/:kind/:id/edit" element={<p>edit form</p>} />
      </Routes>
    </MemoryRouter>
  );
  await screen.findByText('Leg day');
  expect(screen.getAllByText('Edit').length).toBe(2);

  fireEvent.click(screen.getAllByText('Edit')[0]); // the Leg day row (A to Z, so it is first)
  expect(screen.getByText('edit form')).toBeTruthy();
});

test('Add template opens an empty form', async () => {
  render(
    <MemoryRouter initialEntries={['/admin/templates']}>
      <Routes>
        <Route path="/admin/templates" element={<TemplateList />} />
        <Route path="/admin/templates/new" element={<p>new form</p>} />
      </Routes>
    </MemoryRouter>
  );
  await screen.findByText('Leg day');

  fireEvent.click(screen.getByText('Add template'));
  expect(screen.getByText('new form')).toBeTruthy();
});

test('the templates sit in the shared DataTable: sorted by name, and a click on Name turns the order round', async () => {
  showScreen();
  await screen.findByText('Leg day');
  const names = () => screen.getAllByRole('row').slice(1).map((row) => row.cells[0].textContent);

  expect(screen.getByRole('table', { name: 'All templates' })).toBeTruthy();
  expect(names()).toEqual(['Leg day', 'Run 5 km']);           // A to Z when the screen opens

  fireEvent.click(screen.getByRole('button', { name: /^Name/ }));
  expect(names()).toEqual(['Run 5 km', 'Leg day']);           // Z to A after one click
});