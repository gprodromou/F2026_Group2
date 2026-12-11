// Profile.jsx: the profile and settings screen (Yanna, week 8; RQ05, UC04).
// One page with three cards:
//   1. My details     name, date of birth, height and weight (the email is shown but cannot
//                     be changed here: UC04 needs a verification email for that)
//                     -> GET /profile to fill the form, PUT /profile to save (Marius)
//   2. Password       current, new and repeat -> PUT /me/password (George, week 8)
//   3. Two-factor     a link to the setup screen from week 3
//
// The page lives at /account, not /profile, because /profile is the API address: a page and
// an API route with the same address would clash once Express serves the built site (week 9).
//
// Same rules as the other forms: lib/validate.js checks before sending (NFR04), everything
// goes through Bogdan C's API client (the token is attached, the user id is NEVER sent: the
// server takes it from the token), while saving the button is disabled, and if it fails the
// server's message shows and whatever was typed stays.
// Only normal users have a profile (app.js: requireRole('user')), so administrators are sent
// to their admin area instead.

import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Button, FormError, Input, Spinner } from '../components/ui';
import AppShell from '../components/AppShell';
import { validateForm, required, minLength, pastDate } from '../lib/validate';
import { isoDate } from '../lib/dates';
import { useApi } from '../api/client';
import { useAuth } from '../state/AuthContext';
import './Profile.css';

export const PROFILE_PATH = '/account';
const TWO_FACTOR_SETUP_PATH = '/two-factor/setup';

// The same ranges the server checks (backend/src/schemas/profile.js), so the user sees the
// message here instead of a 400.
const HEIGHT = { min: 50, max: 300 };
const WEIGHT = { min: 20, max: 500 };

function numberBetween(value, { min, max }, label, unit) {
  if (required(value, label)) return `${label} is required`;
  const n = Number(value);
  if (Number.isNaN(n) || n < min || n > max) return `${label} must be between ${min} and ${max} ${unit}`;
  return null;
}

export const DETAIL_RULES = {
  name: (v) => required(v, 'Name'),
  dateOfBirth: (v) => pastDate(v, 'Date of birth'),
  height: (v) => numberBetween(v, HEIGHT, 'Height', 'cm'),
  weight: (v) => numberBetween(v, WEIGHT, 'Weight', 'kg'),
};

export const PASSWORD_RULES = {
  currentPassword: (v) => required(v, 'Current password'),
  newPassword: (v, all) =>
    minLength(v, 8, 'New password') ||
    (v === all.currentPassword ? 'The new password must be different from the current one' : null),
  repeatPassword: (v, all) =>
    required(v, 'Repeat the new password') || (v !== all.newPassword ? 'The two new passwords do not match' : null),
};

// The server's answer -> the form's values (inputs hold text, so numbers become strings).
function toForm(profile) {
  return {
    name: profile.name || '',
    email: profile.email || '',
    dateOfBirth: profile.dateOfBirth || '',
    height: profile.height === null || profile.height === undefined ? '' : String(profile.height),
    weight: profile.weight === null || profile.weight === undefined ? '' : String(profile.weight),
  };
}

// The form -> what PUT /profile expects. No email, no user id.
export function buildProfilePayload(values) {
  return {
    name: values.name.trim(),
    dateOfBirth: values.dateOfBirth,
    height: Number(values.height),
    weight: Number(values.weight),
  };
}

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', repeatPassword: '' };

