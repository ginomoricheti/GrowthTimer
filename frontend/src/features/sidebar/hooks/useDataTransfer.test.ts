import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { toast } from 'react-toastify';
import useDataTransfer from './useDataTransfer';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const restoreDatabase = vi.hoisted(() => vi.fn());
vi.mock('@/shared/context/AppDataContext', () => ({ useAppData: () => ({ restoreDatabase }) }));

describe('useDataTransfer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('export', () => {
    it('asks the backend for the chosen format and says where it was saved', async () => {
      vi.mocked(invoke).mockResolvedValue('C:\\exports\\sessions.csv');
      const { result } = renderHook(() => useDataTransfer());

      await act(() => result.current.exportSessions('csv'));

      expect(invoke).toHaveBeenCalledWith('export_sessions', { format: 'csv' });
      expect(toast.success).toHaveBeenCalledWith('Sessions exported to C:\\exports\\sessions.csv');
    });

    it('stays quiet when the user cancels the dialog', async () => {
      vi.mocked(invoke).mockResolvedValue(null);
      const { result } = renderHook(() => useDataTransfer());

      await act(() => result.current.exportSessions('json'));

      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('shows the backend error', async () => {
      vi.mocked(invoke).mockRejectedValue({ kind: 'internal', message: 'Could not write the file' });
      const { result } = renderHook(() => useDataTransfer());

      await act(() => result.current.exportSessions('csv'));

      expect(toast.error).toHaveBeenCalledWith('Could not write the file');
    });
  });

  describe('backup', () => {
    it('saves a backup and says where', async () => {
      vi.mocked(invoke).mockResolvedValue('C:\\backups\\b.db');
      const { result } = renderHook(() => useDataTransfer());

      await act(() => result.current.backupDatabase());

      expect(invoke).toHaveBeenCalledWith('backup_database');
      expect(toast.success).toHaveBeenCalledWith('Backup saved to C:\\backups\\b.db');
    });

    it('shows a failure instead of swallowing it', async () => {
      vi.mocked(invoke).mockRejectedValue({ kind: 'database', message: 'disk full' });
      const { result } = renderHook(() => useDataTransfer());

      await act(() => result.current.backupDatabase());

      expect(toast.error).toHaveBeenCalledWith('disk full');
    });
  });

  describe('restore', () => {
    it('does nothing until it is confirmed', () => {
      const { result } = renderHook(() => useDataTransfer());

      act(() => result.current.askRestore());

      expect(result.current.isRestoreConfirmOpen).toBe(true);
      expect(restoreDatabase).not.toHaveBeenCalled();
    });

    it('can be called off at the confirmation', () => {
      const { result } = renderHook(() => useDataTransfer());
      act(() => result.current.askRestore());

      act(() => result.current.cancelRestore());

      expect(result.current.isRestoreConfirmOpen).toBe(false);
      expect(restoreDatabase).not.toHaveBeenCalled();
    });

    it('restores once confirmed and tells where the previous data went', async () => {
      restoreDatabase.mockResolvedValue({ safetyCopy: 'C:\\data\\database.pre-restore-1.bak' });
      const { result } = renderHook(() => useDataTransfer());
      act(() => result.current.askRestore());

      await act(() => result.current.restore());

      expect(result.current.isRestoreConfirmOpen).toBe(false);
      expect(toast.success).toHaveBeenCalledWith(
        'Backup restored. Your previous data was kept in C:\\data\\database.pre-restore-1.bak'
      );
    });

    it('says nothing when the user cancels the file dialog', async () => {
      restoreDatabase.mockResolvedValue(null);
      const { result } = renderHook(() => useDataTransfer());

      await act(() => result.current.restore());

      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('explains why a file was refused', async () => {
      restoreDatabase.mockRejectedValue({ kind: 'validation', message: 'That file is not a Growth Timer backup.' });
      const { result } = renderHook(() => useDataTransfer());

      await act(() => result.current.restore());

      expect(toast.error).toHaveBeenCalledWith('That file is not a Growth Timer backup.');
    });
  });

  describe('busy', () => {
    it('is idle until something runs', () => {
      const { result } = renderHook(() => useDataTransfer());
      expect(result.current.busy).toBeNull();
    });

    it('says what is being done while the backend works, and is idle again afterwards', async () => {
      let finish: (path: string) => void = () => {};
      vi.mocked(invoke).mockReturnValue(new Promise<string>((resolve) => (finish = resolve)));
      const { result } = renderHook(() => useDataTransfer());

      let running!: Promise<void>;
      act(() => {
        running = result.current.exportSessions('csv');
      });
      expect(result.current.busy).toBe('Exporting sessions…');

      await act(async () => {
        finish('C:\\sessions.csv');
        await running;
      });
      expect(result.current.busy).toBeNull();
    });

    it('is idle again after a failure or a cancelled dialog', async () => {
      vi.mocked(invoke).mockRejectedValue({ kind: 'internal', message: 'boom' });
      const { result } = renderHook(() => useDataTransfer());

      await act(() => result.current.backupDatabase());

      expect(result.current.busy).toBeNull();
    });

    it('covers the restore as well', async () => {
      let finish: (outcome: null) => void = () => {};
      restoreDatabase.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      const { result } = renderHook(() => useDataTransfer());

      let running!: Promise<void>;
      act(() => {
        running = result.current.restore();
      });
      expect(result.current.busy).toBe('Restoring your backup…');

      await act(async () => {
        finish(null);
        await running;
      });
      expect(result.current.busy).toBeNull();
    });
  });
});
