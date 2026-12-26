import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(cors({ origin: ['http://127.0.0.1:5173', 'http://localhost:5173'] }));
app.use(express.json({ limit: '1mb' }));

const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const number = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const dateFrom = (req) => validDate(req.query.date) ? req.query.date : new Date().toISOString().slice(0, 10);

app.get('/api/health', (_req, res) => res.json({ ok: true, app: 'FitPro Fitness Tracker' }));

app.get('/api/dashboard', (req, res) => {
  const date = dateFrom(req);
  const nutrition = db.prepare(`SELECT * FROM nutrition_entries WHERE log_date = ? ORDER BY id DESC`).all(date);
  const workout = db.prepare(`SELECT * FROM workout_entries WHERE log_date = ? ORDER BY id DESC`).all(date);
  const totals = nutrition.reduce((a, x) => ({
    calories: a.calories + x.calories,
    protein: a.protein + x.protein,
    carbs: a.carbs + x.carbs,
    fat: a.fat + x.fat
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
  const daily = db.prepare(`SELECT * FROM daily_logs WHERE log_date = ?`).get(date) || {
    log_date: date, water_ml: 0, sleep_hours: 0, checks_json: '{}'
  };
  const weightHistory = db.prepare(`SELECT log_date, weight_kg, waist_cm FROM body_metrics ORDER BY log_date DESC LIMIT 30`).all().reverse();
  const latestWeight = db.prepare(`SELECT weight_kg FROM body_metrics ORDER BY log_date DESC LIMIT 1`).get();
  const previousWeight = db.prepare(`SELECT weight_kg FROM body_metrics ORDER BY log_date DESC LIMIT 1 OFFSET 1`).get();
  res.json({ date, nutrition, workout, totals, daily: { ...daily, checks: JSON.parse(daily.checks_json || '{}') }, weightHistory, latestWeight: latestWeight?.weight_kg ?? 65, previousWeight: previousWeight?.weight_kg ?? null });
});

app.get('/api/nutrition', (req, res) => {
  res.json(db.prepare(`SELECT * FROM nutrition_entries WHERE log_date = ? ORDER BY id DESC`).all(dateFrom(req)));
});
app.post('/api/nutrition', (req, res) => {
  const { name, meal_type = 'Other' } = req.body || {};
  const date = validDate(req.body?.log_date) ? req.body.log_date : new Date().toISOString().slice(0, 10);
  if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'Food name is required.' });
  const values = [date, name.trim().slice(0, 100), Math.max(0, Math.round(number(req.body.calories))), Math.max(0, number(req.body.protein)), Math.max(0, number(req.body.carbs)), Math.max(0, number(req.body.fat)), String(meal_type).slice(0, 30)];
  const info = db.prepare(`INSERT INTO nutrition_entries (log_date,name,calories,protein,carbs,fat,meal_type) VALUES (?,?,?,?,?,?,?)`).run(...values);
  res.status(201).json(db.prepare('SELECT * FROM nutrition_entries WHERE id = ?').get(info.lastInsertRowid));
});
app.delete('/api/nutrition/:id', (req, res) => {
  const info = db.prepare('DELETE FROM nutrition_entries WHERE id = ?').run(number(req.params.id));
  res.json({ deleted: info.changes > 0 });
});

app.get('/api/workouts', (req, res) => {
  res.json(db.prepare(`SELECT * FROM workout_entries WHERE log_date = ? ORDER BY id DESC`).all(dateFrom(req)));
});
app.post('/api/workouts', (req, res) => {
  const b = req.body || {};
  const date = validDate(b.log_date) ? b.log_date : new Date().toISOString().slice(0, 10);
  if (typeof b.exercise !== 'string' || !b.exercise.trim()) return res.status(400).json({ error: 'Exercise name is required.' });
  const info = db.prepare(`INSERT INTO workout_entries (log_date,exercise,muscle_group,sets,reps,load_kg,notes) VALUES (?,?,?,?,?,?,?)`)
    .run(date, b.exercise.trim().slice(0, 100), String(b.muscle_group || 'Other').slice(0, 40), Math.max(1, Math.min(50, Math.round(number(b.sets, 1)))), Math.max(1, Math.min(500, Math.round(number(b.reps, 1)))), Math.max(0, number(b.load_kg)), String(b.notes || '').slice(0, 300));
  res.status(201).json(db.prepare('SELECT * FROM workout_entries WHERE id = ?').get(info.lastInsertRowid));
});
app.delete('/api/workouts/:id', (req, res) => {
  const info = db.prepare('DELETE FROM workout_entries WHERE id = ?').run(number(req.params.id));
  res.json({ deleted: info.changes > 0 });
});

app.get('/api/weight', (_req, res) => {
  res.json(db.prepare(`SELECT * FROM body_metrics ORDER BY log_date DESC LIMIT 100`).all());
});
app.post('/api/weight', (req, res) => {
  const b = req.body || {};
  const date = validDate(b.log_date) ? b.log_date : new Date().toISOString().slice(0, 10);
  const weight = number(b.weight_kg, NaN);
  if (!Number.isFinite(weight) || weight < 20 || weight > 400) return res.status(400).json({ error: 'Enter a valid weight between 20 and 400 kg.' });
  const waist = b.waist_cm === '' || b.waist_cm == null ? null : number(b.waist_cm, NaN);
  db.prepare(`INSERT INTO body_metrics (log_date,weight_kg,waist_cm) VALUES (?,?,?) ON CONFLICT(log_date) DO UPDATE SET weight_kg=excluded.weight_kg, waist_cm=excluded.waist_cm`).run(date, weight, Number.isFinite(waist) ? waist : null);
  res.status(201).json(db.prepare('SELECT * FROM body_metrics WHERE log_date = ?').get(date));
});
app.delete('/api/weight/:date', (req, res) => {
  if (!validDate(req.params.date)) return res.status(400).json({ error: 'Invalid date.' });
  const info = db.prepare('DELETE FROM body_metrics WHERE log_date = ?').run(req.params.date);
  res.json({ deleted: info.changes > 0 });
});

app.put('/api/daily/:date', (req, res) => {
  const date = req.params.date;
  if (!validDate(date)) return res.status(400).json({ error: 'Invalid date.' });
  const existing = db.prepare('SELECT * FROM daily_logs WHERE log_date = ?').get(date);
  const water = Math.max(0, Math.min(15000, Math.round(number(req.body?.water_ml, existing?.water_ml || 0))));
  const sleep = Math.max(0, Math.min(24, number(req.body?.sleep_hours, existing?.sleep_hours || 0)));
  const checks = req.body?.checks && typeof req.body.checks === 'object' ? JSON.stringify(req.body.checks) : (existing?.checks_json || '{}');
  db.prepare(`INSERT INTO daily_logs (log_date,water_ml,sleep_hours,checks_json,updated_at) VALUES (?,?,?,?,datetime('now'))
    ON CONFLICT(log_date) DO UPDATE SET water_ml=excluded.water_ml,sleep_hours=excluded.sleep_hours,checks_json=excluded.checks_json,updated_at=datetime('now')`)
    .run(date, water, sleep, checks);
  const row = db.prepare('SELECT * FROM daily_logs WHERE log_date = ?').get(date);
  res.json({ ...row, checks: JSON.parse(row.checks_json || '{}') });
});

// In production, serve the built React app from the same Express server.
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));
app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html'), (err) => {
  if (err) res.status(404).send('Frontend not built. Run npm run build.');
}));

app.listen(PORT, '127.0.0.1', () => {
  console.log(`FitPro API running at http://127.0.0.1:${PORT}`);
  console.log(`SQLite database: ${path.join(__dirname, '..', 'data', 'bankai.sqlite')}`);
});
