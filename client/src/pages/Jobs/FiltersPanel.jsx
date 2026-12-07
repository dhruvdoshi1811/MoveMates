import { useEffect, useId, useState } from 'react';
import { Chip } from '../../components/ui';
import Checkbox from '../../components/forms/Checkbox';
import { DATE_OPTIONS, JOB_TYPE_OPTIONS, MAX_DISTANCE, PAY_OPTIONS } from './jobFormat';
import styles from './FiltersPanel.module.css';

function Group({ title, children }) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{title}</legend>
      {children}
    </fieldset>
  );
}

/** Distance slider keeps local state while dragging and commits after a short pause. */
function DistanceSlider({ value, onCommit }) {
  const id = useId();
  const [local, setLocal] = useState(value ?? MAX_DISTANCE);

  useEffect(() => setLocal(value ?? MAX_DISTANCE), [value]);

  useEffect(() => {
    const committed = value ?? MAX_DISTANCE;
    if (local === committed) return undefined;
    const timer = setTimeout(() => onCommit(local >= MAX_DISTANCE ? null : local), 350);
    return () => clearTimeout(timer);
  }, [local, value, onCommit]);

  const label = local >= MAX_DISTANCE ? 'Any distance' : `Within ${local} mi`;
  return (
    <div className={styles.slider}>
      <div className={styles.sliderHead}>
        <label htmlFor={id} className={styles.legend}>
          Max distance
        </label>
        <span className={styles.sliderValue} aria-hidden="true">
          {label}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={1}
        max={MAX_DISTANCE}
        step={1}
        value={local}
        aria-valuetext={label}
        onChange={(e) => setLocal(Number(e.target.value))}
        className={styles.range}
      />
      <div className={styles.rangeEnds} aria-hidden="true">
        <span>1 mi</span>
        <span>Any</span>
      </div>
    </div>
  );
}

/** All browse filters. Every change calls onChange(patch) and is written to the URL by the page. */
export default function FiltersPanel({ filters, onChange }) {
  const toggleType = (type) =>
    onChange({
      types: filters.types.includes(type)
        ? filters.types.filter((t) => t !== type)
        : [...filters.types, type],
    });

  return (
    <div className={styles.panel}>
      <Group title="Date">
        <div className={styles.chips}>
          {DATE_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              selected={filters.dateRange === o.value}
              onClick={() => onChange({ dateRange: o.value })}
            >
              {o.label}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="Job type">
        <div className={styles.chips}>
          {JOB_TYPE_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              icon={o.icon}
              selected={filters.types.includes(o.value)}
              onClick={() => toggleType(o.value)}
            >
              {o.label}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="Vehicle">
        <Checkbox
          label="Vehicle needed"
          hint="Only jobs where you bring a car or truck"
          checked={filters.vehicle}
          onChange={(vehicle) => onChange({ vehicle })}
        />
      </Group>

      <DistanceSlider
        value={filters.maxDistance}
        onCommit={(maxDistance) => onChange({ maxDistance })}
      />

      <Group title="Minimum pay">
        <div className={styles.chips}>
          {PAY_OPTIONS.map((pay) => (
            <Chip
              key={pay}
              selected={(filters.minPay || 0) === pay}
              onClick={() => onChange({ minPay: pay || null })}
            >
              {pay ? `$${pay}+/hr` : 'Any'}
            </Chip>
          ))}
        </div>
      </Group>
    </div>
  );
}
