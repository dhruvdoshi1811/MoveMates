import { Button, Input } from '../../components/ui';
import Checkbox from '../../components/forms/Checkbox';
import NumberStepper from '../../components/forms/NumberStepper';
import PhotoUploader from '../../components/forms/PhotoUploader';
import RadioCards from '../../components/forms/RadioCards';
import { ACCESS_OPTIONS, MAX_ITEMS, newItem, ordinal } from './postJobForm';
import styles from './PostJob.module.css';

function PlaceFields({ legend, place, onChange, error, placeholder }) {
  const setAccess = (access) =>
    onChange({ ...place, access, floor: access === 'ground' ? 0 : Math.max(1, place.floor) });

  return (
    <fieldset className={styles.group}>
      <legend className={styles.groupTitle}>{legend}</legend>
      <div className={styles.groupBody}>
        <Input
          label="Street address"
          required
          autoComplete="street-address"
          maxLength={200}
          placeholder={placeholder}
          value={place.address}
          onChange={(e) => onChange({ ...place, address: e.target.value })}
          error={error}
          hint="Anywhere in Champaign–Urbana. Include the street number."
        />
        <RadioCards
          legend="Building access"
          options={ACCESS_OPTIONS}
          value={place.access}
          onChange={setAccess}
          columns={3}
          compact
        />
        {place.access !== 'ground' && (
          <NumberStepper
            label="Floor"
            value={place.floor}
            min={1}
            max={50}
            format={(n) => `${ordinal(n)} floor`}
            onChange={(floor) => onChange({ ...place, floor })}
            hint={
              place.access === 'stairs'
                ? 'No elevator, so everything goes up or down the stairs.'
                : undefined
            }
          />
        )}
      </div>
    </fieldset>
  );
}

export default function StepPlace({ form, update, errors, onUploadingChange }) {
  const setItem = (id, patch) =>
    update({ items: form.items.map((item) => (item.id === id ? { ...item, ...patch } : item)) });
  const removeItem = (id) => update({ items: form.items.filter((item) => item.id !== id) });
  const addItem = () => update({ items: [...form.items, newItem()] });

  return (
    <div className={styles.step}>
      <PlaceFields
        legend="Pickup"
        place={form.pickup}
        placeholder="e.g. 1010 W Green St, Urbana"
        error={errors['pickup.address']}
        onChange={(pickup) => update({ pickup })}
      />
      <PlaceFields
        legend="Drop-off"
        place={form.dropoff}
        placeholder="e.g. 501 E Daniel St, Champaign"
        error={errors['dropoff.address']}
        onChange={(dropoff) => update({ dropoff })}
      />

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>What needs moving?</legend>
        <div className={styles.groupBody}>
          {errors.items && (
            <p className={styles.error} role="alert">
              {errors.items}
            </p>
          )}
          <ul className={styles.items}>
            {form.items.map((item, i) => (
              <li key={item.id} className={styles.itemRow}>
                <Input
                  className={styles.itemName}
                  aria-label={`Item ${i + 1}`}
                  aria-invalid={errors.items && i === 0 ? true : undefined}
                  placeholder={i === 0 ? 'e.g. Boxes, desk, mini fridge' : 'Item name'}
                  maxLength={80}
                  value={item.name}
                  onChange={(e) => setItem(item.id, { name: e.target.value })}
                />
                <NumberStepper
                  className={styles.itemQty}
                  label={`Quantity of item ${i + 1}`}
                  hideLabel
                  value={item.quantity}
                  min={1}
                  max={200}
                  format={(n) => `× ${n}`}
                  onChange={(quantity) => setItem(item.id, { quantity })}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className={styles.itemRemove}
                  onClick={() => removeItem(item.id)}
                  disabled={form.items.length === 1}
                  aria-label={`Remove item ${i + 1}`}
                >
                  ✕
                </Button>
              </li>
            ))}
          </ul>
          {form.items.length < MAX_ITEMS && (
            <Button variant="secondary" size="sm" icon="+" className={styles.addItem} onClick={addItem}>
              Add item
            </Button>
          )}
          <Checkbox
            label="A vehicle is needed"
            hint="Helpers with a car, SUV or truck will see a “Vehicle needed” tag."
            checked={form.vehicleNeeded}
            onChange={(vehicleNeeded) => update({ vehicleNeeded })}
          />
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>Photos & notes</legend>
        <div className={styles.groupBody}>
          <PhotoUploader
            value={form.photos}
            onChange={(photos) => update({ photos })}
            onBusyChange={onUploadingChange}
          />
          <Input
            label="Notes for helpers (optional)"
            multiline
            maxLength={1000}
            placeholder="Parking, building code, fragile items…"
            value={form.notes}
            onChange={(e) => update({ notes: e.target.value })}
          />
        </div>
      </fieldset>
    </div>
  );
}