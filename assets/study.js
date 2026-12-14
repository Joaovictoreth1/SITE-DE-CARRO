import { advance, createRound, currentQuestion, results, retryMisses, submitAnswer } from './study-model.js';

const setup = document.querySelector('[data-study-setup]');
const exercise = document.querySelector('[data-study-exercise]');
const form = exercise.querySelector('form');
const options = form.querySelector('[data-study-options]');
const title = exercise.querySelector('[data-question-title]');
const position = exercise.querySelector('[data-study-position]');
const check = form.querySelector('[type="submit"]');
const status = form.querySelector('[role="status"]');
const feedback = exercise.querySelector('[data-study-feedback]');
const explanation = feedback.querySelector('p');
const source = feedback.querySelector('a');
const next = feedback.querySelector('button');
const review = document.querySelector('[data-study-review]');
const score = review.querySelector('[data-score]');
const errors = review.querySelector('[data-misses]');
const retry = review.querySelector('[data-retry]');
let round;

function renderQuestion() {
  const question = currentQuestion(round);
  if (!question) return;
  setup.hidden = true;
  review.hidden = true;
  exercise.hidden = false;
  feedback.hidden = true;
  check.disabled = false;
  check.hidden = false;
  status.textContent = '';
  title.textContent = question.prompt;
  position.textContent = 'Questão ' + (round.cursor + 1) + ' de ' + round.questionIds.length + ' / ' + question.group;
  options.replaceChildren(...question.options.map((text, index) => {
    const label = document.createElement('label');
    label.className = 'choice study-choice';
    const control = document.createElement('input');
    control.type = 'radio';
    control.name = 'answer';
    control.value = index;
    control.required = true;
    const copy = document.createElement('span');
    copy.textContent = text;
    label.append(control, copy);
    return label;
  }));
  title.focus();
}

function showReview() {
  const graded = results(round);
  const missed = graded.filter(result => !result.correct);
  exercise.hidden = true;
  review.hidden = false;
  score.textContent = 'Acertos: ' + (graded.length - missed.length) + ' de ' + graded.length + '.';
  errors.replaceChildren(...missed.map(({ question, choice }) => {
    const row = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = question.prompt;
    const summary = document.createElement('p');
    summary.textContent = 'Sua resposta: ' + question.options[choice] + '. Resposta do arquivo: ' + question.options[question.answer] + '.';
    const link = document.createElement('a');
    link.href = question.source;
    link.textContent = 'Revisar: ' + question.group;
    row.append(label, summary, link);
    return row;
  }));
  retry.hidden = !missed.length;
  score.focus();
}

function backToTopics() {
  setup.hidden = false;
  exercise.hidden = true;
  review.hidden = true;
  setup.querySelector('select').focus();
}

setup.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  round = createRound(new FormData(event.currentTarget).get('group'));
  renderQuestion();
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const question = currentQuestion(round);
  const choice = Number(new FormData(form).get('answer'));
  const submitted = submitAnswer(round, choice);
  if (submitted === round) return;
  round = submitted;
  options.querySelectorAll('input').forEach(control => { control.disabled = true; });
  check.disabled = true;
  check.hidden = true;
  status.textContent = choice === question.answer ? 'Resposta correta.' : 'Resposta diferente da registrada.';
  explanation.textContent = question.explanation;
  source.href = question.source;
  next.textContent = round.cursor === round.questionIds.length - 1 ? 'Ver revisão' : 'Próxima questão';
  feedback.hidden = false;
  next.focus();
});

next.addEventListener('click', () => {
  round = advance(round);
  if (round.finished) showReview();
  else renderQuestion();
});
retry.addEventListener('click', () => {
  round = retryMisses(round);
  renderQuestion();
});
document.querySelectorAll('[data-change-topic]').forEach(button => button.addEventListener('click', backToTopics));
setup.hidden = false;
