// server/index.js
// Minimal Express server writing JSON files to /server/data
const express = require('express');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');
const cors = require('cors');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

const FILES = {
  cattle: path.join(DATA_DIR, 'cattle.json'),
  sales: path.join(DATA_DIR, 'sales.json'),
  deleted: path.join(DATA_DIR, 'deleted.json'),
};

for (const k of Object.keys(FILES)) {
  if (!fs.existsSync(FILES[k])) fs.writeFileSync(FILES[k], '[]', 'utf8');
}

const PIN = '968100'; // server PIN

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' })); // allow base64 images
app.use(express.static(path.join(__dirname, '..', 'public')));

// Helper to read/write JSON files
function readJSON(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8') || '[]');
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

// Middleware to check PIN header on modifying endpoints
function requirePin(req, res, next) {
  const header = req.get('x-pin') || req.body.pin || req.query.pin;
  if (header === PIN) return next();
  return res.status(401).json({ error: 'Invalid PIN' });
}

/* ---------- API Endpoints ---------- */

/* CATTLE */
app.get('/api/cattle', (req, res) => {
  res.json(readJSON(FILES.cattle));
});
app.post('/api/cattle', requirePin, (req, res) => {
  const list = readJSON(FILES.cattle);
  list.push(req.body);
  writeJSON(FILES.cattle, list);
  res.json(list);
});
app.put('/api/cattle/:idx', requirePin, (req, res) => {
  const idx = Number(req.params.idx);
  const list = readJSON(FILES.cattle);
  if (idx < 0 || idx >= list.length) return res.status(404).json({ error: 'Not found' });
  list[idx] = req.body;
  writeJSON(FILES.cattle, list);
  res.json(list);
});
app.delete('/api/cattle/:idx', requirePin, (req, res) => {
  const idx = Number(req.params.idx);
  const list = readJSON(FILES.cattle);
  if (idx < 0 || idx >= list.length) return res.status(404).json({ error: 'Not found' });
  const removed = list.splice(idx, 1)[0];
  writeJSON(FILES.cattle, list);
  // also append to deleted log (with reason from body)
  const deleted = readJSON(FILES.deleted);
  deleted.push({
    name: removed.name || '',
    earTag: removed.earTag || '',
    deletedOn: new Date().toLocaleString(),
    reason: req.body.reason || 'No reason provided',
  });
  writeJSON(FILES.deleted, deleted);
  res.json({ cattle: list, deleted });
});

/* SALES */
app.get('/api/sales', (req, res) => {
  res.json(readJSON(FILES.sales));
});
app.post('/api/sales', requirePin, (req, res) => {
  const list = readJSON(FILES.sales);
  list.push(req.body);
  writeJSON(FILES.sales, list);
  res.json(list);
});
app.delete('/api/sales/:idx', requirePin, (req, res) => {
  const idx = Number(req.params.idx);
  const list = readJSON(FILES.sales);
  if (idx < 0 || idx >= list.length) return res.status(404).json({ error: 'Not found' });
  list.splice(idx, 1);
  writeJSON(FILES.sales, list);
  res.json(list);
});

/* DELETED LOGS (audit) */
app.get('/api/deleted', (req, res) => {
  res.json(readJSON(FILES.deleted));
});
app.delete('/api/deleted/:idx', requirePin, (req, res) => {
  const idx = Number(req.params.idx);
  const list = readJSON(FILES.deleted);
  if (idx < 0 || idx >= list.length) return res.status(404).json({ error: 'Not found' });
  list.splice(idx, 1);
  writeJSON(FILES.deleted, list);
  res.json(list);
});

/* Provide a quick server status */
app.get('/api/status', (req, res) => {
  res.json({ status: 'ok', files: FILES });
});

/* Start */
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Farm management server running on http://localhost:${PORT}`);
});
