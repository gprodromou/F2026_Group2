// in one table (Bogdan C's DataTable since week 7: sortable columns, 10 rows a page), each row with an Edit and a Delete button.
// Delete first asks "Are you sure?" and only calls the API after the admin confirms.
// Edit and "Add template" open the template form (TemplateForm.jsx, week 7).

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../../api/client';
import { Button, Modal, Spinner } from '../../components/ui';
import DataTable from '../../components/admin/DataTable';

// The two kinds of template: their label, their endpoint, and the names of their columns in the database.
const KINDS = {
  exercise: {
    label: 'Exercise plan',
    path: '/admin/exercise-plans',
    idField: 'exercise_template_id',
    typeField: 'category',
  },
  goal: {
    label: 'Goal',
    path: '/admin/goal-templates',
    idField: 'goal_template_id',
    typeField: 'goal_type',
  },
};

// Turns the list the server sends into rows that look the same for both kinds.
function toRows(kind, list) {
  if (!Array.isArray(list)) return [];
  return list.map((item) => ({
    kind,
    id: item[KINDS[kind].idField],
    name: item.template_name,
    type: item[KINDS[kind].typeField],
    description: item.description || '',
  }));
}

export default function TemplateList() {
  const api = useApi();
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);       // all templates, both kinds
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');     // a message to show if a request fails
  const [toDelete, setToDelete] = useState(null); // the row waiting for confirmation, or null

  // When the screen opens: ask the server for both lists at the same time.
  useEffect(() => {
    async function load() {
      try {
        const [exercise, goal] = await Promise.all([
          api.get(KINDS.exercise.path),
          api.get(KINDS.goal.path),
        ]);
        setRows([...toRows('exercise', exercise), ...toRows('goal', goal)]);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [api]);

  // The admin pressed "Yes, delete" in the confirmation window.
  async function confirmDelete() {
    try {
      await api.del(`${KINDS[toDelete.kind].path}/${toDelete.id}`);
      // Remove the row from the screen without asking the server for the lists again.
      setRows(rows.filter((row) => !(row.kind === toDelete.kind && row.id === toDelete.id)));
    } catch (err) {
      setError(err.message);
    }
    setToDelete(null); // close the confirmation window
  }

  // The table's columns. Kind shows the label ("Exercise plan" / "Goal") and sorts by it too.
  // Actions has no sorting: it only holds the Edit and Delete buttons.
  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'kind', label: 'Kind', render: (row) => KINDS[row.kind].label, sortValue: (row) => KINDS[row.kind].label },
    { key: 'type', label: 'Type' },
    { key: 'description', label: 'Description' },
    {
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (row) => (
        <>
          <Button variant="secondary" onClick={() => navigate(`/admin/templates/${row.kind}/${row.id}/edit`)}>
            Edit
          </Button>
          <Button variant="secondary" onClick={() => setToDelete(row)}>
            Delete
          </Button>
        </>
      ),
    },
  ];

  if (loading) return <Spinner label="Loading templates..." />;

  return (
    <section>
      <h1>Templates</h1>

      <Button onClick={() => navigate('/admin/templates/new')}>Add template</Button>

      {error && <p role="alert">{error}</p>}

      {/* Bogdan C's DataTable (week 7): click a column title to sort, Previous / Next to page. */}
      <DataTable
        caption="All templates"
        columns={columns}
        rows={rows}
        rowKey={(row) => `${row.kind}-${row.id}`}
        pageSize={10}
        emptyText="No templates yet."
        initialSort={{ key: 'name', direction: 'asc' }}
      />

      {/* The confirmation window. "Close" (from Modal) cancels, "Yes, delete" goes ahead. */}
      <Modal open={toDelete !== null} title="Delete template" onClose={() => setToDelete(null)}>
        {toDelete && <p>Are you sure you want to delete "{toDelete.name}"?</p>}
        <Button onClick={confirmDelete}>Yes, delete</Button>
      </Modal>
    </section>
  );
}