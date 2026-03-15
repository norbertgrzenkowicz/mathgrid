/**
 * MathGrid Game Logic & UI Controller
 *
 * Handles:
 * - Rendering the puzzle grid
 * - User input (click cell → type answer → submit)
 * - Correct/wrong feedback with animations
 * - Timer
 * - Score calculation
 * - Completion screen
 * - Local storage persistence
 */

// ─── State ─────────────────────────────────────────────────────────────────

const GameState = {
    puzzle: null,
    guesses: [],        // 3×3 array of null | number (correct answers)
    wrongCounts: [],    // 3×3 array of wrong attempt counts
    totalWrong: 0,
    startTime: null,
    endTime: null,
    timerInterval: null,
    selectedCell: null, // { row, col }
    completed: false,
    difficulty: 'medium',
};

// ─── DOM References ─────────────────────────────────────────────────────────

let DOM = {};

// ─── Initialization ──────────────────────────────────────────────────────────

async function init() {
    DOM = {
        loading: document.getElementById('loading'),
        game: document.getElementById('game'),
        grid: document.getElementById('puzzle-grid'),
        timer: document.getElementById('timer'),
        score: document.getElementById('score'),
        wrongCount: document.getElementById('wrong-count'),
        progressText: document.getElementById('progress-text'),
        progressBar: document.getElementById('progress-bar'),
        dateDisplay: document.getElementById('date-display'),
        difficultyBtns: document.querySelectorAll('.difficulty-btn'),
        modal: document.getElementById('modal'),
        modalTitle: document.getElementById('modal-title'),
        modalBody: document.getElementById('modal-body'),
        modalClose: document.getElementById('modal-close'),
        inputArea: document.getElementById('input-area'),
        inputField: document.getElementById('answer-input'),
        inputSubmit: document.getElementById('answer-submit'),
        inputCancel: document.getElementById('answer-cancel'),
        inputHint: document.getElementById('input-hint'),
        completionScreen: document.getElementById('completion-screen'),
        finalScore: document.getElementById('final-score'),
        finalTime: document.getElementById('final-time'),
        finalWrong: document.getElementById('final-wrong'),
        starRating: document.getElementById('star-rating'),
        shareBtn: document.getElementById('share-btn'),
        newGameBtn: document.getElementById('new-game-btn'),
    };

    // Restore difficulty preference
    const saved = localStorage.getItem('mathgrid-difficulty');
    if (saved) GameState.difficulty = saved;

    // Sync active button with restored preference
    DOM.difficultyBtns.forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-difficulty') === GameState.difficulty);
    });

    setupDifficultyButtons();
    setupInputHandlers();
    setupModalHandlers();

    await startGame();
}

// ─── Game Flow ───────────────────────────────────────────────────────────────

async function startGame() {
    showLoading(true);
    const today = getTodayString();

    // Check for saved progress today
    const savedState = loadSavedState(today, GameState.difficulty);

    GameState.puzzle = await generatePuzzle(today, GameState.difficulty);
    if (!GameState.puzzle) {
        showError('Could not generate today\'s puzzle. Please refresh the page.');
        return;
    }

    // Reset state
    GameState.guesses = Array.from({ length: 3 }, () => Array(3).fill(null));
    GameState.wrongCounts = Array.from({ length: 3 }, () => Array(3).fill(0));
    GameState.totalWrong = 0;
    GameState.startTime = Date.now();
    GameState.endTime = null;
    GameState.selectedCell = null;
    GameState.completed = false;

    // Restore saved progress if exists
    if (savedState) {
        restoreSavedState(savedState);
    }

    renderPuzzle();
    updateDateDisplay(today);
    startTimer();
    showLoading(false);

    // If already completed today, show completion screen
    if (GameState.completed) {
        showCompletionScreen();
    }
}

// ─── Rendering ───────────────────────────────────────────────────────────────

