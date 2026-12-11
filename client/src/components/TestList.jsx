import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { testsAPI } from '../api';
import { useDebounce } from '../hooks/useDebounce';
import Chat from './Chat';
import { 
  Box, Typography, TextField, Button, Grid, Card, CardContent, 
  CardActions, IconButton, Dialog, DialogTitle, DialogContent, DialogActions, 
  CircularProgress, Alert, Paper, Radio 
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import ChatIcon from '@mui/icons-material/Chat';
import AddIcon from '@mui/icons-material/Add';
import toast from 'react-hot-toast';

export default function TestList({ user }) {
  const navigate = useNavigate();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [openModal, setOpenModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [passingScore, setPassingScore] = useState(60);
  const [questions, setQuestions] = useState([]); 
  const [editingId, setEditingId] = useState(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 500);
  const [activeChatId, setActiveChatId] = useState(null);

  const canEdit = user?.role === 'teacher' || user?.role === 'admin';

  const loadTests = async (search = '') => {
    setLoading(true);
    setError(null);
    try {
      const res = await testsAPI.getAll(search);
      setTests(res.data.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Не удалось загрузить тесты');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => loadTests(debouncedSearch));
  }, [debouncedSearch]);

  const handleOpenModal = async (test = null) => {
    if (test) {
      try {
        const response = await testsAPI.getForEdit(test.id);
        test = response.data.data;
      } catch {
        toast.error('Не удалось загрузить вопросы теста');
        return;
      }
      setEditingId(test.id);
      setTitle(test.title);
      setDescription(test.description || '');
      setPassingScore(test.passingScore);
      
      // Если вопросы уже есть в объекте теста, загружаем. Если нет - пустой массив.
      // ВАЖНО: options должны быть массивом
      const parsedQuestions = (test.questions || []).map(q => ({
        ...q,
        options: Array.isArray(q.options) ? q.options : JSON.parse(q.options || '[]')
      }));
      setQuestions(parsedQuestions); 
    } else {
      setEditingId(null);
      setTitle('');
      setDescription('');
      setPassingScore(60);
      setQuestions([]);
    }
    setOpenModal(true);
  };

  const handleCloseModal = () => setOpenModal(false);

  // --- Логика работы с вопросами ---
  const addQuestion = () => {
    setQuestions([...questions, { question: '', options: ['', ''], correctAnswer: 0 }]);
  };

  const removeQuestion = (index) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const updateQuestionText = (index, value) => {
    const newQuestions = [...questions];
    newQuestions[index].question = value;
    setQuestions(newQuestions);
  };

  const updateOption = (qIndex, optIndex, value) => {
    const newQuestions = [...questions];
    newQuestions[qIndex].options[optIndex] = value;
    setQuestions(newQuestions);
  };

  const setCorrectAnswer = (qIndex, optIndex) => {
    const newQuestions = [...questions];
    newQuestions[qIndex].correctAnswer = optIndex;
    setQuestions(newQuestions);
  };

  const addOption = (qIndex) => {
    const newQuestions = [...questions];
    newQuestions[qIndex].options.push('');
    setQuestions(newQuestions);
  };

  const removeOption = (qIndex, optIndex) => {
    const newQuestions = [...questions];
    if (newQuestions[qIndex].options.length <= 2) {
      return toast.error('Должно быть минимум 2 варианта');
    }
    newQuestions[qIndex].options.splice(optIndex, 1);
    if (newQuestions[qIndex].correctAnswer === optIndex) {
      newQuestions[qIndex].correctAnswer = 0;
    } else if (newQuestions[qIndex].correctAnswer > optIndex) {
      newQuestions[qIndex].correctAnswer -= 1;
    }
    setQuestions(newQuestions);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return toast.error('Введите название');
    if (questions.length === 0) return toast.error('Добавьте хотя бы один вопрос');

    // Формируем чистый массив вопросов
    const cleanQuestions = questions.map(q => ({
      question: q.question.trim(),
      options: q.options.map(o => o.trim()),
      correctAnswer: Number(q.correctAnswer)
    }));

    const data = {
      title,
      description,
      passingScore: Number(passingScore),
      timeLimit: 600,
      questions: cleanQuestions
    };

    try {
      if (editingId) {
        await testsAPI.update(editingId, data);
        toast.success('Тест обновлен');
      } else {
        await testsAPI.create(data);
        toast.success('Тест создан');
      }
      handleCloseModal();
      loadTests(debouncedSearch);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Ошибка при сохранении');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Удалить тест?')) return;
    try {
      await testsAPI.remove(id);
      toast.success('Удалено');
      loadTests(debouncedSearch);
    } catch {
      toast.error('Не удалось удалить');
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 600, color: '#1e293b' }}>Тесты</Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <TextField size="small" placeholder="Поиск..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          {canEdit && <Button variant="contained" startIcon={<AddIcon />} onClick={() => handleOpenModal()}>Создать</Button>}
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? <CircularProgress /> : (
        <Grid container spacing={3}>
          {tests.map((test) => (
            <Grid item xs={12} sm={6} md={4} key={test.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', borderRadius: 2 }}>
                <CardContent sx={{ flexGrow: 1 }}>
                  <Typography variant="h6" fontWeight={600}>{test.title}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{test.description}</Typography>
                </CardContent>
                <CardActions sx={{ justifyContent: 'space-between', p: 2 }}>
                  <Button variant="contained" color="success" size="small" onClick={() => navigate(`/test/${test.id}`)}>Пройти</Button>
                  <Box>
                    <IconButton onClick={() => setActiveChatId(test.id)} color="primary"><ChatIcon /></IconButton>
                    {canEdit && (
                      <>
                        <IconButton onClick={() => handleOpenModal(test)} color="warning"><EditIcon /></IconButton>
                        <IconButton onClick={() => handleDelete(test.id)} color="error"><DeleteIcon /></IconButton>
                      </>
                    )}
                  </Box>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* МОДАЛЬНОЕ ОКНО */}
      <Dialog open={openModal} onClose={handleCloseModal} fullWidth maxWidth="md">
        <form onSubmit={handleSubmit}>
          <DialogTitle>{editingId ? 'Редактировать' : 'Создать тест'}</DialogTitle>
          <DialogContent dividers>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 3 }}>
              <TextField label="Название" value={title} onChange={(e) => setTitle(e.target.value)} fullWidth required />
              <TextField label="Описание" value={description} onChange={(e) => setDescription(e.target.value)} fullWidth />
              <TextField label="Проходной балл (%)" type="number" value={passingScore} onChange={(e) => setPassingScore(e.target.value)} fullWidth />
            </Box>

            <Typography variant="h6" sx={{ mb: 2 }}>Вопросы</Typography>
            {questions.map((q, qIndex) => (
              <Paper key={qIndex} variant="outlined" sx={{ p: 2, mb: 2, bgcolor: '#f8fafc' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                  <Typography fontWeight="bold">Вопрос {qIndex + 1}</Typography>
                  <IconButton size="small" color="error" onClick={() => removeQuestion(qIndex)}><DeleteIcon /></IconButton>
                </Box>
                <TextField label="Текст вопроса" fullWidth value={q.question} onChange={(e) => updateQuestionText(qIndex, e.target.value)} sx={{ mb: 2 }} />
                
                {q.options.map((opt, optIndex) => (
                  <Box key={optIndex} sx={{ display: 'flex', gap: 1, mb: 1, alignItems: 'center' }}>
                    <Radio checked={q.correctAnswer === optIndex} onChange={() => setCorrectAnswer(qIndex, optIndex)} color="success" />
                    <TextField size="small" fullWidth label={`Вариант ${optIndex + 1}`} value={opt} onChange={(e) => updateOption(qIndex, optIndex, e.target.value)} />
                    <IconButton size="small" onClick={() => removeOption(qIndex, optIndex)}><DeleteIcon fontSize="small" /></IconButton>
                  </Box>
                ))}
                <Button size="small" onClick={() => addOption(qIndex)}>+ Вариант</Button>
              </Paper>
            ))}
            <Button variant="outlined" fullWidth onClick={addQuestion} sx={{ borderStyle: 'dashed' }}>+ Добавить вопрос</Button>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseModal}>Отмена</Button>
            <Button type="submit" variant="contained">Сохранить</Button>
          </DialogActions>
        </form>
      </Dialog>

      {activeChatId && <Chat key={activeChatId} testId={activeChatId} user={user} onClose={() => setActiveChatId(null)} />}
    </Box>
  );
}
