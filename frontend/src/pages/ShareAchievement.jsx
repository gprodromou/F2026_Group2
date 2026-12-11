// ShareAchievement.jsx: share a completed goal (UC09, secondary in the report's scope).
// Opened at /goals/:id/share. It asks the server for GET /share/goals/:id (routes/share.js),
// shows the short summary it gives back, and has a Copy button that puts the summary
// on the clipboard, so the user can paste it into a message or a post.
// It uses the same frame as Goals and History (AppShell).

import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { Button, Card, Spinner, EmptyState } from '../components/ui';
import { useAuth } from '../state/AuthContext';
import { useApi } from '../api/client';

export default function ShareAchievement() {
  const { isSignedIn } = useAuth();
  const api = useApi();
  const { id } = useParams(); // the goal's id from the address

  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');   // for example "Only a completed goal can be shared"
  const [copyMessage, setCopyMessage] = useState('');

  // When the screen opens: ask the server for this goal's summary.
  useEffect(() => {
    if (!isSignedIn) return;
    async function load() {
      try {
        const result = await api.get(`/share/goals/${id}`);
        setSummary(result.summary);
      } catch (err) {
        if (err.status !== 401) setError(err.message); // 401: the API client signs out and redirects
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [api, id, isSignedIn]);

  // The Copy button: put the summary on the clipboard and say whether it worked.
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopyMessage('Copied! You can paste it anywhere now.');
    } catch {
      setCopyMessage('Could not copy. Select the text and copy it by hand.');
    }
  }

  // Only signed-in people can share their goals.
  if (!isSignedIn) return <Navigate to="/login" replace />;

  return (
    <AppShell title="Share an Achievement">
      {loading && <Spinner label="Loading your achievement..." />}

      {error && <EmptyState tone="error" title="This goal cannot be shared." message={error} />}

      {!loading && !error && (
        <Card title="Your achievement">
          <p className="share__summary">{summary}</p>
          <Button onClick={handleCopy}>Copy</Button>
          {copyMessage && <p role="status">{copyMessage}</p>}
        </Card>
      )}

      <Link to="/goals">Back to goals</Link>
    </AppShell>
  );
}