function renderPuzzle() {
    const { puzzle, guesses } = GameState;
    const grid = DOM.grid;
    grid.innerHTML = '';

    // CSS grid: 4 columns (1 label + 3 cells), 4 rows (1 header + 3 cells)
    // Corner cell
    const corner = createElement('div', 'grid-corner');
    corner.innerHTML = '<span class="corner-icon">&#8470;</span>';
    grid.appendChild(corner);

    // Column headers
    puzzle.cols.forEach((target, c) => {
        const header = createElement('div', 'col-header');
        header.textContent = target;
        header.setAttribute('data-col', c);
        grid.appendChild(header);
    });

    // Rows
    puzzle.rows.forEach((opLabel, r) => {
        // Row header
        const rowHeader = createElement('div', 'row-header');
        rowHeader.textContent = opLabel;
        rowHeader.setAttribute('data-row', r);
        grid.appendChild(rowHeader);

        // Cells
        for (let c = 0; c < 3; c++) {
            const cell = createElement('div', 'cell');
            cell.setAttribute('data-row', r);
            cell.setAttribute('data-col', c);

            const guess = guesses[r][c];
            if (guess !== null) {
                cell.classList.add('correct');
                cell.textContent = guess;
            } else {
                cell.classList.add('empty');
                cell.innerHTML = '<span class="cell-placeholder">?</span>';
                cell.addEventListener('click', () => selectCell(r, c));
                cell.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') selectCell(r, c);
                });
                cell.setAttribute('tabindex', '0');
                cell.setAttribute('role', 'button');
                cell.setAttribute('aria-label', `Cell row ${r + 1} column ${c + 1}, click to answer`);
            }

            grid.appendChild(cell);
        }
    });

    updateStats();
}

function createElement(tag, className, text = '') {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
}

function updateDateDisplay(dateStr) {
    const d = new Date(dateStr + 'T12:00:00');
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    DOM.dateDisplay.textContent = d.toLocaleDateString(undefined, options);
}

// ─── Cell Selection & Input ──────────────────────────────────────────────────

function selectCell(row, col) {
    if (GameState.guesses[row][col] !== null) return; // already solved
    if (GameState.completed) return;

    // Deselect previous
    deselectAll();

    GameState.selectedCell = { row, col };

    // Highlight cell
    const cell = getCellElement(row, col);
    cell.classList.add('selected');

    // Highlight related row header and col header
    document.querySelectorAll('.row-header').forEach(el => el.classList.remove('highlight'));
    document.querySelectorAll('.col-header').forEach(el => el.classList.remove('highlight'));
    const rowHeader = document.querySelector(`.row-header[data-row="${row}"]`);
    const colHeader = document.querySelector(`.col-header[data-col="${col}"]`);
    if (rowHeader) rowHeader.classList.add('highlight');
    if (colHeader) colHeader.classList.add('highlight');

    // Show input area
    const colTarget = GameState.puzzle.cols[col];
    const rowOp = GameState.puzzle.rows[row];
    DOM.inputHint.textContent = `${rowOp} \u2192 target: ${colTarget}`;
    DOM.inputField.value = '';
    DOM.inputArea.classList.add('visible');
    DOM.inputField.focus();
}

function deselectAll() {
    document.querySelectorAll('.cell.selected').forEach(el => el.classList.remove('selected'));
    document.querySelectorAll('.row-header.highlight').forEach(el => el.classList.remove('highlight'));
    document.querySelectorAll('.col-header.highlight').forEach(el => el.classList.remove('highlight'));
    DOM.inputArea.classList.remove('visible');
    GameState.selectedCell = null;
}

function getCellElement(row, col) {
    return DOM.grid.querySelector(`[data-row="${row}"][data-col="${col}"]`);
}

// ─── Answer Submission ───────────────────────────────────────────────────────

function submitAnswer() {
    const { selectedCell, puzzle } = GameState;
    if (!selectedCell) return;

    const { row, col } = selectedCell;
    const rawValue = DOM.inputField.value.trim();
    const value = parseInt(rawValue, 10);

    if (isNaN(value) || rawValue === '') {
        shakeInputField();
        return;
    }

    const correct = puzzle.answers[row][col];

    if (value === correct) {
        handleCorrectAnswer(row, col, value);
    } else {
        handleWrongAnswer(row, col, value);
    }
}

