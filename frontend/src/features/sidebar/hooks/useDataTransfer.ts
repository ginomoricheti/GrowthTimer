import { useCallback, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import { useAppData } from '@/shared/context/AppDataContext';
import { getErrorMessage } from '@/shared/utils/errors';

export type ExportFormat = 'csv' | 'json';

/**
 * Taking data out of the app and putting it back: export sessions, back up the
 * database, restore a backup. The backend opens the file dialogs; a `null`
 * result means the user cancelled, which is not an error.
 */
const useDataTransfer = () => {
  const { restoreDatabase } = useAppData();
  const [isRestoreConfirmOpen, setIsRestoreConfirmOpen] = useState(false);

  const exportSessions = useCallback(async (format: ExportFormat) => {
    try {
      const savedTo = await invoke<string | null>('export_sessions', { format });
      if (savedTo) toast.success(`Sessions exported to ${savedTo}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, []);

  const backupDatabase = useCallback(async () => {
    try {
      const savedTo = await invoke<string | null>('backup_database');
      if (savedTo) toast.success(`Backup saved to ${savedTo}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, []);

  /** Restoring replaces everything, so it always goes through a confirmation first. */
  const askRestore = useCallback(() => setIsRestoreConfirmOpen(true), []);
  const cancelRestore = useCallback(() => setIsRestoreConfirmOpen(false), []);

  const restore = useCallback(async () => {
    setIsRestoreConfirmOpen(false);
    try {
      const outcome = await restoreDatabase();
      if (outcome) toast.success(`Backup restored. Your previous data was kept in ${outcome.safetyCopy}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, [restoreDatabase]);

  return { exportSessions, backupDatabase, isRestoreConfirmOpen, askRestore, cancelRestore, restore };
};

export default useDataTransfer;
