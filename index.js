const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const connectDB = require('./src/db/connection');
const Message = require('./src/models/message');
require('dotenv').config();

// Connect to Database
connectDB();

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 8000;

const users = {}; 
const groups = ['General', 'Tech Talk'];

app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
  console.log('✅ A user connected:', socket.id);

  socket.on('user-joined', (username) => {
    users[socket.id] = username;
    socket.join('General');
    socket.join('Tech Talk');
    
    io.emit('online-users', Object.values(users));
    socket.emit('group-list', groups);
    console.log(`${username} joined`);
  });

  socket.on('create-group', (groupName) => {
    if (!groups.includes(groupName)) {
        groups.push(groupName);
        io.emit('group-list', groups);
    }
  });

  socket.on('join-group', (groupName) => {
    socket.join(groupName);
  });

  socket.on('chat-message', async ({ recipient, message, type }) => {
    const sender = users[socket.id];

    const newMessage = new Message({
      sender,
      recipient,
      content: message,
      type,
    });
    await newMessage.save();

    if (type === 'private') {
      const recipientSocketId = Object.keys(users).find(id => users[id] === recipient);
      if (recipientSocketId) {
        io.to(recipientSocketId).emit('chat-message', { sender, message, type: 'private' });
      }
    } else if (type === 'group') {
      socket.to(recipient).emit('chat-message', { sender, message, type: recipient });
    }
  });

  socket.on('request-chat-history', async ({ recipient, type }) => {
    const sender = users[socket.id];
    let history = [];

    if (type === 'private') {
      history = await Message.find({
        type: 'private',
        $or: [
          { sender: sender, recipient: recipient },
          { sender: recipient, recipient: sender },
        ],
      }).sort({ timestamp: 1 });
    } else if (type === 'group') {
      history = await Message.find({ type: 'group', recipient: recipient }).sort({ timestamp: 1 });
    }
    
    socket.emit('chat-history', history);
  });

  socket.on('typing-start', ({ recipient, type }) => {
    const sender = users[socket.id];
    if (type === 'private') {
        const recipientSocketId = Object.keys(users).find(id => users[id] === recipient);
        if (recipientSocketId) {
            io.to(recipientSocketId).emit('typing-start', { sender, type: 'private' });
        }
    } else if (type === 'group') {
        socket.to(recipient).emit('typing-start', { sender, type: recipient });
    }
  });

  socket.on('typing-stop', ({ recipient, type }) => {
    const sender = users[socket.id];
    if (type === 'private') {
        const recipientSocketId = Object.keys(users).find(id => users[id] === recipient);
        if (recipientSocketId) {
            io.to(recipientSocketId).emit('typing-stop', { sender, type: 'private' });
        }
    } else if (type === 'group') {
        socket.to(recipient).emit('typing-stop', { sender, type: recipient });
    }
  });

  socket.on('disconnect', () => {
    const username = users[socket.id];
    if (username) {
      console.log(`❌ ${username} disconnected`);
      delete users[socket.id];
      io.emit('online-users', Object.values(users));
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server started at http://localhost:${PORT} 🚀`);
});