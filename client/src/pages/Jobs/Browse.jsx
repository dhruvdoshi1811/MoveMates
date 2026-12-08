import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { listJobs } from '../../api/jobs';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Modal,
  Select,
  Skeleton,
  Spinner,
  useToast,
} from '../../components/ui';
import FiltersPanel from './FiltersPanel';
import JobCard from './JobCard';
import {
  CAMPUS,
  SORT_OPTIONS,
  activeFilterChips,
  clearFilters,
  plural,
  readFilters,
  toApiParams,
  writeFilters,
} from './jobFormat';
import styles from './Browse.module.css';

const JobMap = lazy(() => import('./JobMap'));

function CardSkeleton() {
  return (
    <Card>
      <div className="stack">
        <Skeleton width="70%" height={22} />
        <Skeleton width="90%" />
        <Skeleton width="40%" height={24} />
      </div>
    </Card>
  );
}

/** Browser location when the URL has near=1; campus otherwise. */
function useOrigin(wantNear, onDenied) {
  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const onDeniedRef = useRef(onDenied);
  onDeniedRef.current = onDenied;

  useEffect(() => {
    const onDenied = (message) => onDeniedRef.current(message);
    if (!wantNear) {
      setCoords(null);
      return undefined;
    }
    if (!navigator.geolocation) {
      onDenied('Your browser cannot share its location.');
      return undefined;
    }
    let cancelled = false;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        if (cancelled) return;
        setLocating(false);
        onDenied("We couldn't get your location, so distances are from campus.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
    return () => {
      cancelled = true;
    };
  }, [wantNear]);

  return { coords, locating };
}

export default function Browse() {
  const toast = useToast();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const view = searchParams.get('view') === 'map' ? 'map' : 'list';
  const wantNear = searchParams.get('near') === '1';

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [state, setState] = useState({ status: 'loading', items: [], total: 0, page: 1 });
  const [loadingMore, setLoadingMore] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const updateParams = useCallback(
    (fn) => setSearchParams((prev) => fn(prev), { replace: true }),
    [setSearchParams],
  );
  const changeFilters = useCallback(
    (patch) => updateParams((prev) => writeFilters(prev, patch)),
    [updateParams],
  );

  const onLocationDenied = useCallback(
    (message) => {
      toast.error(message);
      updateParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('near');
        return next;
      });
    },
    [toast, updateParams],
  );
  const { coords, locating } = useOrigin(wantNear, onLocationDenied);
  const origin = coords || CAMPUS;

  // Refetch page 1 whenever filters or origin change.
  const queryKey = JSON.stringify(toApiParams(filters, coords, 1));
  useEffect(() => {
    if (wantNear && !coords) return undefined; // wait for the browser location
    const controller = new AbortController();
    setState((s) => ({ ...s, status: 'loading' }));
    listJobs(JSON.parse(queryKey), { signal: controller.signal })
      .then((data) => setState({ status: 'ready', items: data.items, total: data.total, page: 1 }))
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setState({ status: 'error', items: [], total: 0, page: 1, message: err.message });
      });
    return () => controller.abort();
  }, [queryKey, wantNear, coords, reloadTick]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const data = await listJobs(toApiParams(filters, coords, state.page + 1));
      setState((s) => {
        const seen = new Set(s.items.map((j) => j.id));
        return {
          ...s,
          items: [...s.items, ...data.items.filter((j) => !seen.has(j.id))],
          total: data.total,
          page: data.page,
        };
      });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingMore(false);
    }
  }

  const setParam = (key, value) =>
    updateParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  const chips = activeFilterChips(filters);
  const clearAll = () => updateParams((prev) => clearFilters(prev));
  const linkState = {
    backTo: `${location.pathname}${location.search}`,
    backLabel: 'Back to results',
  };
  const loading = state.status === 'loading' || locating;
  const countText = loading
    ? 'Finding jobs…'
    : `${plural(state.total, 'job')} ${state.total === 1 ? 'matches' : 'match'}`;
  const originLabel = coords ? 'Your location' : 'UIUC campus';

  let results;
  if (loading) {
    results = (
      <div className={styles.list} aria-busy="true">
        {[1, 2, 3].map((n) => (
          <CardSkeleton key={n} />
        ))}
      </div>
    );
  } else if (state.status === 'error') {
    results = (
      <EmptyState
        icon="⚠️"
        title="We couldn't load jobs"
        message={state.message}
        action={<Button onClick={() => setReloadTick((n) => n + 1)}>Try again</Button>}
      />
    );
  } else if (!state.items.length) {
    results = (
      <EmptyState
        icon="📦"
        title={chips.length ? 'No jobs match your filters' : 'No open jobs right now'}
        message={
          chips.length
            ? 'Try a wider distance, another date or fewer job types.'
            : 'New jobs show up here as soon as they are posted. Check back soon.'
        }
        action={chips.length ? <Button onClick={clearAll}>Clear filters</Button> : null}
      />
    );
  } else if (view === 'map') {
    results = (
      <Suspense fallback={<Spinner label="Loading map…" />}>
        <JobMap
          jobs={state.items}
          origin={origin}
          originLabel={originLabel}
          linkState={linkState}
        />
      </Suspense>
    );
  } else {
    results = (
      <ul className={styles.list}>
        {state.items.map((job) => (
          <li key={job.id}>
            <JobCard job={job} linkState={linkState} />
          </li>
        ))}
      </ul>
    );
  }

  const hasMore = !loading && state.status === 'ready' && state.items.length < state.total;

  return (
    <div className={`container page ${styles.page}`}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Find jobs</h1>
          <p className="muted">
            Help fellow students move and get paid. Distances are from {originLabel.toLowerCase()}.
          </p>
        </div>
        <Button to="/move-out-week" variant="secondary" size="sm" icon="📅">
          Move-out week
        </Button>
      </header>

      <div className={styles.layout}>
        <aside className={styles.sidebar} aria-label="Filters">
          <Card padding="md">
            <div className={styles.sidebarHead}>
              <h2 className={styles.sidebarTitle}>Filters</h2>
              {chips.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearAll}>
                  Clear all
                </Button>
              )}
            </div>
            <FiltersPanel filters={filters} onChange={changeFilters} />
          </Card>
        </aside>

        <section className={styles.results} aria-labelledby="results-count">
          <div className={styles.toolbar}>
            <Button
              variant="secondary"
              className={styles.filtersButton}
              onClick={() => setFiltersOpen(true)}
              aria-haspopup="dialog"
            >
              Filters{chips.length ? ` (${chips.length})` : ''}
            </Button>
            <Button
              variant={wantNear ? 'primary' : 'secondary'}
              aria-pressed={wantNear}
              loading={locating}
              icon="📍"
              onClick={() => setParam('near', wantNear ? null : '1')}
            >
              Near me
            </Button>
            <div className={styles.viewToggle} role="group" aria-label="Show results as">
              {['list', 'map'].map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`${styles.viewButton} ${view === v ? styles.viewActive : ''}`}
                  aria-pressed={view === v}
                  onClick={() => setParam('view', v === 'map' ? 'map' : null)}
                >
                  {v === 'map' ? 'Map' : 'List'}
                </button>
              ))}
            </div>
            <Select
              label="Sort by"
              className={styles.sort}
              value={filters.sort}
              onChange={(e) => changeFilters({ sort: e.target.value })}
              options={SORT_OPTIONS}
            />
          </div>

          <div className={styles.summary}>
            <p id="results-count" className={styles.count} aria-live="polite">
              {countText}
            </p>
            {chips.length > 0 && (
              <div className={styles.chips}>
                {chips.map((chip) => (
                  <Chip key={chip.key} onRemove={() => changeFilters(chip.patch)}>
                    {chip.label}
                  </Chip>
                ))}
                <Button variant="ghost" size="sm" onClick={clearAll}>
                  Clear all
                </Button>
              </div>
            )}
          </div>

          {results}

          {hasMore && (
            <div className={styles.more}>
              <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
                Load more jobs
              </Button>
              <p className="muted">
                Showing {state.items.length} of {state.total}
              </p>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <>
            {chips.length > 0 && (
              <Button variant="ghost" onClick={clearAll}>
                Clear all
              </Button>
            )}
            <Button onClick={() => setFiltersOpen(false)} fullWidth>
              {loading ? 'Show jobs' : `Show ${plural(state.total, 'job')}`}
            </Button>
          </>
        }
      >
        <FiltersPanel filters={filters} onChange={changeFilters} />
      </Modal>
    </div>
  );
}