// ---------- card 1: my details ----------
function DetailsCard({ api }) {
  const [values, setValues] = useState(null); // null while loading
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/profile')
      .then((profile) => active && setValues(toForm(profile)))
      .catch((error) => active && error.status !== 401 && setLoadError(error.message));
    return () => {
      active = false; // the page was left before the answer came
    };
  }, [api]);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setSaved(''); // a new change means it is no longer saved
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError('');
    setSaved('');

    const found = validateForm(values, DETAIL_RULES);
    setErrors(found);
    if (Object.keys(found).length > 0) return; // nothing is sent

    setSaving(true);
    try {
      const profile = await api.put('/profile', buildProfilePayload(values));
      setValues(toForm(profile)); // show exactly what the server saved
      setSaved('Your details have been saved.');
    } catch (error) {
      if (error.status !== 401) setFormError(error.message); // what was typed stays
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="profile-card" aria-labelledby="details-title">
      <h2 id="details-title" className="profile-card__title">My details</h2>

      {!values && !loadError && <Spinner label="Loading your details…" />}
      {loadError && <FormError message={loadError} id="profile-load-error" />}

      {values && (
        <form onSubmit={handleSubmit} noValidate className="profile-form">
          <Input id="name" name="name" label="Name" required value={values.name}
            onChange={handleChange} error={errors.name} disabled={saving} />
          <Input id="email" name="email" label="Email" value={values.email} readOnly
            hint="The email address cannot be changed here." />
          <Input id="dateOfBirth" name="dateOfBirth" type="date" label="Date of birth" required
            max={isoDate(new Date())} value={values.dateOfBirth}
            onChange={handleChange} error={errors.dateOfBirth} disabled={saving} />
          <div className="profile-form__row">
            <Input id="height" name="height" type="number" inputMode="decimal" label="Height (cm)" required
              min={HEIGHT.min} max={HEIGHT.max} value={values.height}
              onChange={handleChange} error={errors.height} disabled={saving} />
            <Input id="weight" name="weight" type="number" inputMode="decimal" step="0.1" label="Weight (kg)" required
              min={WEIGHT.min} max={WEIGHT.max} value={values.weight}
              onChange={handleChange} error={errors.weight} disabled={saving} />
          </div>

          <FormError message={formError} id="details-error" />
          {saved && <p className="profile-card__saved" role="status">{saved}</p>}

          <div className="profile-card__actions">
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save details'}</Button>
          </div>
        </form>
      )}
    </section>
  );
}

// ---------- card 2: password ----------
function PasswordCard({ api }) {
  const [values, setValues] = useState(EMPTY_PASSWORDS);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState('');
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setSaved('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError('');
    setSaved('');

    const found = validateForm(values, PASSWORD_RULES);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await api.put('/me/password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      setValues(EMPTY_PASSWORDS); // passwords are never left in the form after a change
      setSaved('Your password has been changed.');
    } catch (error) {
      // A wrong current password answers 400 (not 401), so the user stays on this page.
      if (error.status !== 401) setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="profile-card" aria-labelledby="password-title">
      <h2 id="password-title" className="profile-card__title">Password</h2>
      <form onSubmit={handleSubmit} noValidate className="profile-form">
        <Input id="currentPassword" name="currentPassword" type="password" label="Current password" required
          autoComplete="current-password" value={values.currentPassword}
          onChange={handleChange} error={errors.currentPassword} disabled={saving} />
        <Input id="newPassword" name="newPassword" type="password" label="New password" required
          autoComplete="new-password" hint="At least 8 characters" hintMet={values.newPassword.length >= 8}
          value={values.newPassword} onChange={handleChange} error={errors.newPassword} disabled={saving} />
        <Input id="repeatPassword" name="repeatPassword" type="password" label="Repeat new password" required
          autoComplete="new-password" value={values.repeatPassword}
          onChange={handleChange} error={errors.repeatPassword} disabled={saving} />

        <FormError message={formError} id="password-error" />
        {saved && <p className="profile-card__saved" role="status">{saved}</p>}

        <div className="profile-card__actions">
          <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Change password'}</Button>
        </div>
      </form>
    </section>
  );
}

// ---------- card 3: two-factor login ----------
function TwoFactorCard() {
  return (
    <section className="profile-card" aria-labelledby="twofa-title">
      <h2 id="twofa-title" className="profile-card__title">Two-factor login</h2>
      <p className="profile-card__text">
        Ask for a six-digit code from an authenticator app (such as Google Authenticator) every
        time you log in, so a stolen password alone is not enough.
      </p>
      <div className="profile-card__actions">
        <Link to={TWO_FACTOR_SETUP_PATH} className="nav-button nav-button--primary">Set up two-factor login</Link>
      </div>
    </section>
  );
}

export default function Profile() {
  const api = useApi(); // attaches the token; a 401 signs the user out and opens the login page
  const { isSignedIn, user } = useAuth();

  if (!isSignedIn) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin/templates" replace />;

  return (
    <AppShell title="My Profile">
      <div className="profile-page">
        <DetailsCard api={api} />
        <div className="profile-page__side">
          <PasswordCard api={api} />
          <TwoFactorCard />
        </div>
      </div>
    </AppShell>
  );
}
