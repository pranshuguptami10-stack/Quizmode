# Quizmode — Mock Test CBT Generator

A zero-dependency Node.js web app that turns MCQs copied or uploaded from ChatGPT into a timed Computer Based Test (CBT) Mock Test.

## Features
- **Smart ChatGPT Question Parser**: Paste text/Markdown/JSON or upload `.txt`, `.md`, `.json` files. Supports numbered questions (`1.`, `Q1.`, `Question 1:`), options (`(A)`, `A)`, `a.`), inline or trailing Answer Keys, `Explanation:` blocks, and optional subject headers (`### Physics`, `### Chemistry`, `### Mathematics`).
- **Configurable Exam Timer**: Set any duration in minutes (with quick `10m`, `30m`, `60m`, `180m` presets) and auto-submit when the countdown hits `00:00:00`.
- **Mock Test CBT Interface**: Live countdown timer, subject tabs, `Save & Next`, `Mark for Review & Next`, `Clear Response`, Question Paper view, and status palette (`Not Visited`, `Not Answered`, `Answered`, `Marked for Review`, `Answered & Marked for Review`).
- **Scorecard & Analytics**: Configurable `+4 / -1` marking scheme, accuracy percentage, subject-wise breakdown, and filterable question-by-question solution review.
- **Local Quiz Library**: Save and reload quizzes via the Node.js API (`data/quizzes.json`).

## Live Demo (GitHub Pages)
https://pranshuguptami10-stack.github.io/Quizmode/

## Run Locally
```bash
npm run dev
```
or
```bash
npm start
```
Then open http://localhost:3000 in your browser.

## Run Tests
```bash
npm test
```
