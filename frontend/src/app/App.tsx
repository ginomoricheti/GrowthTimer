import './App.css'
import { ToastContainer } from 'react-toastify';
import PomodoroPage from './pages/PomodoroPage';
import { AppDataProvider } from '@/shared/context/AppDataContext';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useEffect } from 'react';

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
          console.error('Error al cambiar modo pantalla completa:', error);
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
