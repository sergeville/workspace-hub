import { useState, useEffect, useCallback } from 'react';

// Generic polling hook — fetches a URL on mount and every `intervalMs`
export function useApi(url, intervalMs = 0) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetch_ = useCallback(async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    fetch_();
    if (intervalMs > 0) {
      const id = setInterval(fetch_, intervalMs);
      return () => clearInterval(id);
    }
  }, [fetch_, intervalMs]);

  return { data, loading, error, refetch: fetch_ };
}

// POST action helper
export async function postAction(projectId, action) {
  const res = await fetch(`/api/actions/${projectId}/${action}`, { method: 'POST' });
  return res.json();
}
