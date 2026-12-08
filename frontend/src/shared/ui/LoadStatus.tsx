import { useAppData } from '@/shared/context/AppDataContext';

/** Tells the user while the data loads and when loading it failed. */
const LoadStatus = () => {
  const { loading, error, refresh } = useAppData();

  if (loading) {
    return (
      <div role="status" className="fixed inset-x-0 top-0 z-50 bg-gray-700 px-4 py-2 text-center text-sm text-white">
        Loading your data…
      </div>
    );
  }

  if (error === null) return null;

  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-4 bg-red-700 px-4 py-2 text-sm text-white">
      <span>Could not load your data: {error}</span>
      <button className="rounded bg-white! px-3 py-1 text-black! hover:bg-gray-200!" onClick={() => void refresh()}>
        Retry
      </button>
    </div>
  );
};

export default LoadStatus;
