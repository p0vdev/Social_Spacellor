// Theory quiz mode: 10-question rounds, categories, streaks, explanations and ziki rewards.

import { sfx } from './audio.js';
import { esc } from './art.js';
import { runBorzoi } from './borzoi.js';
import { toast } from './ui.js';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const LETTERS = ['A', 'B', 'C', 'D'];

export function renderQuizApp(container, ctx, { guest = false, onChange = null } = {}) {
  const quiz = ctx.data.quiz;
  const categories = quiz.categories || [];
  const questions = quiz.questions || [];
  let round = null;

  function persist() {
    if (!guest) {
      ctx.save();
      if (onChange) onChange();
    }
  }

  function stats() {
    const qz = ctx.state.quiz;
    const mastered = Object.values(qz.answered || {}).filter((a) => a && a.correct).length;
    return {
      answered: Object.keys(qz.answered || {}).length,
      mastered,
      total: questions.length,
      streak: qz.streak || 0,
      bestStreak: qz.bestStreak || 0,
      totalCorrect: qz.totalCorrect || 0,
      totalAnswered: qz.totalAnswered || 0,
      zikiEarned: qz.zikiEarned || 0
    };
  }

  function renderHome() {
    round = null;
    const s = stats();
    const countByCat = {};
    categories.forEach((c) => { countByCat[c] = questions.filter((q) => q.category === c).length; });
    container.innerHTML = `
      <div class="quiz-app">
        <header class="quiz-hero">
          <div>
            <span class="eyebrow">Concord of Care · Academy</span>
            <h2>Social work theory, one good question at a time</h2>
            <p>Review the ideas behind your casework: the biopsychosocial model, prevention, client-centred work, empowerment, ethics, crisis support, methods, service systems, recording and key vocabulary. Every answer comes with an explanation.</p>
          </div>
          <div class="quiz-trophy">
            <span class="eyebrow">Best streak</span>
            <strong>${s.bestStreak}</strong>
            <span>${s.mastered} / ${s.total} questions mastered</span>
          </div>
        </header>
        ${guest ? `<div class="notice notice-soft">Practice mode: ziki earned here is just for fun and is not saved to a commission. Continue a save or open the Academy on your smart device to keep rewards.</div>` : ''}
        <div class="quiz-stat-row">
          <div class="stat-card"><span>Ziki earned in quiz</span><strong>${s.zikiEarned}</strong></div>
          <div class="stat-card"><span>Current streak</span><strong>${s.streak} 🔥</strong></div>
          <div class="stat-card"><span>Correct answers</span><strong>${s.totalCorrect} / ${s.totalAnswered}</strong></div>
        </div>
        <div class="quiz-setup card">
          <div class="quiz-setup-row">
            <label class="field">
              <span>Choose a topic</span>
              <select id="quiz-category">
                <option value="all">Mixed — all topics (${questions.length} questions)</option>
                ${categories.map((c) => `<option value="${esc(c)}">${esc(c)} (${countByCat[c] || 0})</option>`).join('')}
              </select>
            </label>
            <div class="quiz-start-buttons">
              <button class="btn btn-primary btn-big" id="quiz-start-10">Start 10-question round</button>
              <button class="btn btn-ghost" id="quiz-start-5">Quick 5</button>
            </div>
          </div>
          <p class="quiz-reward-note"><strong>Rewards:</strong> +5 ziki for the first correct answer to a question, +1 when you repeat a question you have already mastered; every 3 correct answers in a row adds a +1–5 streak bonus. Wrong answers and the borzoi give 0 ziki and reset your streak.</p>
        </div>
        <div class="quiz-topics">
          ${categories.map((c) => `<button class="topic-chip" data-topic="${esc(c)}"><strong>${esc(c)}</strong><span>${countByCat[c] || 0} questions</span></button>`).join('')}
        </div>
      </div>`;

    container.querySelector('#quiz-start-10').addEventListener('click', () => {
      sfx('click');
      startRound(10, container.querySelector('#quiz-category').value);
    });
    container.querySelector('#quiz-start-5').addEventListener('click', () => {
      sfx('click');
      startRound(5, container.querySelector('#quiz-category').value);
    });
    container.querySelectorAll('.topic-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        sfx('click');
        startRound(10, chip.dataset.topic);
      });
    });
  }

  function startRound(count, category) {
    const pool = questions.filter((q) => category === 'all' || q.category === category);
    if (!pool.length) {
      toast('No questions found in that topic yet.', { type: 'warn' });
      renderHome();
      return;
    }
    // Prefer questions not yet mastered, then shuffle for variety.
    const mastered = ctx.state.quiz.answered || {};
    const unseen = pool.filter((q) => !mastered[q.id] || !mastered[q.id].correct);
    const rest = pool.filter((q) => mastered[q.id] && mastered[q.id].correct);
    const ordered = [...shuffle(unseen), ...shuffle(rest)].slice(0, count);
    round = {
      category,
      categoryLabel: category === 'all' ? 'Mixed topics' : category,
      count: ordered.length,
      ids: ordered.map((q) => q.id),
      index: 0,
      answers: [],
      current: null,
      zikiEarned: 0,
      correctCount: 0,
      autoCount: 0,
      finished: false
    };
    renderQuestion();
  }

  function roundQuestion() {
    return questions.find((q) => q.id === round.ids[round.index]);
  }

  function streakFlames(n) {
    return '🔥'.repeat(Math.min(5, Math.max(0, n)));
  }

  function renderQuestion() {
    const q = roundQuestion();
    const ans = round.current;
    const s = ctx.state.quiz;
    const entry = (s.answered || {})[q.id];
    const progress = Math.round(((round.index + (ans ? 1 : 0)) / round.count) * 100);
    container.innerHTML = `
      <div class="quiz-app quiz-playing">
        <div class="quiz-topbar">
          <button class="btn btn-ghost btn-small" id="quiz-quit">← Leave round</button>
          <div class="quiz-progress-wrap"><div class="quiz-progress"><span style="width:${progress}%"></span></div><small>Question ${round.index + 1} of ${round.count} · ${esc(round.categoryLabel)}</small></div>
          <div class="quiz-streak" title="Current streak"><span class="streak-flames">${streakFlames(s.streak || 0)}</span><strong>${s.streak || 0}</strong><small>streak</small></div>
        </div>
        <article class="quiz-card card">
          <div class="quiz-meta">
            <span class="pill">${esc(q.category)}</span>
            <span class="pill pill-soft">${esc(q.difficulty || 'core')}</span>
            ${entry && entry.correct ? '<span class="pill pill-ok">Previously mastered</span>' : ''}
          </div>
          <h3 class="quiz-question">${esc(q.question)}</h3>
          <div class="quiz-options" role="group" aria-label="Answer options">
            ${q.options.map((opt, i) => {
              let cls = '';
              if (ans) {
                if (i === q.answer) cls = 'is-correct';
                else if (i === ans.selected) cls = 'is-wrong';
              }
              return `<button class="quiz-option ${cls}" data-option="${i}" ${ans ? 'disabled' : ''}><span class="quiz-letter">${LETTERS[i]}</span><span>${esc(opt)}</span></button>`;
            }).join('')}
          </div>
          ${!ans ? `<div class="quiz-help-row"><button class="btn btn-borzoi btn-small" id="quiz-borzoi"><span class="borzoi-mini">🐕</span> Let me do this for you</button><span class="quiz-help-note">The borzoi picks the right answer, gives 0 ziki and resets your streak.</span></div>` : ''}
          ${ans ? `
            <div class="quiz-result ${ans.correct ? 'result-correct' : 'result-wrong'}" role="status" aria-live="polite">
              <div class="quiz-result-head">
                <strong>${ans.auto ? 'The borzoi answered for you.' : ans.correct ? 'Correct!' : 'Not quite.'}</strong>
                <span class="ziki-pill">+${ans.ziki} ziki</span>
              </div>
              ${ans.auto ? `<p class="quiz-auto-note">Correct answer: <strong>${LETTERS[q.answer]}. ${esc(q.options[q.answer])}</strong> No ziki and the streak resets — that is the borzoi deal.</p>` : ''}
              <p class="quiz-explanation"><strong>Why:</strong> ${esc(q.explanation)}</p>
              <div class="quiz-next-row">
                <button class="btn btn-primary" id="quiz-next">${round.index + 1 < round.count ? 'Next question →' : 'See round results →'}</button>
              </div>
            </div>` : ''}
        </article>
      </div>`;

    container.querySelector('#quiz-quit').addEventListener('click', () => { sfx('back'); renderHome(); });
    if (!ans) {
      container.querySelectorAll('.quiz-option').forEach((btn) => {
        btn.addEventListener('click', () => handleAnswer(Number(btn.dataset.option), { auto: false }));
      });
      const b = container.querySelector('#quiz-borzoi');
      if (b) b.addEventListener('click', () => { sfx('click'); runBorzoi(() => handleAnswer(q.answer, { auto: true })); });
    } else {
      const next = container.querySelector('#quiz-next');
      if (next) next.addEventListener('click', () => {
        sfx('click');
        if (round.index + 1 < round.count) {
          round.index += 1;
          round.current = null;
          renderQuestion();
        } else {
          round.finished = true;
          renderSummary();
        }
      });
    }
  }

  function handleAnswer(selected, { auto = false } = {}) {
    if (!round || round.current) return;
    const q = roundQuestion();
    const s = ctx.state.quiz;
    const correct = selected === q.answer;
    const entry = (s.answered || {})[q.id];
    let ziki = 0;
    if (auto) {
      s.streak = 0;
      s.totalAnswered = (s.totalAnswered || 0) + 1;
      s.totalCorrect = (s.totalCorrect || 0) + 1;
      s.answered = s.answered || {};
      if (!entry) s.answered[q.id] = { correct: true, aided: true };
      else if (!entry.correct) s.answered[q.id] = { ...entry, correct: true, aided: true };
    } else if (correct) {
      s.streak = (s.streak || 0) + 1;
      s.bestStreak = Math.max(s.bestStreak || 0, s.streak);
      s.totalAnswered = (s.totalAnswered || 0) + 1;
      s.totalCorrect = (s.totalCorrect || 0) + 1;
      const base = entry && entry.correct ? 1 : 5;
      const bonus = Math.min(5, Math.floor(s.streak / 3));
      ziki = base + bonus;
      ctx.state.ziki = Math.max(0, (ctx.state.ziki || 0) + ziki);
      s.zikiEarned = (s.zikiEarned || 0) + ziki;
      s.answered = s.answered || {};
      s.answered[q.id] = { ...(entry || {}), correct: true };
    } else {
      s.streak = 0;
      s.totalAnswered = (s.totalAnswered || 0) + 1;
      s.answered = s.answered || {};
      if (!entry) s.answered[q.id] = { correct: false };
    }
    round.current = { selected, correct, auto, ziki };
    round.answers.push({ qid: q.id, selected, correct, auto, ziki });
    round.zikiEarned += ziki;
    if (correct) round.correctCount += 1;
    if (auto) round.autoCount += 1;
    persist();
    if (correct && !auto) sfx('quizCorrect');
    else if (auto) sfx('click');
    else sfx('quizWrong');
    renderQuestion();
  }

  function renderSummary() {
    const total = round.count;
    const s = stats();
    const pct = Math.round((round.correctCount / total) * 100);
    const allCorrect = round.correctCount === total;
    container.innerHTML = `
      <div class="quiz-app quiz-summary">
        <div class="quiz-summary-card card">
          <span class="eyebrow">Round complete · ${esc(round.categoryLabel)}</span>
          <h2>${allCorrect ? 'A perfect round!' : pct >= 70 ? 'Strong work, spacellor.' : pct >= 40 ? 'Good practice — keep going.' : 'Every explanation is a step forward.'}</h2>
          <div class="summary-rings">
            <div class="summary-ring"><strong>${round.correctCount}/${total}</strong><span>correct</span></div>
            <div class="summary-ring"><strong>+${round.zikiEarned}</strong><span>ziki earned</span></div>
            <div class="summary-ring"><strong>${s.bestStreak}</strong><span>best streak</span></div>
          </div>
          ${round.autoCount ? `<p class="quiz-auto-note">The borzoi stepped in ${round.autoCount} time${round.autoCount === 1 ? '' : 's'} — no ziki or streak for those, but he means well.</p>` : ''}
          <div class="quiz-summary-actions">
            <button class="btn btn-primary" id="quiz-again">Play another round</button>
            <button class="btn btn-ghost" id="quiz-home">Choose another topic</button>
          </div>
        </div>
      </div>`;
    container.querySelector('#quiz-again').addEventListener('click', () => { sfx('click'); startRound(round.count, round.category); });
    container.querySelector('#quiz-home').addEventListener('click', () => { sfx('back'); renderHome(); });
  }

  renderHome();
}
