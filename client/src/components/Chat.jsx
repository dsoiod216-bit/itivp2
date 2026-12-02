import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

export default function Chat({ testId, onClose }) {
  const [socket, setSocket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [notifications, setNotifications] = useState([]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const newSocket = io('http://localhost:3000', {
      auth: { token }
    });

    setSocket(newSocket);
    newSocket.on('connect', () => {
      console.log('Подключено к сокету');
      newSocket.emit('join_room', testId);
    });
    newSocket.on('chat_history', (history) => {
      setMessages(history);
    });
    newSocket.on('receive_message', (msg) => {
      setMessages((prev) => [...prev, msg]);
    });
    newSocket.on('user_joined', (data) => {
      setNotifications((prev) => [...prev, data.message]);
      setTimeout(() => setNotifications((prev) => prev.slice(1)), 3000); 
    });
    newSocket.on('connect_error', (err) => {
      alert('Ошибка подключения: ' + err.message);
    });

    return () => newSocket.disconnect();
  }, [testId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (e) => {
    e.preventDefault();
    if (!input.trim() || !socket) return;
    
    socket.emit('send_message', { testId, text: input });
    setInput('');
  };

  return (
    <div className="chat-modal" style={{ position: 'fixed', bottom: 20, right: 20, width: 300, background: 'white', border: '1px solid #ccc', padding: 10, borderRadius: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
        <h4>Чат теста #{testId}</h4>
        <button onClick={onClose}>×</button>
      </div>
      
      <div style={{ height: 200, overflowY: 'auto', border: '1px solid #eee', padding: 5, marginBottom: 10, fontSize: '12px' }}>
        {messages.map((m, i) => (
          <div key={i} style={{ marginBottom: 5 }}>
            <strong>{m.userEmail}:</strong> {m.text}
          </div>
        ))}
        {notifications.map((n, i) => (
          <div key={`n-${i}`} style={{ color: 'gray', fontStyle: 'italic', fontSize: '10px' }}>{n}</div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={sendMessage} style={{ display: 'flex', gap: 5 }}>
        <input 
          value={input} 
          onChange={(e) => setInput(e.target.value)} 
          placeholder="Введите сообщение..." 
          style={{ flex: 1, padding: 5 }}
        />
        <button type="submit">➤</button>
      </form>
    </div>
  );
}