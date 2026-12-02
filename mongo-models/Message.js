const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  testId: { type: Number, required: true }, 
  userEmail: { type: String, required: true },
  text: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Message', messageSchema);