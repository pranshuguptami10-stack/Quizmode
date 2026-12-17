'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseQuestions } = require('../lib/parser');

test('parses standard ChatGPT numbered MCQs with subjects and explanations', () => {
  const input = `### Physics
1. A ball is thrown vertically upwards with speed 20 m/s. Maximum height reached (g = 10 m/s²)?
(A) 10 m
(B) 20 m
(C) 30 m
(D) 40 m
Answer: B
Explanation: H = u² / (2g) = 400 / 20 = 20 m.

### Chemistry
2. Which orbital has spherical symmetry?
A) p-orbital
B) d-orbital
C) s-orbital
D) f-orbital
**Correct Answer:** C`;

  const { questions, warnings } = parseQuestions(input);
  assert.equal(questions.length, 2);
  assert.equal(warnings.length, 0);
  assert.equal(questions[0].subject, 'Physics');
  assert.equal(questions[0].correctOption, 'B');
  assert.match(questions[0].explanation, /400 \/ 20/);
  assert.equal(questions[1].subject, 'Chemistry');
  assert.equal(questions[1].correctOption, 'C');
  assert.equal(questions[1].options.length, 4);
});

test('parses trailing Answer Key block and inline options', () => {
  const input = `1. Capital of India?
(A) Mumbai  (B) New Delhi  (C) Kolkata  (D) Chennai

2. Value of 2 + 2?
- a. 3
- b. 4
- c. 5
- d. 6

Answer Key:
1. B
2. B`;

  const { questions, warnings } = parseQuestions(input);
  assert.equal(questions.length, 2);
  assert.equal(warnings.length, 0);
  assert.equal(questions[0].options.length, 4);
  assert.equal(questions[0].correctOption, 'B');
  assert.equal(questions[1].correctOption, 'B');
});

test('parses JSON array pasted from ChatGPT', () => {
  const input = `\`\`\`json
[
  {
    "subject": "Mathematics",
    "question": "Derivative of sin(x) is:",
    "options": ["cos(x)", "-cos(x)", "tan(x)", "sec(x)"],
    "answer": "A",
    "explanation": "Standard derivative."
  }
]
\`\`\``;

  const { questions, warnings } = parseQuestions(input);
  assert.equal(questions.length, 1);
  assert.equal(warnings.length, 0);
  assert.equal(questions[0].subject, 'Mathematics');
  assert.equal(questions[0].correctOption, 'A');
  assert.equal(questions[0].options[0].text, 'cos(x)');
});
