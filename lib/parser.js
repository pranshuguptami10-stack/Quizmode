(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.QuizParser = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

  function cleanMarkdown(text) {
    return String(text || '')
      .replace(/\r\n/g, '\n')
      .replace(/\u00a0/g, ' ')
      .trim();
  }

  function stripWrappingMarkdown(text) {
    return String(text || '')
      .replace(/^\*{1,2}(.+?)\*{1,2}$/, '$1')
      .replace(/^`(.+?)`$/, '$1')
      .trim();
  }

  function normalizeOptionLetter(raw) {
    if (!raw) return null;
    const ch = String(raw).trim().toUpperCase();
    if (/^[A-F]$/.test(ch)) return ch;
    const num = Number(ch);
    if (num >= 1 && num <= 6) return OPTION_LETTERS[num - 1];
    return null;
  }

  /**
   * Attempt to parse JSON input (array of questions or { questions: [...] }).
   */
  function tryParseJson(rawText) {
    const trimmed = cleanMarkdown(rawText);
    const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
    if (!candidate.startsWith('[') && !candidate.startsWith('{')) {
      return null;
    }

    try {
      const parsed = JSON.parse(candidate);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed && parsed.questions)
          ? parsed.questions
          : null;
      if (!list) return null;

      const questions = [];
      const warnings = [];

      list.forEach((item, idx) => {
        if (!item || typeof item !== 'object') return;
        const prompt = String(item.question || item.prompt || item.text || '').trim();
        if (!prompt) {
          warnings.push(`JSON item #${idx + 1} skipped: missing question text.`);
          return;
        }

        let options = [];
        if (Array.isArray(item.options)) {
          options = item.options.map((opt, optIdx) => ({
            label: OPTION_LETTERS[optIdx] || String(optIdx + 1),
            text: String(opt && typeof opt === 'object' ? opt.text || opt.label || '' : opt).trim(),
          }));
        } else if (item.options && typeof item.options === 'object') {
          options = Object.entries(item.options).map(([k, v], optIdx) => ({
            label: normalizeOptionLetter(k) || OPTION_LETTERS[optIdx] || String(optIdx + 1),
            text: String(v).trim(),
          }));
        }

        if (options.length < 2) {
          warnings.push(`Question ${idx + 1} has fewer than 2 options.`);
        }

        let correctOption = null;
        const rawAns = item.answer ?? item.correct ?? item.correctAnswer ?? item.correct_option;
        if (rawAns !== undefined && rawAns !== null && rawAns !== '') {
          const asStr = String(rawAns).trim();
          const letterMatch = asStr.match(/^\(?([A-Fa-f1-6])\)?(?:[).:\s]|$)/);
          if (letterMatch) {
            correctOption = normalizeOptionLetter(letterMatch[1]);
          } else {
            const matchedOpt = options.find(
              (o) => o.text.toLowerCase() === asStr.toLowerCase()
            );
            if (matchedOpt) correctOption = matchedOpt.label;
          }
        }

        questions.push({
          id: idx + 1,
          subject: String(item.subject || item.section || 'General').trim() || 'General',
          question: prompt,
          options,
          correctOption,
          explanation: String(item.explanation || item.solution || '').trim(),
        });
      });

      return { questions, warnings };
    } catch (_err) {
      return null;
    }
  }

  /**
   * Extract a trailing "Answer Key" block if present, returning cleaned body + map of qNum -> letter.
   */
  function extractAnswerKeyBlock(text) {
    const answerMap = new Map();
    const explanationMap = new Map();

    const keyHeaderRegex = /(?:^|\n)\s*(?:#{1,4}\s*)?(?:\*{0,2})(?:answer\s*key|answers|correct\s*answers|solutions?)(?:\*{0,2})\s*:?\s*\n([\s\S]+)$/i;
    const match = text.match(keyHeaderRegex);
    if (!match) {
      return { body: text, answerMap, explanationMap };
    }

    const block = match[1];
    // Verify the trailing block actually looks like an answer key (multiple numbered entries or compact pairs)
    const entryRegex = /(?:^|[\s,;])(?:Q\.?\s*)?(\d{1,3})\s*[.):\-–]\s*\(?([A-Fa-f])\)?(?:\s*[-–:]\s*([^\n]+))?/gm;
    const entries = [...block.matchAll(entryRegex)];

    if (entries.length === 0) {
      return { body: text, answerMap, explanationMap };
    }

    for (const m of entries) {
      const qNum = Number(m[1]);
      const letter = normalizeOptionLetter(m[2]);
      if (qNum && letter) {
        answerMap.set(qNum, letter);
        if (m[3] && m[3].trim()) {
          explanationMap.set(qNum, m[3].trim());
        }
      }
    }

    const body = text.slice(0, match.index).trim();
    return { body, answerMap, explanationMap };
  }

  /**
   * Split lines that put multiple options on the same line, e.g.:
   * "(A) 10 m   (B) 20 m   (C) 30 m   (D) 40 m"
   */
  function expandInlineOptions(line) {
    const inlineParen = line.match(/\([A-Da-d]\)\s+[\s\S]*\([B-Db-d]\)\s+/);
    if (inlineParen) {
      return line
        .split(/(?=\([A-Fa-f]\)\s+)/)
        .map((part) => part.trim())
        .filter(Boolean);
    }
    const inlineDot = line.match(/(?:^|\s)[A-Da-d][).]\s+\S[\s\S]*\s[B-Db-d][).]\s+/);
    if (inlineDot) {
      return line
        .split(/(?=(?:^|\s)[A-Fa-f][).]\s+)/)
        .map((part) => part.trim())
        .filter(Boolean);
    }
    return [line];
  }

  function matchQuestionStart(line) {
    const cleaned = line.replace(/^\*{1,2}/, '').replace(/^#{1,4}\s*/, '').trim();
    // Matches: "1. Text", "1) Text", "Q1. Text", "Q.1: Text", "Question 1: Text", "Question 1. Text"
    const m = cleaned.match(/^(?:Question\s+|Q\.?\s*)?(\d{1,3})\s*[.):\-]\s*\*{0,2}\s*(.+)$/i);
    if (m) {
      return { number: Number(m[1]), text: m[2].replace(/\*{1,2}$/, '').trim() };
    }
    // Matches standalone header line: "Question 1" or "**Question 1**"
    const headerOnly = cleaned.match(/^(?:Question\s+|Q\.?\s*)(\d{1,3})\s*:?\s*\*{0,2}$/i);
    if (headerOnly) {
      return { number: Number(headerOnly[1]), text: '' };
    }
    return null;
  }

  function matchOptionLine(line) {
    const trimmed = line.replace(/^[-*•]\s+/, '').trim();
    // Matches "(A) text", "(a) text", "A) text", "A. text", "**A)** text", "**(A)** text"
    const m = trimmed.match(/^(?:\*{0,2})\(?([A-Fa-f])\)?(?:\*{0,2})[.):]?\s*(?:\*{0,2})\s+(.+)$/);
    if (m) {
      // Ensure single letter followed by ) or . or enclosed in () so normal words like "A ball" don't falsely match!
      const rawPrefix = trimmed.match(/^(?:\*{0,2})(\([A-Fa-f]\)|[A-Fa-f][).:])\s*(?:\*{0,2})\s*(.+)$/);
      if (rawPrefix) {
        let optText = rawPrefix[2].trim();
        let isCorrectInline = false;
        if (/(?:✅|✔|\(correct\)|\[correct\])/i.test(optText)) {
          isCorrectInline = true;
          optText = optText.replace(/(?:✅|✔|\(correct\)|\[correct\])/gi, '').trim();
        }
        return {
          label: normalizeOptionLetter(m[1]),
          text: stripWrappingMarkdown(optText),
          isCorrectInline,
        };
      }
    }
    return null;
  }

  function matchAnswerLine(line) {
    const trimmed = line.replace(/^[-*•>]\s*/, '').trim();
    const m = trimmed.match(
      /^(?:\*{0,2})(?:correct\s+answer|correct\s+option|answer|ans)(?:\*{0,2})\s*[:\-–]?\s*(?:\*{0,2})\s*(.+)$/i
    );
    if (!m) return null;

    const rest = m[1].replace(/\*{1,2}/g, '').trim();
    const letterMatch = rest.match(/^\(?([A-Fa-f1-6])\)?(?:[).:\s]|$)/);
    if (letterMatch) {
      return {
        letter: normalizeOptionLetter(letterMatch[1]),
        rawText: rest,
      };
    }
    return { letter: null, rawText: rest };
  }

  function matchExplanationLine(line) {
    const trimmed = line.replace(/^[-*•>]\s*/, '').trim();
    const m = trimmed.match(
      /^(?:\*{0,2})(?:explanation|solution|hint|reason)(?:\*{0,2})\s*[:\-–]\s*(?:\*{0,2})\s*(.*)$/i
    );
    if (!m) return null;
    return m[1].trim();
  }

  function matchSectionHeader(line) {
    const trimmed = line.trim();
    const m = trimmed.match(/^(?:#{1,4}\s*|\[|\*{2})(Physics|Chemistry|Mathematics|Maths|Biology|Section\s+[A-Z0-9]+(?:\s*[:\-]\s*[^\]*]+)?)(?:\]|\*{2})?\s*:?\s*$/i);
    if (m) {
      return m[1].trim();
    }
    return null;
  }

  /**
   * Parse raw text or JSON pasted/uploaded from ChatGPT into structured JEE-ready MCQs.
   * @param {string} rawInput
   * @returns {{ questions: Array, warnings: Array<string> }}
   */
  function parseQuestions(rawInput) {
    const normalized = cleanMarkdown(rawInput);
    if (!normalized) {
      return { questions: [], warnings: ['No input provided.'] };
    }

    const jsonResult = tryParseJson(normalized);
    if (jsonResult) {
      return jsonResult;
    }

    const { body, answerMap, explanationMap } = extractAnswerKeyBlock(normalized);
    const rawLines = body.split('\n');
    const lines = [];
    for (const rawLine of rawLines) {
      for (const expanded of expandInlineOptions(rawLine)) {
        lines.push(expanded);
      }
    }

    const questions = [];
    const warnings = [];
    let currentSubject = 'General';
    let current = null;
    let mode = 'idle'; // 'question' | 'option' | 'explanation'

    function finalizeCurrent() {
      if (!current) return;
      current.question = current.questionLines.join('\n').trim();
      current.explanation = current.explanationLines.join('\n').trim();

      // Match text-based answer if letter wasn't directly parsed
      if (!current.correctOption && current.rawAnswerText) {
        const target = current.rawAnswerText.toLowerCase();
        const found = current.options.find((o) => o.text.toLowerCase() === target);
        if (found) current.correctOption = found.label;
      }

      // Apply trailing answer key if available
      if (!current.correctOption && current.sourceNumber && answerMap.has(current.sourceNumber)) {
        current.correctOption = answerMap.get(current.sourceNumber);
      }
      if (!current.explanation && current.sourceNumber && explanationMap.has(current.sourceNumber)) {
        current.explanation = explanationMap.get(current.sourceNumber);
      }

      if (current.question && current.options.length >= 2) {
        questions.push({
          id: questions.length + 1,
          sourceNumber: current.sourceNumber,
          subject: current.subject,
          question: current.question,
          options: current.options,
          correctOption: current.correctOption,
          explanation: current.explanation,
        });
      } else if (current.question) {
        warnings.push(
          `Skipped item ${current.sourceNumber || questions.length + 1}: found question text without at least 2 options.`
        );
      }

      current = null;
      mode = 'idle';
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed || /^---+$/.test(trimmed) || /^```/.test(trimmed)) {
        continue;
      }

      const section = matchSectionHeader(trimmed);
      if (section) {
        finalizeCurrent();
        currentSubject = section;
        continue;
      }

      const ansMatch = matchAnswerLine(trimmed);
      if (ansMatch && current) {
        if (ansMatch.letter) {
          current.correctOption = ansMatch.letter;
        } else {
          current.rawAnswerText = ansMatch.rawText;
        }
        mode = 'idle';
        continue;
      }

      const expMatch = matchExplanationLine(trimmed);
      if (expMatch !== null && current) {
        if (expMatch) current.explanationLines.push(expMatch);
        mode = 'explanation';
        continue;
      }

      const optMatch = matchOptionLine(trimmed);
      if (optMatch && current) {
        current.options.push({
          label: optMatch.label,
          text: optMatch.text,
        });
        if (optMatch.isCorrectInline) {
          current.correctOption = optMatch.label;
        }
        mode = 'option';
        continue;
      }

      const qStart = matchQuestionStart(trimmed);
      if (qStart && (!current || current.options.length > 0 || mode === 'idle')) {
        finalizeCurrent();
        current = {
          sourceNumber: qStart.number,
          subject: currentSubject,
          questionLines: qStart.text ? [qStart.text] : [],
          options: [],
          correctOption: null,
          rawAnswerText: '',
          explanationLines: [],
        };
        mode = 'question';
        continue;
      }

      // Continuation lines
      if (current) {
        if (mode === 'question') {
          current.questionLines.push(trimmed);
        } else if (mode === 'option' && current.options.length > 0) {
          const lastOpt = current.options[current.options.length - 1];
          lastOpt.text = `${lastOpt.text} ${trimmed}`.trim();
        } else if (mode === 'explanation') {
          current.explanationLines.push(trimmed);
        }
      }
    }

    finalizeCurrent();

    // Fallback: if Answer Key used sequential 1..N while source numbers differed or missed
    questions.forEach((q, idx) => {
      if (!q.correctOption && answerMap.has(idx + 1)) {
        q.correctOption = answerMap.get(idx + 1);
      }
      if (!q.correctOption) {
        warnings.push(`Question ${q.id} does not have a detected correct answer yet.`);
      }
      delete q.sourceNumber;
    });

    if (questions.length === 0) {
      warnings.push(
        'Could not detect MCQ questions. Ensure questions are numbered (e.g., 1. ...) and options use A), B), C), D).'
      );
    }

    return { questions, warnings };
  }

  return {
    parseQuestions,
    normalizeOptionLetter,
  };
});
