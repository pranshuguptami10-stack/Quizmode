'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server');

function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'quizmode-test-'));
  const dataFile = path.join(tmpDir, 'quizzes.json');
  const server = createServer({ dataFile });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              fs.rmSync(tmpDir, { recursive: true, force: true });
              done();
            });
          }),
      });
    });
  });
}

test('serves HTML homepage, sample questions, parse endpoint, and quiz persistence', async () => {
  const srv = await startTestServer();
  try {
    const homeRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(homeRes.status, 200);
    const html = await homeRes.text();
    assert.match(html, /Quizmode CBT/);

    const sampleRes = await fetch(`${srv.baseUrl}/api/sample`);
    assert.equal(sampleRes.status, 200);
    const sample = await sampleRes.json();
    assert.ok(sample.rawText.length > 50);

    const parseRes = await fetch(`${srv.baseUrl}/api/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawText: sample.rawText }),
    });
    assert.equal(parseRes.status, 200);
    const parsed = await parseRes.json();
    assert.equal(parsed.questions.length, 6);

    const createRes = await fetch(`${srv.baseUrl}/api/quizzes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Test JEE Mock',
        durationMinutes: 45,
        questions: parsed.questions,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.quiz.title, 'Test JEE Mock');

    const listRes = await fetch(`${srv.baseUrl}/api/quizzes`);
    const list = await listRes.json();
    assert.equal(list.quizzes.length, 1);

    const delRes = await fetch(`${srv.baseUrl}/api/quizzes/${created.quiz.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
  } finally {
    await srv.close();
  }
});
