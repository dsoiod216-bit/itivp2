require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const Message = require('./mongo-models/Message');
const cors = require('cors');
const express = require('express');
const { Op } = require('sequelize'); // Вынесли сюда для чистоты
const { Test, Question, Result, sequelize } = require('./models');
const { authenticate, isTeacherOrAdmin } = require('./middleware/auth');
const mongoose = require('mongoose');
const MongoTest = require('./mongo-models/Test');
const app = express();

app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());

const PORT = process.env.PORT || 3000;

app.use('/auth',  require('./routes/auth'));
app.use('/admin', require('./routes/admin'));

app.get('/tests', authenticate, async (req, res, next) => {
  try {
    const { search } = req.query; 
 
    let whereCondition = {};
    if (search) {
      whereCondition.title = { [Op.iLike]: `%${search}%` }; 
    }

    const tests = await Test.findAll({
      where: whereCondition,
      include: [{ model: Question, as: 'questions' }],
      order: [[{ model: Question, as: 'questions' }, 'id', 'ASC']]
    });

    res.json({
      success: true,
      count: tests.length,
      data: tests.map(t => ({
        id: t.id,
        title: t.title,
        description: t.description,
        questionsCount: t.questions.length,
        passingScore: t.passingScore,
        timeLimit: t.timeLimit,
        createdAt: t.createdAt
      }))
    });
  } catch (e) { next(e); }
});

app.get('/tests/:id', authenticate, async (req, res, next) => {
  try {
    const test = await Test.findByPk(req.params.id, {
      include: [{ model: Question, as: 'questions' }],
      order: [[{ model: Question, as: 'questions' }, 'id', 'ASC']]
    });

    if (!test) {
      return res.status(404).json({ success: false, error: 'Тест не найден' });
    }

    const questionsForClient = test.questions.map(q => ({
      id: q.id,
      question: q.question,
      options: JSON.parse(q.options)
    }));

    res.json({
      success: true,
      data: {
        id: test.id,
        title: test.title,
        description: test.description,
        timeLimit: test.timeLimit,
        passingScore: test.passingScore,
        questions: questionsForClient,
        createdAt: test.createdAt
      }
    });
  } catch (e) { next(e); }
});

app.get('/results/user/:userId', authenticate, async (req, res, next) => {
  try {
    if (req.user.role === 'user' && req.user.id !== Number(req.params.userId)) {
      return res.status(403).json({ success: false, error: 'Доступ запрещен' });
    }

    const results = await Result.findAll({
      where: { userId: req.params.userId },
      order: [['createdAt', 'DESC']]
    });

    res.json({ success: true, data: results });
  } catch (e) { next(e); }
});

app.post('/tests', authenticate, isTeacherOrAdmin, async (req, res, next) => {
  try {
    const { title, description, questions, passingScore, timeLimit } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, error: 'Поле title обязательно' });
    }

    // Если вопросы не пришли, создаем дефолтный (как у тебя было)
    const questionsData = (questions && Array.isArray(questions) && questions.length > 0) 
      ? questions 
      : [{ question: 'Вопрос по умолчанию', options: ['Да', 'Нет'], correctAnswer: 0 }];

    // Валидация вопросов (опционально, но полезно)
    for (let q of questionsData) {
      if (!q || typeof q.question !== 'string' || !q.question.trim() || !Array.isArray(q.options) || q.options.length < 2 || q.options.some(option => typeof option !== 'string' || !option.trim()) || !Number.isInteger(q.correctAnswer) || q.correctAnswer < 0 || q.correctAnswer >= q.options.length) {
        return res.status(400).json({ success: false, error: 'Каждый вопрос должен иметь question и options (минимум 2)' });
      }
    }

    const newTest = await sequelize.transaction(async (t) => {
      const test = await Test.create({
        title,
        description: description || '',
        timeLimit: timeLimit || 600,
        passingScore: passingScore || 60
      }, { transaction: t });

      await Question.bulkCreate(
  questionsData.map(q => ({
    question: q.question,
    options: JSON.stringify(q.options), // ОБЯЗАТЕЛЬНО JSON.stringify
    correctAnswer: q.correctAnswer,
    testId: test.id
  })),
  { transaction: t }
);

      return test;
    });

    res.status(201).json({
      success: true,
      message: 'Тест создан',
      data: { id: newTest.id, title: newTest.title /* ... */ }
    });
  } catch (e) { next(e); }
});

