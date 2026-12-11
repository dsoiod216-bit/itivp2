import { useState, useEffect } from 'react';
import Profile from './components/Profile'; 
import TestRunner from './components/TestRunner';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme, CssBaseline } from '@mui/material';
import { Toaster } from 'react-hot-toast';
import Login from './components/Login';
import TestList from './components/TestList';
import Layout from './components/Layout';
import { authAPI } from './api';

// Настраиваем цветовую палитру (используем твой фиолетовый цвет)
const theme = createTheme({
  palette: {
    primary: { main: '#4f46e5' },
    background: { default: '#f4f5f7' }
  },
  typography: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  shape: { borderRadius: 8 }
});

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(localStorage.getItem('token')));

  // Проверка авторизации при загрузке
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      return;
    }

    authAPI.profile()
      .then(res => setUser(res.data.data))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setChecking(false));
  }, []);

  // Слушаем событие выхода (если токен протух)
  useEffect(() => {
    const handleLogout = () => setUser(null);
    window.addEventListener('auth:logout', handleLogout);
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  if (checking) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>Загрузка...</div>;
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline /> {/* Сбрасывает стандартные стили браузера */}
      <Toaster position="top-right" /> {/* Всплывающие уведомления */}
      
      <BrowserRouter>
        {!user ? (
          // Если не авторизован - показываем только логин
          <Routes>
            <Route path="*" element={<Login onLogin={setUser} />} />
          </Routes>
        ) : (
          // Если авторизован - показываем каркас, а внутри страницы
          <Routes>
            <Route path="/" element={<Layout user={user} onLogout={handleLogout} />}>
  <Route index element={<TestList user={user} />} />
  <Route path="test/:id" element={<TestRunner />} />
  <Route path="profile" element={<Profile user={user} />} /> {/* <--- Профиль */}
  <Route path="*" element={<Navigate to="/" replace />} />
</Route>
          </Routes>
        )}
      </BrowserRouter>
    </ThemeProvider>
  );
}