function handleCorrectAnswer(row, col, value) {
    GameState.guesses[row][col] = value;
    deselectAll();

    const cell = getCellElement(row, col);
    cell.classList.remove('empty', 'selected');
    cell.classList.add('correct', 'pop-in');
    cell.textContent = value;
    cell.removeAttribute('tabindex');
    cell.removeAttribute('role');
    cell.removeAttribute('aria-label');

    // Remove old event listeners by cloning
    const newCell = cell.cloneNode(true);
    cell.parentNode.replaceChild(newCell, cell);

    updateStats();
    saveState();

    // Check win condition
    const solved = GameState.guesses.flat().filter(g => g !== null).length;
    if (solved === 9) {
        setTimeout(handleWin, 600);
    }
}

function handleWrongAnswer(row, col, value) {
    GameState.wrongCounts[row][col]++;
    GameState.totalWrong++;

    const cell = getCellElement(row, col);
    cell.classList.add('wrong-flash');
    setTimeout(() => cell.classList.remove('wrong-flash'), 600);

    shakeInputField();
    DOM.inputField.value = '';
    DOM.inputField.focus();

    updateStats();
    saveState();
}

function shakeInputField() {
    DOM.inputField.classList.add('shake');
    setTimeout(() => DOM.inputField.classList.remove('shake'), 400);
}

// ─── Win Condition ───────────────────────────────────────────────────────────

function handleWin() {
    GameState.completed = true;
    GameState.endTime = Date.now();
    stopTimer();
    saveState();

    // Analytics: track puzzle completion
    const elapsed = Math.floor((GameState.endTime - GameState.startTime) / 1000);
    const score = calculateScore();
    if (typeof window.plausible === 'function') {
        window.plausible('Puzzle Complete', {
            props: {
                difficulty: GameState.difficulty,
                time_seconds: elapsed,
                wrong_guesses: GameState.totalWrong,
                stars: String(getStarRating(score)),
            },
        });
    }

    showCompletionScreen();
}

function calculateScore() {
    const elapsed = Math.floor((GameState.endTime - GameState.startTime) / 1000);
    const baseScore = 900; // 100 per cell × 9
    const wrongPenalty = GameState.totalWrong * 50;

    let timeBonus = 0;
    if (elapsed < 60) timeBonus = 500;
    else if (elapsed < 120) timeBonus = 300;
    else if (elapsed < 180) timeBonus = 200;
    else if (elapsed < 300) timeBonus = 100;
    else if (elapsed < 600) timeBonus = 50;

    return Math.max(0, baseScore - wrongPenalty + timeBonus);
}

function getStarRating(score) {
    if (score >= 1200) return 5;
    if (score >= 900) return 4;
    if (score >= 600) return 3;
    if (score >= 300) return 2;
    return 1;
}

function showCompletionScreen() {
    const elapsed = GameState.endTime
        ? Math.floor((GameState.endTime - GameState.startTime) / 1000)
        : Math.floor((Date.now() - GameState.startTime) / 1000);

    const score = calculateScore();
    const stars = getStarRating(score);

    DOM.finalScore.textContent = score.toLocaleString();
    DOM.finalTime.textContent = formatTime(elapsed);
    DOM.finalWrong.textContent = GameState.totalWrong;
    DOM.starRating.textContent = '\u2605'.repeat(stars) + '\u2606'.repeat(5 - stars);
    DOM.starRating.setAttribute('aria-label', `${stars} out of 5 stars`);

    // Countdown to next puzzle
    updateNextPuzzleCountdown();

    DOM.completionScreen.classList.add('visible');
    stopTimer();
}