app.get('/tests/:id/edit', authenticate, isTeacherOrAdmin, async (req, res, next) => {
  try {
    const test = await Test.findByPk(req.params.id, {
      include: [{ model: Question, as: 'questions' }],
      order: [[{ model: Question, as: 'questions' }, 'id', 'ASC']]
    });
    if (!test) return res.status(404).json({ success: false, error: 'Тест не найден' });
    res.json({ success: true, data: {
      id: test.id, title: test.title, description: test.description,
      passingScore: test.passingScore, timeLimit: test.timeLimit,
      questions: test.questions.map(q => ({ id: q.id, question: q.question, options: JSON.parse(q.options), correctAnswer: q.correctAnswer }))
    } });
  } catch (e) { next(e); }
});

app.put('/tests/:id', authenticate, isTeacherOrAdmin, async (req, res, next) => {
  try {
    const test = await Test.findByPk(req.params.id);
    if (!test) {
      return res.status(404).json({ success: false, error: 'Тест не найден' });
    }

    const { title, description, timeLimit, passingScore, questions } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, error: 'Поле title обязательно' });
    }

    if (questions !== undefined && (!Array.isArray(questions) || !questions.length || questions.some(q =>
      !q || typeof q.question !== 'string' || !q.question.trim() || !Array.isArray(q.options) || q.options.length < 2 ||
      q.options.some(option => typeof option !== 'string' || !option.trim()) ||
      !Number.isInteger(q.correctAnswer) || q.correctAnswer < 0 || q.correctAnswer >= q.options.length
    ))) return res.status(400).json({ success: false, error: 'Некорректные вопросы или варианты ответов' });

    await sequelize.transaction(async transaction => {
      await test.update({
      title,
      description: description ?? test.description,
      timeLimit: timeLimit ?? test.timeLimit,
      passingScore: passingScore ?? test.passingScore
      }, { transaction });
      if (questions !== undefined) {
        await Question.destroy({ where: { testId: test.id }, transaction });
        await Question.bulkCreate(questions.map(q => ({ question: q.question, options: JSON.stringify(q.options), correctAnswer: q.correctAnswer, testId: test.id })), { transaction });
      }
    });

    res.json({
      success: true,
      message: 'Тест обновлен',
      data: { 
        id: test.id, 
        title: test.title,
        description: test.description,
        passingScore: test.passingScore,
        timeLimit: test.timeLimit
      }
    });
  } catch (e) { next(e); }
});

app.delete('/tests/:id', authenticate, isTeacherOrAdmin, async (req, res, next) => {
  try {
    const test = await Test.findByPk(req.params.id);
    if (!test) {
      return res.status(404).json({ success: false, error: 'Тест не найден' });
    }

    const deleted = { id: test.id, title: test.title };
    await test.destroy();

    res.json({ success: true, message: 'Тест удален', data: deleted });
  } catch (e) { next(e); }
});

const generateCertificate = (userName, testTitle, score, total) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'CERT-';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return {
    code,
    userName,
    testTitle,
    score: `${score}/${total}`,
    percentage: Math.round((score / total) * 100),
    issuedAt: new Date().toISOString()
  };
};

