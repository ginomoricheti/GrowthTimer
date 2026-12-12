import { toast } from 'react-toastify';
import { useIntentions } from '@/shared/context/AppDataContext';
import type { IntentionGet } from '@/shared/types';
import { getErrorMessage } from '@/shared/utils/errors';
import styles from './IntentionItems.module.css';

type IntentionItemsProps = {
  intentions: IntentionGet[];
  /** Those from a day before today can also be carried over to it. */
  today: string;
};

/**
 * Intentions with what can be decided about each: done, let go of (a deliberate, guilt-free
 * choice), or, for one whose day has passed, carried over to today.
 */
const IntentionItems = ({ intentions, today }: IntentionItemsProps) => {
  const { setIntentionStatus, carryOverIntention } = useIntentions();

  const decide = (action: Promise<void>) => action.catch((error) => toast.error(getErrorMessage(error)));

  return (
    <ul className={styles.list}>
      {intentions.map((intention) => (
        <li key={intention.id} className={styles.item}>
          <span className={styles.text}>
            {intention.text}
            {intention.day < today && <span className={styles.from}>from {intention.day}</span>}
          </span>
          {intention.day < today && (
            <button
              type="button"
              className={styles.action}
              aria-label={`Carry over to today: ${intention.text}`}
              onClick={() => void decide(carryOverIntention(intention.id))}
            >
              Carry over
            </button>
          )}
          <button
            type="button"
            className={styles.action}
            aria-label={`Mark as done: ${intention.text}`}
            onClick={() => void decide(setIntentionStatus(intention.id, 'done'))}
          >
            Done
          </button>
          <button
            type="button"
            className={styles.action}
            aria-label={`Let go of: ${intention.text}`}
            onClick={() => void decide(setIntentionStatus(intention.id, 'dropped'))}
          >
            Let go
          </button>
        </li>
      ))}
    </ul>
  );
};

export default IntentionItems;