function updateNextPuzzleCountdown() {
    const countdownEl = document.getElementById('next-puzzle-countdown');
    if (!countdownEl) return;

    function tick() {
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        const diff = Math.max(0, Math.floor((tomorrow - now) / 1000));
        const h = Math.floor(diff / 3600);
        const m = Math.floor((diff % 3600) / 60);
        const s = diff % 60;
        countdownEl.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    tick();
    setInterval(tick, 1000);
}

// ─── Timer ───────────────────────────────────────────────────────────────────

function startTimer() {
    stopTimer();
    updateTimerDisplay();
    GameState.timerInterval = setInterval(updateTimerDisplay, 1000);
}

function stopTimer() {
    if (GameState.timerInterval) {
        clearInterval(GameState.timerInterval);
        GameState.timerInterval = null;
    }
}

function updateTimerDisplay() {
    if (GameState.completed) return;
    const elapsed = Math.floor((Date.now() - GameState.startTime) / 1000);
    DOM.timer.textContent = formatTime(elapsed);
}

function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

// ─── Stats ───────────────────────────────────────────────────────────────────

function updateStats() {
    const solved = GameState.guesses.flat().filter(g => g !== null).length;
    const total = 9;

    DOM.wrongCount.textContent = GameState.totalWrong;
    DOM.progressText.textContent = `${solved}/${total}`;
    DOM.progressBar.style.width = `${(solved / total) * 100}%`;

    // Live score estimate (before completion)
    const estimatedScore = Math.max(0, 900 - GameState.totalWrong * 50);
    DOM.score.textContent = estimatedScore.toLocaleString();
}

// ─── Difficulty ───────────────────────────────────────────────────────────────

function setupDifficultyButtons() {
    DOM.difficultyBtns.forEach(btn => {
        const d = btn.getAttribute('data-difficulty');

        btn.addEventListener('click', () => {
            if (d === GameState.difficulty) return;
            GameState.difficulty = d;
            localStorage.setItem('mathgrid-difficulty', d);

            if (typeof window.plausible === 'function') {
                window.plausible('Change Difficulty', { props: { difficulty: d } });
            }

            DOM.difficultyBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            stopTimer();
            startGame();
        });
    });
}

// ─── Input Handlers ──────────────────────────────────────────────────────────

function setupInputHandlers() {
    DOM.inputSubmit.addEventListener('click', submitAnswer);

    DOM.inputField.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            submitAnswer();
        } else if (e.key === 'Escape') {
            deselectAll();
        }
    });

    DOM.inputCancel.addEventListener('click', deselectAll);

    // Close input when clicking outside
    document.addEventListener('click', (e) => {
        if (
            GameState.selectedCell &&
            !DOM.inputArea.contains(e.target) &&
            !e.target.closest('.cell')
        ) {
            deselectAll();
        }
    });
}

// ─── Modal ────────────────────────────────────────────────────────────────────

function setupModalHandlers() {
    DOM.modalClose.addEventListener('click', closeModal);
    DOM.modal.addEventListener('click', (e) => {
        if (e.target === DOM.modal) closeModal();
    });

    // How to play button
    const howToPlayBtn = document.getElementById('how-to-play-btn');
    if (howToPlayBtn) {
        howToPlayBtn.addEventListener('click', showHowToPlay);
    }

    // Keyboard: close modal on Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && DOM.modal.classList.contains('visible')) {
            closeModal();
        }
    });
}

function showHowToPlay() {
    DOM.modalTitle.textContent = 'How to Play';
    DOM.modalBody.innerHTML = `
        <div class="how-to-play">
            <p class="htpl-intro">MathGrid is a daily math puzzle. A new grid appears every day at midnight.</p>

            <h3>The Goal</h3>
            <p>Fill all 9 cells. Each cell holds a number that, when you apply the <strong>row operation</strong>, equals the <strong>column target</strong>.</p>

            <h3>Example</h3>
            <div class="example-grid">
                <div class="ex-corner"></div>
                <div class="ex-header">12</div>
                <div class="ex-header">18</div>
                <div class="ex-row">&times;2</div>
                <div class="ex-cell">6</div>
                <div class="ex-cell">9</div>
                <div class="ex-row">&divide;3</div>
                <div class="ex-cell">36</div>
                <div class="ex-cell">54</div>
            </div>
            <p class="ex-explain"><em>6 &times; 2 = 12 &check;&nbsp;&nbsp; 9 &times; 2 = 18 &check;</em><br>
               <em>36 &divide; 3 = 12 &check;&nbsp;&nbsp; 54 &divide; 3 = 18 &check;</em></p>

            <h3>Operations</h3>
            <ul class="ops-list">
                <li><strong>+n</strong> &rarr; Your number + n = target</li>
                <li><strong>&minus;n</strong> &rarr; Your number &minus; n = target</li>
                <li><strong>&times;n</strong> &rarr; Your number &times; n = target</li>
                <li><strong>&divide;n</strong> &rarr; Your number &divide; n = target</li>
                <li><strong>n&sup2;</strong> &rarr; Your number&sup2; = target</li>
            </ul>

            <h3>Scoring</h3>
            <ul class="ops-list">
                <li>Base score: <strong>900 points</strong></li>
                <li>Wrong guess: <strong>&minus;50 points</strong></li>
                <li>Fast finish: up to <strong>+500 bonus</strong></li>
            </ul>

            <h3>Difficulty</h3>
            <ul class="ops-list">
                <li><strong>Easy:</strong> Addition &amp; subtraction only</li>
                <li><strong>Medium:</strong> Add, subtract, multiply, divide</li>
                <li><strong>Hard:</strong> All operations including squares</li>
            </ul>
        </div>
    `;
    DOM.modal.classList.add('visible');
}

