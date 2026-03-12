/**
 * MathGrid Puzzle Generator (JavaScript)
 *
 * Generates the same daily puzzle as the Python generator.
 * Uses the same seeding algorithm for consistency.
 *
 * Core mechanic:
 *   - Row headers: math operations (×2, ÷3, +5, etc.)
 *   - Column headers: target numbers
 *   - Cell answer: input number that when you apply the row op = column target
 *
 *   For ×n: answer = target / n
 *   For ÷n: answer = target × n
 *   For +n: answer = target - n
 *   For -n: answer = target + n
 *   For n²: answer = √target (must be perfect square)
 */

const MATHGRID_SECRET = 'mathgrid2024';

/**
 * Mulberry32 - fast seeded PRNG
 * Returns a function that generates pseudo-random floats in [0, 1)
 */
function mulberry32(seed) {
    return function () {
        seed |= 0;
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Generate a deterministic seed from a date string + secret.
 * Matches the Python generator's logic.
 */
async function getDateSeedAsync(dateStr) {
    const data = new TextEncoder().encode(dateStr + MATHGRID_SECRET);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = new Uint8Array(hashBuffer);
    // Use first 4 bytes as uint32
    return (hashArray[0] << 24) | (hashArray[1] << 16) | (hashArray[2] << 8) | hashArray[3];
}

/**
 * Synchronous fallback seed (simple djb2-style hash)
 * Used when SubtleCrypto is not available.
 */
function getDateSeedSync(dateStr) {
    const input = dateStr + MATHGRID_SECRET;
    let hash = 5381;
    for (let i = 0; i < input.length; i++) {
        hash = ((hash << 5) + hash) ^ input.charCodeAt(i);
        hash = hash >>> 0; // keep as uint32
    }
    return hash;
}

/**
 * Operations pool by difficulty level.
 * Each operation has: type, value (operand), label (display string)
 */
function getOpsPool(difficulty) {
    const addOps = Array.from({ length: 10 }, (_, i) => ({
        type: '+', value: i + 1, label: `+${i + 1}`
    }));
    const subOps = Array.from({ length: 10 }, (_, i) => ({
        type: '-', value: i + 1, label: `\u2212${i + 1}` // − sign
    }));
    const mulOps = Array.from({ length: 8 }, (_, i) => ({
        type: '×', value: i + 2, label: `\u00D7${i + 2}` // × sign
    }));
    const divOps = Array.from({ length: 8 }, (_, i) => ({
        type: '÷', value: i + 2, label: `\u00F7${i + 2}` // ÷ sign
    }));
    const sqrOp = [{ type: '²', value: 0, label: 'n\u00B2' }]; // n²

    switch (difficulty) {
        case 'easy':
            return { ops: [...addOps.slice(0, 6), ...subOps.slice(0, 6)], tmin: 5, tmax: 20 };
        case 'hard':
            return { ops: [...addOps, ...subOps, ...mulOps, ...divOps, ...sqrOp], tmin: 10, tmax: 100 };
        case 'medium':
        default:
            return { ops: [...addOps, ...subOps, ...mulOps.slice(0, 4), ...divOps.slice(0, 4)], tmin: 10, tmax: 50 };
    }
}

/**
 * Compute the input number that produces the target when the operation is applied.
 * Returns null if no valid integer answer exists or answer is out of range.
 */
function computeAnswer(op, target) {
    switch (op.type) {
        case '+': {
            const ans = target - op.value;
            return (ans >= 1) ? ans : null;
        }
        case '-': {
            const ans = target + op.value;
            return (ans >= 1 && ans <= 9999) ? ans : null;
        }
        case '×': {
            if (target % op.value === 0) {
                const ans = target / op.value;
                return (ans >= 1) ? ans : null;
            }
            return null;
        }
        case '÷': {
            const ans = target * op.value;
            return (ans >= 1 && ans <= 9999) ? ans : null;
        }
        case '²': {
            const sqrt = Math.round(Math.sqrt(target));
            if (sqrt * sqrt === target && sqrt >= 2) return sqrt;
            return null;
        }
        default:
            return null;
    }
}

/**
 * Fisher-Yates shuffle using a seeded RNG.
 */
function shuffleWithRng(arr, rng) {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

/**
 * Generate a valid MathGrid puzzle for a given date and difficulty.
 *
 * @param {string} dateStr - Date in YYYY-MM-DD format
 * @param {string} difficulty - 'easy', 'medium', or 'hard'
 * @param {number} seed - Pre-computed seed (use getDateSeedSync as fallback)
 * @returns {Object|null} Puzzle object or null if generation failed
 */
function generatePuzzleWithSeed(dateStr, difficulty, seed) {
    const rng = mulberry32(seed);
    const { ops: opsPool, tmin, tmax } = getOpsPool(difficulty);
    const MAX_ATTEMPTS = 50000;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        // Sample 3 operations without replacement
        const shuffledOps = shuffleWithRng(opsPool, rng);
        const rowOps = shuffledOps.slice(0, 3);

        // Generate 3 distinct targets
        const t1 = Math.floor(rng() * (tmax - tmin + 1)) + tmin;
        const t2 = Math.floor(rng() * (tmax - tmin + 1)) + tmin;
        const t3 = Math.floor(rng() * (tmax - tmin + 1)) + tmin;

        if (t1 === t2 || t1 === t3 || t2 === t3) continue;
        const colTargets = [t1, t2, t3];

        // Compute all 9 answers, check validity
        const answers = [];
        const allAnswers = new Set();
        let valid = true;

        for (const op of rowOps) {
            const rowAnswers = [];
            for (const target of colTargets) {
                const ans = computeAnswer(op, target);
                if (ans === null || allAnswers.has(ans)) {
                    valid = false;
                    break;
                }
                allAnswers.add(ans);
                rowAnswers.push(ans);
            }
            if (!valid) break;
            answers.push(rowAnswers);
        }

        if (valid && answers.length === 3) {
            return {
                date: dateStr,
                difficulty,
                rows: rowOps.map(op => op.label),
                cols: colTargets,
                answers,
                rowOps, // keep for internal use
            };
        }
    }

    console.error(`Failed to generate puzzle after ${MAX_ATTEMPTS} attempts`);
    return null;
}

/**
 * Main entry point: generate a puzzle for today or a specific date.
 * Uses async crypto for accurate seeding, falls back to sync.
 */
async function generatePuzzle(dateStr, difficulty = 'medium') {
    let seed;
    try {
        seed = await getDateSeedAsync(dateStr);
    } catch (e) {
        seed = getDateSeedSync(dateStr);
    }
    return generatePuzzleWithSeed(dateStr, difficulty, seed);
}

/**
 * Get today's date as YYYY-MM-DD string (local time).
 */
function getTodayString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// Export for module use (Node.js / bundler)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        generatePuzzle, generatePuzzleWithSeed, getDateSeedSync,
        computeAnswer, getTodayString, getOpsPool
    };
}