app.post('/tests/:id/submit', authenticate, async (req, res, next) => {
  try {
    const test = await Test.findByPk(req.params.id, {
      include: [{ model: Question, as: 'questions' }],
      order: [[{ model: Question, as: 'questions' }, 'id', 'ASC']]
    });
    if (!test) {
      return res.status(404).json({ success: false, error: 'Тест не найден' });
    }

    const { answers } = req.body;
    const userName = req.user.email;

    if (!answers || !Array.isArray(answers)) {
      return res.status(400).json({ success: false, error: 'Требуется массив answers' });
    }
    if (answers.length !== test.questions.length) {
      return res.status(400).json({ success: false, error: `Требуется ${test.questions.length} ответов` });
    }

    let correct = 0;
    const details = test.questions.map((q, index) => {
      const isCorrect = answers[index] === q.correctAnswer;
      if (isCorrect) correct++;
      return {
        questionId: q.id,
        question: q.question,
        userAnswer: answers[index],
        correctAnswer: q.correctAnswer,
        isCorrect
      };
    });

    const total = test.questions.length;
    const percentage = Math.round((correct / total) * 100);
    const passed = percentage >= test.passingScore;

    let certificate = null;
    if (passed) {
      certificate = generateCertificate(userName, test.title, correct, total);
    }

    const saved = await Result.create({
      userName,
      userId: req.user.id,
      testId: test.id,
      testTitle: test.title,
      correct,
      total,
      percentage,
      passed,
      certificateCode: certificate ? certificate.code : null,
      certificateIssuedAt: certificate ? new Date() : null
    });

    res.status(201).json({
      success: true,
      data: {
        result: {
          id: saved.id,
          correct,
          total,
          percentage,
          passed
        },
        certificate,
        details: details.map(d => ({
          questionId: d.questionId,
          isCorrect: d.isCorrect
        })),
        message: passed ? '🎉 Поздравляем! Тест пройден!' : '😔 Тест не пройден. Попробуйте еще раз.'
      }
    });
  } catch (e) { next(e); }
});

app.get('/results', authenticate, async (req, res, next) => {
  try {
    const results = await Result.findAll({ where: req.user.role === 'user' ? { userId: req.user.id } : {}, order: [['createdAt', 'DESC']] });

    res.json({
      success: true,
      count: results.length,
      data: results.map(r => ({
        id: r.id,
        userName: r.userName,
        testTitle: r.testTitle,
        correct: r.correct,
        total: r.total,
        percentage: r.percentage,
        passed: r.passed,
        completedAt: r.createdAt
      }))
    });
  } catch (e) { next(e); }
});

app.get('/certificates/:code', async (req, res, next) => {
  try {
    const result = await Result.findOne({
      where: { certificateCode: req.params.code }
    });
    if (!result) {
      return res.status(404).json({ success: false, error: 'Сертификат не найден' });
    }
    res.json({
      success: true,
      data: {
        code: result.certificateCode,
        userName: result.userName,
        testTitle: result.testTitle,
        score: `${result.correct}/${result.total}`,
        percentage: result.percentage,
        issuedAt: result.certificateIssuedAt
      }
    });
  } catch (e) { next(e); }
});

app.get('/mongo/tests', authenticate, async (req, res, next) => {
  try {
    const tests = await MongoTest.find();
    res.json({ success: true, count: tests.length, data: tests });
  } catch (e) { next(e); }
});

app.post('/mongo/tests', authenticate, isTeacherOrAdmin, async (req, res, next) => {
  try {
    const newTest = await MongoTest.create(req.body);
    res.status(201).json({ success: true, message: 'Тест создан в MongoDB', data: newTest });
  } catch (e) { next(e); }
});

app.post('/mongo/tests/:id/questions', authenticate, isTeacherOrAdmin, async (req, res, next) => {
  try {
    const updatedTest = await MongoTest.findByIdAndUpdate(
      req.params.id,
      { $push: { questions: req.body } },
      { new: true, runValidators: true }
    );
    if (!updatedTest) return res.status(404).json({ success: false, error: 'Тест не найден' });
    res.json({ success: true, message: 'Вопрос добавлен', data: updatedTest });
  } catch (e) { next(e); }
});

