import { useState } from 'react';
import { toast } from 'react-toastify';
import { useIntentions } from '@/shared/context/AppDataContext';
import { MAX_THOUGHT_LENGTH } from '@/shared/types';
import { getErrorMessage } from '@/shared/utils/errors';
import { toLocalDateStr } from '@/shared/utils/date';
import IntentionItems from '../IntentionItems/IntentionItems';
import styles from './IntentionList.module.css';

/** What the user means to do today: a short list, added to by typing and Enter. */
const IntentionList = () => {
  const { intentions, createIntention } = useIntentions();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const today = toLocalDateStr(new Date());

  const add = async () => {
    const line = text.trim();
    if (!line || saving) return;
    setSaving(true);
    try {
      await createIntention(line);
      setText('');
    } catch (error) {
      toast.error(getErrorMessage(error)); // the text stays, so nothing is lost
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={styles.section} aria-labelledby="intentions-title">
      <h3 id="intentions-title" className={styles.title}>Intentions</h3>
      <input
        type="text"
        className={styles.field}
        value={text}
        maxLength={MAX_THOUGHT_LENGTH}
        placeholder="What do you mean to do today?"
        aria-label="Add an intention"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') void add();
        }}
      />
      {intentions.length > 0 && <IntentionItems intentions={intentions} today={today} />}
      <p className={styles.hint}>
        What you leave open is not deleted: tomorrow you decide to carry it over or let it go.
      </p>
    </section>
  );
};

export default IntentionList;
