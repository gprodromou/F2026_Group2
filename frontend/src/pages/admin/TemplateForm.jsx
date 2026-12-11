// TemplateForm.jsx: the admin form that creates or edits a template (RQ19, RQ20, UC11, UC12).
//   /admin/templates/new                    create: the admin picks the kind first
//   /admin/templates/exercise/3/edit        edit exercise plan 3
//   /admin/templates/goal/5/edit            edit goal template 5
// It saves through the week 3 and week 4 endpoints (POST to create, PUT to edit),
// and checks the fields with the shared helpers in lib/validate.js, not its own rules.
// After a save it goes back to the list (TemplateList, week 5).

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApi } from '../../api/client';
import { Button, Input, FormError, Spinner } from '../../components/ui';
import { required, validateForm } from '../../lib/validate';

// The two kinds of template: their endpoint, the label of their "type" field,
// the name the server expects for that field, and its column in the database.
const KINDS = {
  exercise: {
    label: 'Exercise plan',
    path: '/admin/exercise-plans',
    typeLabel: 'Category',
    typeKey: 'category',
    typeColumn: 'category',
    typeRequired: false, // the week 3 route accepts a plan without a category
  },
  goal: {
    label: 'Goal',
    path: '/admin/goal-templates',
    typeLabel: 'Goal type',
    typeKey: 'goalType',
    typeColumn: 'goal_type',
    typeRequired: true, // the week 4 route refuses a goal template without a goal type (400)
  },
};

const LIST_PATH = '/admin/templates';

// The checks, built from the shared helpers. The type is only required for goal templates.
function rulesFor(kind) {
  const rules = { name: (v) => required(v, 'Template name') };
  if (KINDS[kind].typeRequired) rules.type = (v) => required(v, KINDS[kind].typeLabel);
  return rules;
}

export default function TemplateForm() {
  const api = useApi();
  const navigate = useNavigate();
  const params = useParams(); // { kind, id } when editing, {} when creating
  const editing = Boolean(params.id);

  const [kind, setKind] = useState(editing ? params.kind : 'exercise');
  const [values, setValues] = useState({ name: '', type: '', description: '' });
  const [errors, setErrors] = useState({});     // one message per field that failed
  const [formError, setFormError] = useState(''); // a message from the server
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);

  // Editing: load the template, so the boxes start with its current values.
  useEffect(() => {
    if (!editing || !KINDS[params.kind]) return;
    async function load() {
      try {
        const row = await api.get(`${KINDS[params.kind].path}/${params.id}`);
        setValues({
          name: row.template_name || '',
          type: row[KINDS[params.kind].typeColumn] || '',
          description: row.description || '',
        });
      } catch (err) {
        setFormError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [api, editing, params.kind, params.id]);

  // An address like /admin/templates/banana/1/edit
  if (!KINDS[kind]) {
    return (
      <section>
        <h1>Template not found</h1>
        <Link to={LIST_PATH}>Back to templates</Link>
      </section>
    );
  }

  function handleChange(event) {
    setValues({ ...values, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError('');

    // Check the fields first; nothing is sent while one is wrong.
    const found = validateForm(values, rulesFor(kind));
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const info = KINDS[kind];
    const body = {
      templateName: values.name.trim(),
      [info.typeKey]: values.type.trim(),
      description: values.description.trim(),
    };

    setSaving(true);
    try {
      if (editing) {
        await api.put(`${info.path}/${params.id}`, body);
      } else {
        await api.post(info.path, body);
      }
      navigate(LIST_PATH); // saved: back to the list
    } catch (err) {
      setFormError(err.message);
      setSaving(false);
    }
  }

  if (loading) return <Spinner label="Loading template..." />;

  const info = KINDS[kind];

  return (
    <section>
      <h1>{editing ? 'Edit template' : 'New template'}</h1>

      <form onSubmit={handleSubmit} noValidate>
        {/* The kind can only be chosen when creating: an exercise plan cannot turn into a goal. */}
        {editing ? (
          <p>Kind: {info.label}</p>
        ) : (
          <div className="field">
            <label htmlFor="kind" className="field__label">Kind</label>
            <select id="kind" name="kind" className="field__input" value={kind}
              onChange={(e) => { setKind(e.target.value); setErrors({}); }}>
              <option value="exercise">Exercise plan</option>
              <option value="goal">Goal</option>
            </select>
          </div>
        )}

        <Input id="name" name="name" label="Template name" required
          value={values.name} onChange={handleChange} error={errors.name} />

        <Input id="type" name="type" label={info.typeLabel} required={info.typeRequired}
          value={values.type} onChange={handleChange} error={errors.type} />

        <div className="field">
          <label htmlFor="description" className="field__label">Description</label>
          <textarea id="description" name="description" className="field__input" rows={3}
            value={values.description} onChange={handleChange} />
        </div>

        <FormError message={formError} />

        <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save template'}</Button>
        <Link to={LIST_PATH}>Cancel</Link>
      </form>
    </section>
  );
}