import { useAppData } from '@/shared/context/AppDataContext';

/** Tells the user when loading the data failed. (While it loads, skeletons stand in for the content.) */
const LoadStatus = () => {
  const { error, refresh } = useAppData();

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
