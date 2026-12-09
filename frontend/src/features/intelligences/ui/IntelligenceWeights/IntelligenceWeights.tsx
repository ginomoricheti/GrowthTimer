import { useId } from 'react';
import type { Intelligence, IntelligenceWeight } from '@/shared/types';
import {
  MAX_INTELLIGENCES,
  TOTAL_WEIGHT,
  addIntelligence,
  removeIntelligence,
  replaceIntelligence,
  sameWeights,
  setWeight,
} from '../../weights';
import styles from './IntelligenceWeights.module.css';

type IntelligenceWeightsProps = {
  catalog: Intelligence[];
  value: IntelligenceWeight[];
  /** What the category suggests; offers a way back to it when `value` differs. */
  suggested?: IntelligenceWeight[];
  suggestedLabel?: string;
  disabled?: boolean;
  onChange: (next: IntelligenceWeight[]) => void;
};

/**
 * Splits a project's time between up to three of Gardner's intelligences.
 * The weights always add up to 100: moving one slider rebalances the others,
 * so there is no invalid state to explain.
 */
const IntelligenceWeights = ({
  catalog,
  value,
  suggested,
  suggestedLabel,
  disabled = false,
  onChange,
}: IntelligenceWeightsProps) => {
  const id = useId();
  const byId = new Map(catalog.map((item) => [item.id, item]));
  const used = new Set(value.map((item) => item.idIntelligence));
  const free = catalog.filter((item) => !used.has(item.id));
  const maxWeight = TOTAL_WEIGHT - (value.length - 1);
  const canReset = suggested !== undefined && suggested.length > 0 && !sameWeights(value, suggested);

  if (catalog.length === 0) return null;

  return (
    <fieldset className={styles.root} disabled={disabled}>
      <legend className={styles.legend}>How you split this project's time</legend>
      <p className={styles.hint} id={`${id}-hint`}>
        Up to {MAX_INTELLIGENCES} intelligences. Changing this recalculates your whole history.
      </p>

      <ul className={styles.rows}>
        {value.map((item, index) => {
          const current = byId.get(item.idIntelligence);
          const name = current?.name ?? 'Intelligence';
          return (
            <li key={item.idIntelligence} className={styles.row}>
              <span className={styles.dot} style={{ backgroundColor: current?.color }} aria-hidden="true" />
              <select
                aria-label={`Intelligence ${index + 1}`}
                className={styles.select}
                value={item.idIntelligence}
                onChange={(e) => onChange(replaceIntelligence(value, index, Number(e.target.value)))}
              >
                {catalog
                  .filter((option) => option.id === item.idIntelligence || !used.has(option.id))
                  .map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
              </select>
              <input
                type="range"
                aria-label={`${name} weight`}
                aria-describedby={`${id}-hint`}
                className={styles.slider}
                min={1}
                max={maxWeight}
                value={item.weight}
                disabled={value.length === 1}
                style={{ accentColor: current?.color }}
                onChange={(e) => onChange(setWeight(value, index, Number(e.target.value)))}
              />
              <output className={styles.percent} aria-label={`${name} percent`}>
                {item.weight}%
              </output>
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove ${name}`}
                disabled={value.length === 1}
                onClick={() => onChange(removeIntelligence(value, item.idIntelligence))}
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>

      <div className={styles.actions}>
        {value.length < MAX_INTELLIGENCES && free.length > 0 && (
          <button type="button" className={styles.link} onClick={() => onChange(addIntelligence(value, free[0].id))}>
            + Add intelligence
          </button>
        )}
        {canReset && (
          <button type="button" className={styles.link} onClick={() => onChange(suggested)}>
            Use {suggestedLabel ? `${suggestedLabel} ` : ''}defaults
          </button>
        )}
      </div>
    </fieldset>
  );
};

export default IntelligenceWeights;