app.get('/mongo/tests/:id', authenticate, async (req, res, next) => {
  try {
    const test = await MongoTest.findById(req.params.id);
    if (!test) return res.status(404).json({ success: false, error: 'Тест не найден' });
    res.json({ success: true, data: test });
  } catch (e) { next(e); }
});

app.put('/mongo/tests/:id', authenticate, isTeacherOrAdmin, async (req, res, next) => {
  try {
    const updated = await MongoTest.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ success: false, error: 'Тест не найден' });
    res.json({ success: true, message: 'Тест обновлен', data: updated });
  } catch (e) { next(e); }
});

app.delete('/mongo/tests/:id', authenticate, isTeacherOrAdmin, async (req, res, next) => {
  try {
    const deleted = await MongoTest.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, error: 'Тест не найден' });
    res.json({ success: true, message: 'Тест удален', data: deleted });
  } catch (e) { next(e); }
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Backend is healthy' });
});


app.use(cors({ origin: 'http://localhost', credentials: true }));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173', 
    methods: ['GET', 'POST'],
    credentials: true
  }
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Требуется авторизация'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { User } = require('./models'); 
    const user = await User.findByPk(decoded.id);
    if (!user) return next(new Error('Пользователь не найден'));
    socket.user = { id: user.id, email: user.email, role: user.role };
    next();
  } catch (err) {
    next(new Error('Недействительный токен'));
  }
});
io.on('connection', (socket) => {
  console.log(`🟢 Пользователь подключился: ${socket.user.email}`);
  socket.on('join_room', async (testId) => {
    testId = Number(testId);
    if (!Number.isSafeInteger(testId) || testId < 1) return;
    socket.join(`test_${testId}`);
    socket.to(`test_${testId}`).emit('user_joined', {
      message: `${socket.user.email} присоединился к обсуждению`,
      user: socket.user.email
    });
    try {
      const history = await Message.find({ testId }).sort({ timestamp: -1, _id: -1 }).limit(50).lean();
      socket.emit('chat_history', history.reverse());
    } catch (err) {
      console.error('Ошибка загрузки истории:', err);
      socket.emit('chat_error', 'Не удалось загрузить историю сообщений');
    }
  });
  socket.on('send_message', async (data, acknowledge = () => {}) => {
    try {
      if (typeof acknowledge !== 'function') acknowledge = () => {};
      const testId = Number(data?.testId);
      const text = typeof data?.text === 'string' ? data.text.trim() : '';
      if (!Number.isSafeInteger(testId) || testId < 1 || !socket.rooms.has(`test_${testId}`) || !text || text.length > 2000) {
        return acknowledge({ success: false, error: 'Не удалось отправить сообщение' });
      }
      const newMessage = await Message.create({
        testId,
        userEmail: socket.user.email,
        text
      });
      io.to(`test_${testId}`).emit('receive_message', {
        _id: newMessage._id,
        userEmail: newMessage.userEmail,
        text: newMessage.text,
        timestamp: newMessage.timestamp
      });
      acknowledge({ success: true });
    } catch (err) {
      console.error('Ошибка сохранения сообщения:', err);
      if (typeof acknowledge === 'function') acknowledge({ success: false, error: 'Не удалось сохранить сообщение' });
    }
  });
  socket.on('disconnect', () => {
    console.log(`🔴 Пользователь отключился: ${socket.user.email}`);
  });
});

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('⚠️ Ошибка MongoDB:', err.message));

sequelize.authenticate()
  .then(() => console.log('✅ Подключение к Supabase работает'))
  .catch(err => console.error('⚠️ Ошибка Postgres:', err.message));

server.listen(PORT, () => {
  console.log(`🚀 Платформа тестирования запущена на порту ${PORT}`);
  console.log(`📍 http://localhost:${PORT}`);
});

module.exports = app;
