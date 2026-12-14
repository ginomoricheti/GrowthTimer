import { useRef, useState, type RefObject } from 'react';
import { faLightbulb } from '@fortawesome/free-solid-svg-icons';
import { toast } from 'react-toastify';
import FloatingBubble from '@/shared/ui/FloatingBubble';
import { useThoughts } from '@/shared/context/AppDataContext';
import { MAX_THOUGHT_LENGTH, type ThoughtGet } from '@/shared/types';
import { getErrorMessage } from '@/shared/utils/errors';
import styles from './ThoughtCapture.module.css';

type ThoughtCaptureProps = {
  /** So a shortcut elsewhere can bring the cursor here. */
  inputRef: RefObject<HTMLInputElement | null>;
  /** The thought was saved; the timer is not touched. */
  onCaptured: (thought: ThoughtGet) => void;
};

/**
 * A floating notepad to park a thought without leaving the timer. Type, Enter, and the cursor stays so the next one can
 * follow. Saving does not pause or reset anything.
 */
const ThoughtCapture = ({ inputRef, onCaptured }: ThoughtCaptureProps) => {
  const { thoughts, createThought } = useThoughts();
  const [text, setText] = useState('');
  const saving = useRef(false);

  const save = async () => {
    const thought = text.trim();
    if (!thought || saving.current) return;

    saving.current = true;
    try {
      onCaptured(await createThought(thought));
      setText('');
    } catch (error) {
      toast.error(getErrorMessage(error)); // the text stays, so nothing is lost
    } finally {
      saving.current = false;
    }
  };

  return (
    <FloatingBubble icon={faLightbulb} label="Notepad" width="280px" height="340px">
      <input
        ref={inputRef}
        type="text"
        className={styles.capture}
        value={text}
        maxLength={MAX_THOUGHT_LENGTH}
        placeholder="Park a thought (N)"
        aria-label="Park a thought"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') void save();
          // Leaves the field, so Space and R drive the timer again.
          else if (event.key === 'Escape') event.currentTarget.blur();
        }}
      />
      <ul className={styles.list}>
        {thoughts.map((thought) => (
          <li key={thought.id}>{thought.text}</li>
        ))}
      </ul>
      {thoughts.length === 0 && <p className={styles.empty}>Nothing parked yet.</p>}
    </FloatingBubble>
  );
};

export default ThoughtCapture;
