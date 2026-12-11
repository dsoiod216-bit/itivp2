import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { Alert, Box, Button, IconButton, Paper, TextField, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SendIcon from '@mui/icons-material/Send';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';

export default function Chat({ testId, user, onClose }) {
  const socketRef = useRef(null);
  const endRef = useRef(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const socket = io('/', { auth: { token: localStorage.getItem('token') } });
    socketRef.current = socket;
    socket.on('connect', () => { setConnected(true); setError(''); socket.emit('join_room', testId); });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => { setConnected(false); setError('Нет подключения к чату. Повторяем попытку…'); });
    socket.on('chat_error', setError);
    socket.on('chat_history', history => setMessages(current => {
      const combined = [...history, ...current];
      return [...new Map(combined.map(message => [message._id, message])).values()]
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    }));
    socket.on('receive_message', message => setMessages(current => current.some(m => m._id === message._id) ? current : [...current, message]));
    return () => { socket.disconnect(); socketRef.current = null; };
  }, [testId]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages]);

  const send = event => {
    event.preventDefault();
    const text = input.trim();
    if (!text || !connected || sending) return;
    setSending(true);
    socketRef.current.timeout(10000).emit('send_message', { testId, text }, (err, response) => {
      setSending(false);
      if (err || !response?.success) { setError(response?.error || 'Не удалось отправить сообщение. Попробуйте ещё раз.'); return; }
      setInput(current => current === text ? '' : current);
      setError('');
    });
  };

  return (
    <Paper elevation={12} role="dialog" aria-label="Чат теста" sx={{ position: 'fixed', right: { xs: 12, sm: 24 }, bottom: { xs: 12, sm: 24 }, width: { xs: 'calc(100vw - 24px)', sm: 380 }, height: 'min(560px, calc(100dvh - 24px))', zIndex: 1300, display: 'flex', flexDirection: 'column', borderRadius: 3, overflow: 'hidden' }}>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5, bgcolor: 'primary.main', color: 'white' }}>
        <ForumOutlinedIcon />
        <Box sx={{ flex: 1 }}><Typography fontWeight={700}>Обсуждение теста</Typography><Typography variant="caption" sx={{ opacity: 0.85 }}>{connected ? 'Подключено' : 'Подключение…'}</Typography></Box>
        <IconButton aria-label="Закрыть чат" onClick={onClose} sx={{ color: 'white' }}><CloseIcon /></IconButton>
      </Box>
      {error && <Alert severity="error" sx={{ borderRadius: 0 }}>{error}</Alert>}
      <Box sx={{ flex: 1, overflowY: 'auto', p: 2, bgcolor: '#f4f5f7', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {messages.length === 0 && <Typography color="text.secondary" variant="body2" sx={{ textAlign: 'center', mt: 5 }}>Пока нет сообщений. Начните обсуждение!</Typography>}
        {messages.map(message => {
          const mine = message.userEmail === user?.email;
          return <Box key={message._id} sx={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', p: 1.5, borderRadius: 2, bgcolor: mine ? '#e0e7ff' : 'white', overflowWrap: 'anywhere' }}>
            <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 700 }}>{mine ? 'Вы' : message.userEmail}</Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{message.text}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'right', mt: 0.5 }}>{new Date(message.timestamp).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</Typography>
          </Box>;
        })}
        <div ref={endRef} />
      </Box>
      <Box component="form" onSubmit={send} sx={{ p: 1.5, display: 'flex', gap: 1, borderTop: '1px solid', borderColor: 'divider' }}>
        <TextField fullWidth size="small" placeholder="Сообщение…" value={input} onChange={event => setInput(event.target.value)} slotProps={{ htmlInput: { maxLength: 2000, 'aria-label': 'Сообщение' } }} />
        <Button type="submit" variant="contained" aria-label="Отправить сообщение" disabled={!connected || sending || !input.trim()} sx={{ minWidth: 48 }}><SendIcon /></Button>
      </Box>
    </Paper>
  );
}
