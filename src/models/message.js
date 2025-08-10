const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: {
    type: String,
    required: true,
  },
  recipient: { // Can be a username (private) or a group name (group)
    type: String,
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  type: { // 'private' or 'group'
    type: String,
    required: true,
    enum: ['private', 'group'],
  },
}, { timestamps: true }); // Automatically adds createdAt and updatedAt timestamps

const Message = mongoose.model('Message', messageSchema);

module.exports = Message;