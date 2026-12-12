import { useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';

/**
 * Keeps the backend's global shortcut equal to the setting: registers it, changes it, or
 * removes it. If the combination cannot be taken (another app owns it) the user is told,
 * and the previous shortcut, if any, stays. Outside Tauri there is nothing to register.
 */
const useGlobalShortcut = (accelerator: string) => {
  // Only talk to the backend once a shortcut has been wanted: the default is none.
  const asked = useRef(false);

  useEffect(() => {
    if (accelerator === '' && !asked.current) return;
    asked.current = true;
    invoke('set_global_shortcut', { accelerator: accelerator || null })?.catch((error) =>
      toast.error(`The shortcut ${accelerator} could not be set: ${getErrorMessage(error)}`, {
        toastId: 'global_shortcut',
      })
    );
  }, [accelerator]);
};

export default useGlobalShortcut;
