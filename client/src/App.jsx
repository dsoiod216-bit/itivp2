import { useState, useEffect } from 'react';
import Login from './components/Login';
import TestList from './components/TestList';
import { authAPI } from './api';
import './App.css';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setChecking(false);
      return;
    }

    authAPI.profile()
      .then(res => setUser(res.data.data))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setChecking(false));
  }, []);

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
    return <div className="loading-screen">Проверка авторизации...</div>;
  }

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  return <TestList user={user} onLogout={handleLogout} />;
}