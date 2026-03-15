# MathGrid — Daily Math Puzzle

**🎮 Play live at [mathgrid.app](https://mathgrid.app)**

A daily 3×3 math puzzle game where you fill in numbers that satisfy both a row operation and a column target. A new puzzle drops every day at midnight, and everyone who plays on the same day gets the same puzzle.

> **Free to play · No signup · Works offline · Installable as PWA**

---

## How to Play

The grid has **row headers** (math operations) and **column headers** (target numbers). Each cell holds the number that, when you apply the row operation, produces the column target.

### Example

```
         12      18      24
  ×2  [  6  ]  [  9  ]  [ 12  ]
  ÷3  [ 36  ]  [ 54  ]  [ 72  ]
  +4  [  8  ]  [ 14  ]  [ 20  ]
```

- **Row `×2`, Column `12`** → Answer is **6** because 6 × 2 = 12
- **Row `÷3`, Column `12`** → Answer is **36** because 36 ÷ 3 = 12
- **Row `+4`, Column `18`** → Answer is **14** because 14 + 4 = 18

### Operations

| Symbol | Meaning                              | How to find the answer         |
|--------|--------------------------------------|-------------------------------|
| `+n`   | Your number + n = target             | answer = target − n           |
| `−n`   | Your number − n = target             | answer = target + n           |
| `×n`   | Your number × n = target             | answer = target ÷ n           |
| `÷n`   | Your number ÷ n = target             | answer = target × n           |
| `n²`   | Your number squared = target         | answer = √target              |

### Rules

- All 9 answers must be **positive integers**
- All 9 answers are **unique** within the grid
- Answers must be between 1 and 9999

---

## Scoring

| Component       | Points            |
|----------------|-------------------|
| Base score      | 900 (100 per cell)|
| Wrong guess     | −50               |
| Finish < 1 min  | +500              |
| Finish < 2 min  | +300              |
| Finish < 3 min  | +200              |
| Finish < 5 min  | +100              |
| Finish < 10 min | +50               |

Maximum possible score: **1,400 points** (no wrong guesses, finished under 1 minute).

---

## Difficulty Levels

| Level   | Operations Available          | Target Range |
|---------|-------------------------------|-------------|
| Easy    | +1 to +6, −1 to −6           | 5 – 20      |
| Medium  | +1 to +10, −1 to −10, ×2–×5, ÷2–÷5 | 10 – 50 |
| Hard    | All above + ×6–×9, ÷6–÷9, n² | 10 – 100   |

---

## Running Locally

### Play in the browser

No server required — just open the HTML file directly:

```bash
open web/index.html
# or on Linux:
xdg-open web/index.html
# or just drag web/index.html into your browser
```

### Python puzzle generator

```bash
cd generator

# Show today's puzzle (hidden answers)
python puzzle_generator.py

# Show today's puzzle with answers revealed
python puzzle_generator.py --preview

# Generate a specific date and difficulty
python puzzle_generator.py --date 2026-03-15 --difficulty hard --preview

# Output as JSON (useful for integrations)
python puzzle_generator.py --json
```

### Run tests

```bash
cd generator
pip install -r requirements.txt
python -m pytest tests/ -v
```

---

## Project Structure

```
mathgrid/
├── README.md
├── DEPLOY.md                 # Deployment & setup instructions
├── vercel.json               # Vercel deployment config
├── generator/
│   ├── puzzle_generator.py   # Python puzzle generator (CLI)
│   ├── requirements.txt      # pytest only
│   └── tests/
│       └── test_generator.py # Unit tests
└── web/
    ├── index.html            # Main game page
    ├── style.css             # Styling (light + dark mode)
    ├── puzzle.js             # Puzzle generation in JavaScript
    ├── game.js               # Game logic + UI controller
    ├── pwa.js                # Service worker registration + install prompt
    ├── sw.js                 # Service worker (offline support)
    ├── manifest.json         # PWA manifest (installable)
    ├── og-image.svg          # Open Graph image (1200×630)
    └── icons/
        ├── icon.svg          # Source icon (vector)
        ├── icon-*.png        # Rasterized icons for PWA
        ├── apple-touch-icon.png
        └── generate-icons.sh # Script to re-render icons from SVG
```

---

## Contributing

1. Fork the repo
2. `open web/index.html` — the game runs locally with no build step
3. Make your change
4. Test in Chrome + Firefox + Safari (especially mobile)
5. Open a PR

The Python generator and JS generator must stay in sync — if you change the seeding or generation algorithm in one, update the other and run the tests.

```bash
cd generator && python -m pytest tests/ -v
```

---

## Puzzle Generation Algorithm

Both the Python and JavaScript generators use the **same seeding algorithm** so every player gets the identical puzzle for a given date and difficulty.

### Step 1 — Deterministic seed from date

```python
seed = SHA-256(date_string + "mathgrid2024")[:16 hex chars]
```

The first 16 hex characters of the hash are converted to an integer. This gives a 64-bit seed that is unique per date, stable forever, and impossible to predict without knowing the secret.

In JavaScript, the same SHA-256 is computed via the Web Crypto API (`crypto.subtle.digest`), then the first 4 bytes are packed into a uint32 to seed a Mulberry32 PRNG.

### Step 2 — Operation and target selection

Using the seeded RNG:
1. Shuffle the operation pool and take the first 3 (sample without replacement)
2. Draw 3 random integers in the target range and reject if any two are equal

### Step 3 — Answer validation

For each of the 9 (operation, target) pairs, compute the answer using the inverse operation:

- `×n` → answer = target / n (must be an exact integer)
- `÷n` → answer = target × n (must be ≤ 9999)
- `+n` → answer = target − n (must be ≥ 1)
- `−n` → answer = target + n (must be ≤ 9999)
- `n²` → answer = √target (must be a perfect square with √ ≥ 2)

If any answer is null (invalid) or duplicates an existing answer in the grid, the entire combination is discarded and a new one is tried.

### Step 4 — Retry loop

The generator retries up to 50,000 times. In practice, medium puzzles typically succeed within the first 100 attempts.

---

## Tech Stack

| Layer      | Technology                                      |
|------------|-------------------------------------------------|
| Frontend   | Vanilla HTML5, CSS3, JavaScript (ES2020+)       |
| Fonts      | Inter (UI), JetBrains Mono (numbers/ops)        |
| Crypto     | Web Crypto API (`crypto.subtle`) for seeding    |
| Storage    | `localStorage` for daily progress persistence   |
| Backend    | None — fully client-side static files           |
| Generator  | Python 3.9+ standard library only              |
| Tests      | pytest                                          |

---

## Browser Support

Any modern browser supporting ES2020 and the Web Crypto API:
- Chrome / Edge 88+
- Firefox 86+
- Safari 14+

Falls back to a djb2-style hash seed if `crypto.subtle` is unavailable (e.g. `file://` protocol in some browsers). Puzzles are still deterministic per session but may differ from the canonical seed.

---

## License

MIT
