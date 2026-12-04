// TemplateForm.test.jsx: checks the admin form that creates and edits templates.
// The API is replaced by a fake, so no server is needed.

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import TemplateForm from '../pages/admin/TemplateForm';

// The fake API: get gives back an existing goal template, post and put record the call.
const mockApi = {
  get: jest.fn(() =>
    Promise.resolve({ goal_template_id: 5, template_name: 'Run 5 km', goal_type: 'distance', description: 'Slowly' })
  ),
  post: jest.fn(() => Promise.resolve({ exerciseTemplateId: 1 })),
  put: jest.fn(() => Promise.resolve({ updated: true })),
};

jest.mock('../api/client', () => ({ useApi: () => mockApi }));

// Opens the form at the given address; after a save the form goes to the list ("list page").
function showForm(address) {
  render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="/admin/templates/new" element={<TemplateForm />} />
        <Route path="/admin/templates/:kind/:id/edit" element={<TemplateForm />} />
        <Route path="/admin/templates" element={<p>list page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  mockApi.get.mockClear();
  mockApi.post.mockClear();
  mockApi.put.mockClear();
});

test('refuses an empty name and sends nothing', () => {
  showForm('/admin/templates/new');

  fireEvent.click(screen.getByText('Save template'));

  expect(screen.getByText('Template name is required')).toBeTruthy();
  expect(mockApi.post).not.toHaveBeenCalled();
});

test('saves a valid exercise plan and goes back to the list', async () => {
  showForm('/admin/templates/new');

  fireEvent.change(screen.getByLabelText('Template name'), { target: { value: 'Leg day' } });
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Strength' } });
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Squats and lunges' } });
  fireEvent.click(screen.getByText('Save template'));

  await waitFor(() =>
    expect(mockApi.post).toHaveBeenCalledWith('/admin/exercise-plans', {
      templateName: 'Leg day',
      category: 'Strength',
      description: 'Squats and lunges',
    })
  );
  expect(await screen.findByText('list page')).toBeTruthy();
});

test('a goal template also needs a goal type', () => {
  showForm('/admin/templates/new');

  fireEvent.change(screen.getByLabelText('Kind'), { target: { value: 'goal' } });
  fireEvent.change(screen.getByLabelText('Template name'), { target: { value: 'Run 10 km' } });
  fireEvent.click(screen.getByText('Save template'));

  expect(screen.getByText('Goal type is required')).toBeTruthy();
  expect(mockApi.post).not.toHaveBeenCalled();
});

test('edit: loads the template, then saves the changes with PUT', async () => {
  showForm('/admin/templates/goal/5/edit');

  // The boxes start with the saved values.
  const name = await screen.findByDisplayValue('Run 5 km');
  expect(mockApi.get).toHaveBeenCalledWith('/admin/goal-templates/5');
  expect(screen.getByLabelText('Goal type').value).toBe('distance');

  fireEvent.change(name, { target: { value: 'Run 10 km' } });
  fireEvent.click(screen.getByText('Save template'));

  await waitFor(() =>
    expect(mockApi.put).toHaveBeenCalledWith('/admin/goal-templates/5', {
      templateName: 'Run 10 km',
      goalType: 'distance',
      description: 'Slowly',
    })
  );
  expect(await screen.findByText('list page')).toBeTruthy();
});