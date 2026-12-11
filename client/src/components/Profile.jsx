import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { testsAPI } from '../api';
import { 
  Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, 
  TableHead, TableRow, Chip, CircularProgress, Alert, Avatar, Button 
} from '@mui/material';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

export default function Profile({ user }) {
  const navigate = useNavigate();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user?.id) {
      testsAPI.getUserResults(user.id)
        .then(res => setResults(res.data.data))
        .catch(() => setError('Не удалось загрузить историю тестов'))
        .finally(() => setLoading(false));
    }
  }, [user?.id]);

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      {/* Кнопка возврата - исправлена */}
      <Box sx={{ mb: 3 }}>
        <Button 
          variant="text"
          startIcon={<ArrowBackIcon />} 
          onClick={() => navigate('/')} 
          sx={{ textTransform: 'none', fontWeight: 'bold', color: '#4f46e5' }}
        >
          Вернуться на главную
        </Button>
      </Box>

      {/* Карточка профиля */}
      <Paper sx={{ p: 4, mb: 4, display: 'flex', alignItems: 'center', gap: 3, borderRadius: 3, boxShadow: 2 }}>
        <Avatar sx={{ width: 80, height: 80, bgcolor: '#4f46e5', fontSize: 32 }}>
          {user?.email ? user.email[0].toUpperCase() : 'U'}
        </Avatar>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 600, color: '#1e293b' }}>
            {user?.email || 'Пользователь'}
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
            Роль в системе: <strong>{user?.role || 'user'}</strong>
          </Typography>
        </Box>
      </Paper>

      {/* Таблица результатов */}
      <Typography variant="h6" sx={{ mb: 2, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1, color: '#1e293b' }}>
        <AssignmentTurnedInIcon color="primary" /> История пройденных тестов
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {results.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center', color: 'text.secondary', borderRadius: 3 }} elevation={0} variant="outlined">
          <Typography variant="h6" sx={{ mb: 1 }}>Пока пусто</Typography>
          <Typography variant="body1">Вы еще не проходили ни одного теста.</Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} sx={{ borderRadius: 2, boxShadow: 2 }}>
          <Table>
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell><strong>Название теста</strong></TableCell>
                <TableCell align="center"><strong>Результат</strong></TableCell>
                <TableCell align="center"><strong>Статус</strong></TableCell>
                <TableCell align="center"><strong>Сертификат</strong></TableCell>
                <TableCell align="right"><strong>Дата</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {results.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell sx={{ fontWeight: 500 }}>{r.testTitle}</TableCell>
                  <TableCell align="center">{r.correct} / {r.total} ({r.percentage}%)</TableCell>
                  <TableCell align="center">
                    <Chip label={r.passed ? 'Сдан' : 'Не сдан'} color={r.passed ? 'success' : 'error'} size="small" variant="outlined" sx={{ fontWeight: 'bold' }} />
                  </TableCell>
                  <TableCell align="center">
                    {r.certificateCode ? (
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', bgcolor: '#f0fdf4', color: '#166534', p: 0.5, px: 1, borderRadius: 1, display: 'inline-block', fontWeight: 'bold' }}>
                        {r.certificateCode}
                      </Typography>
                    ) : '—'}
                  </TableCell>
                  <TableCell align="right" sx={{ color: 'text.secondary' }}>
                    {new Date(r.createdAt).toLocaleDateString('ru-RU')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}