function closeModal() {
    DOM.modal.classList.remove('visible');
}

function showError(message) {
    DOM.modalTitle.textContent = 'Error';
    DOM.modalBody.innerHTML = `<p class="error-msg">${message}</p>`;
    DOM.modal.classList.add('visible');
    showLoading(false);
}

// ─── Share ────────────────────────────────────────────────────────────────────

function setupShareButton() {
    if (!DOM.shareBtn) return;
    DOM.shareBtn.addEventListener('click', () => {
        const elapsed = GameState.endTime
            ? Math.floor((GameState.endTime - GameState.startTime) / 1000)
            : 0;
        const score = calculateScore();
        const stars = getStarRating(score);
        const dateStr = getTodayString();

        const emojiGrid = GameState.guesses.map((row, r) =>
            row.map((g, c) =>
                g !== null ? (GameState.wrongCounts[r][c] > 0 ? '\uD83D\uDFE1' : '\uD83D\uDFE2') : '\u2B1C'
            ).join('')
        ).join('\n');

        const text = [
            `MathGrid ${dateStr} (${GameState.difficulty})`,
            `${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} ${score.toLocaleString()} pts`,
            `⏱️ ${formatTime(elapsed)}  ❌ ${GameState.totalWrong} wrong`,
            '',
            emojiGrid,
            '',
            'Play at mathgrid.app',
        ].join('\n');

        // Analytics: track share
        if (typeof window.plausible === 'function') {
            window.plausible('Share Result', {
                props: { method: navigator.share ? 'web-share' : 'clipboard' },
            });
        }

        if (navigator.share) {
            navigator.share({ text }).catch(() => copyToClipboard(text));
        } else {
            copyToClipboard(text);
        }
    });
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        const original = DOM.shareBtn.textContent;
        DOM.shareBtn.textContent = 'Copied!';
        DOM.shareBtn.classList.add('copied');
        setTimeout(() => {
            DOM.shareBtn.textContent = original;
            DOM.shareBtn.classList.remove('copied');
        }, 2000);
    }).catch(() => {
        // Fallback: show text in prompt
        prompt('Copy this text to share your result:', text);
    });
}

// ─── Persistence ──────────────────────────────────────────────────────────────

function saveState() {
    const { puzzle, guesses, wrongCounts, totalWrong, startTime, endTime, completed } = GameState;
    const key = `mathgrid-${puzzle.date}-${GameState.difficulty}`;
    const state = {
        guesses, wrongCounts, totalWrong, startTime, endTime, completed
    };
    try {
        localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {
        // localStorage may be unavailable (private browsing etc.)
    }
}

function loadSavedState(dateStr, difficulty) {
    try {
        const key = `mathgrid-${dateStr}-${difficulty}`;
        const saved = localStorage.getItem(key);
        return saved ? JSON.parse(saved) : null;
    } catch (e) {
        return null;
    }
}

function restoreSavedState(state) {
    GameState.guesses = state.guesses;
    GameState.wrongCounts = state.wrongCounts;
    GameState.totalWrong = state.totalWrong;
    GameState.startTime = state.startTime;
    GameState.endTime = state.endTime;
    GameState.completed = state.completed;
}

// ─── Loading ──────────────────────────────────────────────────────────────────

function showLoading(show) {
    DOM.loading.style.display = show ? 'flex' : 'none';
    DOM.game.style.display = show ? 'none' : 'block';
}

// ─── New Game ─────────────────────────────────────────────────────────────────

function setupNewGameButton() {
    if (DOM.newGameBtn) {
        DOM.newGameBtn.addEventListener('click', () => {
            DOM.completionScreen.classList.remove('visible');
        });
    }
}

// ─── Bootstrap ───────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
    await init();
    setupShareButton();
    setupNewGameButton();
});
