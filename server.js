'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { parseQuestions } = require('./lib/parser');

const PUBLIC_DIR = path.join(__dirname, 'public');
const LIB_DIR = path.join(__dirname, 'lib');
const DEFAULT_DATA_FILE = path.join(__dirname, 'data', 'quizzes.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const SAMPLE_CHATGPT_TEXT = `### Physics
1. A particle moves along the x-axis such that its position is given by x = 4t² - 8t + 5 (where x is in meters and t in seconds). At what time is the velocity of the particle zero?
(A) 0.5 s
(B) 1.0 s
(C) 2.0 s
(D) 4.0 s
Answer: B
Explanation: Velocity v = dx/dt = 8t - 8. Setting v = 0 gives t = 1.0 s.

2. Two resistors of 6 Ω and 3 Ω are connected in parallel, and this combination is connected in series with a 2 Ω resistor across a 12 V ideal battery. What is the total current drawn from the battery?
(A) 2 A
(B) 3 A
(C) 4 A
(D) 6 A
Answer: B
Explanation: Parallel equivalent = (6 × 3) / (6 + 3) = 2 Ω. Total resistance = 2 + 2 = 4 Ω. Current I = 12 / 4 = 3 A.

### Chemistry
3. Which of the following molecules has a linear geometry according to VSEPR theory?
(A) H2O
(B) SO2
(C) CO2
(D) NH3
Answer: C
Explanation: CO2 has two double bonds and no lone pairs on the central carbon atom (sp hybridized), giving a linear geometry with 180° bond angle.

4. For an ideal gas undergoing an isothermal reversible expansion, which thermodynamic quantity is always zero?
(A) Work done (W)
(B) Heat absorbed (q)
(C) Change in internal energy (ΔU)
(D) Change in entropy (ΔS)
Answer: C
Explanation: For an ideal gas, internal energy U depends only on temperature. In an isothermal process, ΔT = 0, so ΔU = 0.

### Mathematics
5. If α and β are the roots of the quadratic equation x² - 5x + 6 = 0, what is the value of α² + β²?
(A) 11
(B) 13
(C) 19
(D) 25
Answer: B
Explanation: α + β = 5 and αβ = 6. Therefore α² + β² = (α + β)² - 2αβ = 25 - 12 = 13.

6. What is the value of the definite integral ∫₀^(π/2) sin(x) dx?
(A) 0
(B) 0.5
(C) 1
(D) 2
Answer: C
Explanation: Antiderivative of sin(x) is -cos(x). Evaluating from 0 to π/2 gives -cos(π/2) - (-cos(0)) = 0 + 1 = 1.`;

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Request body too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_err) {
        reject(Object.assign(new Error('Invalid JSON payload'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function ensureStore(dataFile) {
  const dir = path.dirname(dataFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify({ quizzes: [] }, null, 2), 'utf8');
  }
}

function loadQuizzes(dataFile) {
  ensureStore(dataFile);
  try {
    const raw = fs.readFileSync(dataFile, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.quizzes) ? parsed.quizzes : [];
  } catch (_err) {
    return [];
  }
}

function saveQuizzes(dataFile, quizzes) {
  ensureStore(dataFile);
  fs.writeFileSync(dataFile, JSON.stringify({ quizzes }, null, 2), 'utf8');
}

function serveStaticFile(res, baseDir, relativePath) {
  const safePath = path.normalize(relativePath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(baseDir, safePath);
  if (!fullPath.startsWith(baseDir)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        sendJson(res, 404, { error: 'Not found' });
      } else {
        sendJson(res, 500, { error: 'Failed to read file' });
      }
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Length': content.length,
    });
    res.end(content);
  });
}

function createServer(options = {}) {
  const dataFile = options.dataFile || DEFAULT_DATA_FILE;

  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;
    const method = req.method || 'GET';

    try {
      if (method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, status: 'ready' });
      }

      if (method === 'GET' && pathname === '/api/sample') {
        return sendJson(res, 200, {
          title: 'Mock Test (Sample)',
          durationMinutes: 15,
          rawText: SAMPLE_CHATGPT_TEXT,
        });
      }

      if (method === 'POST' && pathname === '/api/parse') {
        const body = await readJsonBody(req);
        const rawText = typeof body.rawText === 'string' ? body.rawText : '';
        const result = parseQuestions(rawText);
        return sendJson(res, 200, result);
      }

      if (method === 'GET' && pathname === '/api/quizzes') {
        const quizzes = loadQuizzes(dataFile);
        return sendJson(res, 200, { quizzes });
      }

      if (method === 'POST' && pathname === '/api/quizzes') {
        const body = await readJsonBody(req);
        if (!Array.isArray(body.questions) || body.questions.length === 0) {
          return sendJson(res, 400, { error: 'Quiz must include at least one question.' });
        }
        const quizzes = loadQuizzes(dataFile);
        const entry = {
          id: crypto.randomUUID(),
          title: String(body.title || 'Mock Test').trim() || 'Mock Test',
          durationMinutes: Math.max(1, Number(body.durationMinutes) || 30),
          positiveMarks: Number.isFinite(Number(body.positiveMarks)) ? Number(body.positiveMarks) : 4,
          negativeMarks: Number.isFinite(Number(body.negativeMarks)) ? Number(body.negativeMarks) : 1,
          questions: body.questions,
          lastResult: body.lastResult || null,
          createdAt: new Date().toISOString(),
        };
        quizzes.unshift(entry);
        // Keep up to 30 most recent saved quizzes
        saveQuizzes(dataFile, quizzes.slice(0, 30));
        return sendJson(res, 201, { quiz: entry });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/quizzes/')) {
        const id = pathname.slice('/api/quizzes/'.length);
        const quizzes = loadQuizzes(dataFile);
        const next = quizzes.filter((q) => q.id !== id);
        if (next.length === quizzes.length) {
          return sendJson(res, 404, { error: 'Quiz not found' });
        }
        saveQuizzes(dataFile, next);
        return sendJson(res, 200, { deleted: true });
      }

      if (method === 'GET' && pathname === '/lib/parser.js') {
        return serveStaticFile(res, LIB_DIR, 'parser.js');
      }

      if (method === 'GET') {
        const target = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        return serveStaticFile(res, PUBLIC_DIR, target);
      }

      sendJson(res, 405, { error: 'Method not allowed' });
    } catch (err) {
      const status = err.statusCode || 500;
      sendJson(res, status, { error: err.message || 'Internal server error' });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST;
  const server = createServer();

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use. Open http://localhost:${port} or run with a different PORT (e.g. PORT=${port + 1}).`);
      process.exit(1);
    }
    throw err;
  });

  const onListening = () => {
    const displayHost = host || 'localhost';
    console.log(`Quizmode Mock Test server running at http://${displayHost}:${port}`);
  };

  if (host) {
    server.listen(port, host, onListening);
  } else {
    server.listen(port, onListening);
  }
}

module.exports = { createServer, SAMPLE_CHATGPT_TEXT };
