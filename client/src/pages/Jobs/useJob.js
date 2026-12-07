import { useCallback, useEffect, useState } from 'react';
import { getJob } from '../../api/jobs';

/** Loads GET /api/jobs/:id. Returns { status: 'loading'|'ready'|'error', job, error, setJob, reload }. */
export default function useJob(id) {
  const [state, setState] = useState({ status: 'loading', job: null, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading', job: null, error: null });
    getJob(id, { signal: controller.signal })
      .then((job) => setState({ status: 'ready', job, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ status: 'error', job: null, error });
      });
    return () => controller.abort();
  }, [id, tick]);

  const setJob = useCallback(
    (update) =>
      setState((s) => ({ ...s, job: typeof update === 'function' ? update(s.job) : update })),
    [],
  );
  const reload = useCallback(() => setTick((n) => n + 1), []);

  return { ...state, setJob, reload };
}
