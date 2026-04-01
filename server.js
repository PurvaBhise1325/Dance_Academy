const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const path = require('path');
const pool = require('./db');
require('dotenv').config();

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Sessions
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false, // good for login flows
    cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 2 } // 2 hours
  })
);

// Static front-end
app.use(express.static(path.join(__dirname, 'public')));

// Helpers
function requireStudent(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'student') return next();
  return res.status(401).json({ error: 'Unauthorized' });
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.admin === true) return next();
  return res.status(401).json({ error: 'Unauthorized' });
}

// Auth routes
app.post('/api/register', async (req, res) => {
  try {
    const { name, username, email, phone, course, password } = req.body;
    if (!name || !username || !email || !phone || !course || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Validate course
    const allowed = ['Kathak', 'Hip Hop', 'Indian Classical', 'Ballet'];
    if (!allowed.includes(course)) return res.status(400).json({ error: 'Invalid course' });

    // Check duplicates
    const [exists] = await pool.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );
    if (exists.length > 0) return res.status(409).json({ error: 'Username or Email already exists' });

    // Hash password
    const hash = await bcrypt.hash(password, 10);

    // Create user
    const [result] = await pool.query(
      'INSERT INTO users (name, username, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?, "student")',
      [name, username, email, phone, hash]
    );

    // Enroll once
    await pool.query('INSERT INTO enrollments (user_id, course) VALUES (?, ?)', [result.insertId, course]);

    return res.json({ message: 'Registered successfully, please log in.' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { identifier, password } = req.body; // identifier = username or email
    if (!identifier || !password) return res.status(400).json({ error: 'Identifier and password required' });

    const [rows] = await pool.query(
      'SELECT id, name, username, email, password_hash, role FROM users WHERE username = ? OR email = ? LIMIT 1',
      [identifier, identifier]
    );
    if (rows.length === 0) return res.status(401).json({ error: 'Invalid credentials' });

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    req.session.user = { id: user.id, name: user.name, role: user.role };
    return res.json({ message: 'Login successful', role: user.role });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'Logged out' }));
});

// Student endpoints
app.get('/api/me', requireStudent, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name FROM users WHERE id = ?',
      [req.session.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    return res.json(rows[0]);
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/student/enrollment', requireStudent, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.name, u.email, u.phone, e.course, e.created_at
       FROM users u JOIN enrollments e ON e.user_id = u.id
       WHERE u.id = ?`,

      [req.session.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Enrollment not found' });
    return res.json(rows[0]);
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Admin auth (env-based)
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (
    username === process.env.ADMIN_USERNAME &&
    password === process.env.ADMIN_PASSWORD
  ) {
    req.session.admin = true;
    return res.json({ message: 'Admin login successful' });
  }
  return res.status(401).json({ error: 'Invalid admin credentials' });
});

// Admin CRUD + stats
app.get('/api/admin/students', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.name, u.username, u.email, u.phone, e.course, u.created_at
       FROM users u
       LEFT JOIN enrollments e ON e.user_id = u.id
       WHERE u.role = 'student'
       ORDER BY u.created_at DESC`

    );
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

app.put('/api/admin/students/:id', requireAdmin, async (req, res) => {
  try {
    const { name, email, phone, course } = req.body;
    const { id } = req.params;

    const allowed = ['Kathak', 'Hip Hop', 'Indian Classical', 'Ballet'];
    if (course && !allowed.includes(course)) return res.status(400).json({ error: 'Invalid course' });

    await pool.query('UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ?', [
      name, email, phone, id
    ]);

    if (course) {
      await pool.query(
        'INSERT INTO enrollments (user_id, course) VALUES (?, ?) ON DUPLICATE KEY UPDATE course = VALUES(course)',
        [id, course]
      );
    }

    return res.json({ message: 'Student updated' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/admin/students/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM users WHERE id = ?', [id]); // cascades to enrollments
    return res.json({ message: 'Student deleted' });
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/admin/stats', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT course, COUNT(*) as count
       FROM enrollments
       GROUP BY course
       ORDER BY course ASC`
    );
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

// Fallback to index.html for root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Dance Academy server running on http://localhost:${port}`));

