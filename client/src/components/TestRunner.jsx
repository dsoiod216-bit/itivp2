import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { testsAPI } from '../api';
import { Box, Typography, Paper, Radio, RadioGroup, FormControlLabel, Button, CircularProgress, Alert } from '@mui/material';
import toast from 'react-hot-toast';

export default function TestRunner() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [test, setTest] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    testsAPI.getById(id)
      .then(res => setTest(res.data.data))
      .catch(() => setError('Не удалось загрузить тест'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAnswerChange = (questionId, optionIndex) => {
    setAnswers({ ...answers, [questionId]: optionIndex });
  };

  const handleSubmit = async () => {
    // Формируем массив ответов в порядке вопросов
    const answerArray = test.questions.map(q => answers[q.id] !== undefined ? answers[q.id] : -1);
    
    try {
      const res = await testsAPI.submit(id, answerArray);
      setResult(res.data.data);
      toast.success('Тест завершен!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка при отправке ответов');
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!test) return null;

  if (result) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center', maxWidth: 600, mx: 'auto', mt: 4, borderRadius: 3 }}>
        <Typography variant="h4" sx={{ mb: 2, fontWeight: 'bold', color: result.result.passed ? '#16a34a' : '#dc2626' }}>
          {result.message}
        </Typography>
        <Typography variant="h5" sx={{ mb: 4 }}>Ваш результат: {result.result.percentage}%</Typography>
        
        {result.certificate && (
          <Box sx={{ p: 3, bgcolor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 2, mb: 4 }}>
            <Typography variant="h6" color="success.main" gutterBottom>🎉 Сертификат выдан!</Typography>
            <Typography variant="body1">Код сертификата: <strong>{result.certificate.code}</strong></Typography>
          </Box>
        )}

        <Button variant="contained" size="large" onClick={() => navigate('/')}>Вернуться к списку</Button>
      </Paper>
    );
  }

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto' }}>
      <Typography variant="h4" sx={{ fontWeight: 600, mb: 1 }}>{test.title}</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>{test.description}</Typography>

      {test.questions.map((q, index) => (
        <Paper key={q.id} sx={{ p: 3, mb: 3, borderRadius: 2 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>{index + 1}. {q.question}</Typography>
          <RadioGroup 
            value={answers[q.id] !== undefined ? answers[q.id] : ''} 
            onChange={(e) => handleAnswerChange(q.id, Number(e.target.value))}
          >
            {q.options.map((opt, optIndex) => (
              <FormControlLabel key={optIndex} value={optIndex} control={<Radio />} label={opt} sx={{ mb: 1 }} />
            ))}
          </RadioGroup>
        </Paper>
      ))}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 4 }}>
        <Button variant="outlined" onClick={() => navigate('/')}>Отмена</Button>
        <Button variant="contained" size="large" onClick={handleSubmit} disabled={Object.keys(answers).length !== test.questions.length}>
          Завершить тест
        </Button>
      </Box>
    </Box>
  );
}
