const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  question: { type: String, required: true },
  options: [{ type: String }],
  correctAnswer: { type: Number, required: true }
});

const testSchema = new mongoose.Schema({
  title: { 
    type: String, 
    required: [true, 'Название теста обязательно'] 
  },
  description: { type: String, default: '' },
  passingScore: { type: Number, default: 60 },
  timeLimit: { type: Number, default: 600 },

  questions: [questionSchema],
  
  tags: [{ type: String }],
  
  createdAt: { type: Date, default: Date.now }
});

const Test = mongoose.model('Test', testSchema);

module.exports = Test;