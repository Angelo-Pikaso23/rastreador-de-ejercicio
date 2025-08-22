// index.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
app.use(cors());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));

mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// Schemas
const exerciseSchema = new mongoose.Schema({
  description: { type: String, required: true },
  duration: { type: Number, required: true },
  date: { type: Date, required: true },
});

const userSchema = new mongoose.Schema({
  username: { type: String, required: true },
  log: [exerciseSchema],
});

const User = mongoose.model('User', userSchema);

// INDEX
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html');
});

// Create new user
app.post('/api/users', async (req, res) => {
  try {
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: 'username required' });

    const existing = await User.findOne({ username });
    // opcional: devolver existente en vez de crear duplicado
    if (existing) return res.json({ username: existing.username, _id: existing._id });

    const user = new User({ username, log: [] });
    await user.save();
    res.json({ username: user.username, _id: user._id });
  } catch (err) {
    res.status(500).json({ error: 'server error' });
  }
});

// Get all users
app.get('/api/users', async (req, res) => {
  try {
    const users = await User.find({}, 'username _id').exec();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'server error' });
  }
});

// Add exercise
app.post('/api/users/:_id/exercises', async (req, res) => {
  try {
    const userId = req.params._id;
    const { description, duration, date } = req.body;

    if (!description || !duration) {
      return res.status(400).json({ error: 'description and duration required' });
    }

    const dur = parseInt(duration);
    if (isNaN(dur)) return res.status(400).json({ error: 'duration must be a number' });

    // si no hay fecha, usar hoy
    const dateObj = date ? new Date(date) : new Date();
    // validar fecha
    if (isNaN(dateObj.getTime())) return res.status(400).json({ error: 'invalid date' });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'user not found' });

    const exercise = {
      description,
      duration: dur,
      date: dateObj,
    };

    user.log.push(exercise);
    await user.save();

    // Response shape requerido por freeCodeCamp
    res.json({
      _id: user._id,
      username: user.username,
      date: dateObj.toDateString(),
      duration: dur,
      description,
    });
  } catch (err) {
    res.status(500).json({ error: 'server error' });
  }
});

// Get logs with optional from,to,limit
app.get('/api/users/:_id/logs', async (req, res) => {
  try {
    const userId = req.params._id;
    const { from, to, limit } = req.query;

    const user = await User.findById(userId).exec();
    if (!user) return res.status(404).json({ error: 'user not found' });

    // Copiamos el log y filtramos por fecha si corresponde
    let logs = user.log.map((e) => ({
      description: e.description,
      duration: e.duration,
      date: e.date,
    }));

    if (from) {
      const fromDate = new Date(from);
      if (!isNaN(fromDate.getTime())) {
        logs = logs.filter((e) => e.date >= fromDate);
      }
    }
    if (to) {
      const toDate = new Date(to);
      if (!isNaN(toDate.getTime())) {
        logs = logs.filter((e) => e.date <= toDate);
      }
    }

    // ordenar por fecha asc (opcional) y aplicar limit
    logs.sort((a, b) => a.date - b.date);

    let limited = logs;
    const lim = limit ? parseInt(limit) : null;
    if (lim && !isNaN(lim)) {
      limited = logs.slice(0, lim);
    }

    // Formatear fecha a string como exige el ejercicio
    const logForResponse = limited.map((e) => ({
      description: e.description,
      duration: e.duration,
      date: e.date.toDateString(),
    }));

    res.json({
      _id: user._id,
      username: user.username,
      count: logs.length,
      log: logForResponse,
    });
  } catch (err) {
    res.status(500).json({ error: 'server error' });
  }
});

// Escuchar puerto
const listener = app.listen(process.env.PORT || 3000, () => {
  console.log('Your app is listening on port ' + listener.address().port);
});
