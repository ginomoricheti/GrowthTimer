import './App.css'
import { ToastContainer, toast } from 'react-toastify';
import PomodoroPage from './pages/PomodoroPage';
import { AppDataProvider } from '@/shared/context/AppDataContext';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useEffect } from 'react';
import { getErrorMessage } from '@/shared/utils/errors';

function App() {

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        try {
          const appWindow = getCurrentWindow();
          const isFullscreen = await appWindow.isFullscreen();
          await appWindow.setFullscreen(!isFullscreen);
        } catch (error) {
          toast.error(`Could not toggle full screen: ${getErrorMessage(error)}`);
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <AppDataProvider>
      <PomodoroPage />
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme='colored'
      />
    </AppDataProvider>
  );
}

export default App
