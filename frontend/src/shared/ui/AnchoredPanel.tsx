import { useCallback, type ComponentProps } from 'react';
import { Dialog } from '@headlessui/react';
import { anchorPanel, trackTriggers } from './triggerOrigin';

trackTriggers();

type AnchoredPanelProps = Omit<ComponentProps<typeof Dialog.Panel>, 'className' | 'ref'> & { className?: string };

/** A dialog panel that opens out of the button that asked for it. */
const AnchoredPanel = ({ className = '', ...props }: AnchoredPanelProps) => {
  const anchor = useCallback((panel: HTMLElement | null) => {
    if (panel) anchorPanel(panel);
  }, []);

  return <Dialog.Panel ref={anchor} className={`anchored-panel ${className}`} {...props} />;
};

export default AnchoredPanel;
