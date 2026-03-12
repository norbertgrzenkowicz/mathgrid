"""
MathGrid Puzzle Generator

Generates daily 3×3 math puzzles where:
- Row headers = math operations (×2, ÷3, +5, etc.)
- Column headers = target numbers
- Cell answer = number that when you apply the row op gives the column target

Usage:
    python puzzle_generator.py                    # today's medium puzzle
    python puzzle_generator.py --date 2026-03-15 --difficulty hard
    python puzzle_generator.py --preview           # show puzzle with answers
"""

import argparse
import hashlib
import json
import math
import random
from dataclasses import dataclass, field
from datetime import date, datetime
from enum import Enum
from typing import List, Optional, Tuple


MATHGRID_SECRET = "mathgrid2024"


class OpType(Enum):
    ADD = "+"
    SUB = "-"
    MUL = "×"
    DIV = "÷"
    SQR = "²"  # n² = target, i.e. answer = sqrt(target)


@dataclass
class Operation:
    op_type: OpType
    value: int  # operand (ignored for SQR)

    def __str__(self) -> str:
        if self.op_type == OpType.SQR:
            return "n²"
        symbol = self.op_type.value
        return f"{symbol}{self.value}"

    def compute_answer(self, target: int) -> Optional[int]:
        """
        Given a target result, compute the input number that produces it.
        Returns None if no valid integer answer exists.

        For ×n: answer × n = target → answer = target / n (must be integer)
        For ÷n: answer ÷ n = target → answer = target × n
        For +n: answer + n = target → answer = target - n (must be ≥ 1)
        For -n: answer - n = target → answer = target + n
        For n²: answer² = target → answer = √target (must be perfect square)
        """
        if self.op_type == OpType.ADD:
            ans = target - self.value
            return ans if ans >= 1 else None
        elif self.op_type == OpType.SUB:
            ans = target + self.value
            return ans if 1 <= ans <= 9999 else None
        elif self.op_type == OpType.MUL:
            if target % self.value == 0:
                ans = target // self.value
                return ans if ans >= 1 else None
            return None
        elif self.op_type == OpType.DIV:
            ans = target * self.value
            return ans if 1 <= ans <= 9999 else None
        elif self.op_type == OpType.SQR:
            sqrt_val = math.isqrt(target)
            if sqrt_val * sqrt_val == target and sqrt_val >= 2:
                return sqrt_val
            return None
        return None


@dataclass
class Puzzle:
    date: str
    difficulty: str
    row_ops: List[Operation]
    col_targets: List[int]
    answers: List[List[int]]  # 3×3 grid, answers[row][col]

    def to_dict(self) -> dict:
        return {
            "date": self.date,
            "difficulty": self.difficulty,
            "rows": [str(op) for op in self.row_ops],
            "cols": self.col_targets,
            "answers": self.answers,
        }

    def display(self, show_answers: bool = False) -> str:
        """Pretty-print the puzzle."""
        col_width = 8
        lines = []

        # Header
        lines.append(f"\n{'MathGrid':^40}")
        lines.append(f"Date: {self.date}  |  Difficulty: {self.difficulty.upper()}")
        lines.append("─" * 40)

        # Column headers
        header = " " * 8
        for t in self.col_targets:
            header += f"{t:^{col_width}}"
        lines.append(header)
        lines.append("─" * 40)

        # Rows
        for r, op in enumerate(self.row_ops):
            row_str = f"{str(op):>6}  "
            for c in range(3):
                if show_answers:
                    ans = self.answers[r][c]
                    row_str += f"[{ans:^6}]"
                else:
                    row_str += f"[{'?':^6}]"
            lines.append(row_str)

        lines.append("─" * 40)
        return "\n".join(lines)


def get_date_seed(date_str: str, secret: str = MATHGRID_SECRET) -> int:
    """Generate a deterministic seed from a date string."""
    h = hashlib.sha256(f"{date_str}{secret}".encode()).hexdigest()
    return int(h[:16], 16)


def get_difficulty_config(difficulty: str) -> Tuple[List[Operation], int, int]:
    """Return (ops_pool, target_min, target_max) for difficulty level."""
    add_ops = [Operation(OpType.ADD, n) for n in range(1, 11)]
    sub_ops = [Operation(OpType.SUB, n) for n in range(1, 11)]
    mul_ops = [Operation(OpType.MUL, n) for n in range(2, 10)]
    div_ops = [Operation(OpType.DIV, n) for n in range(2, 10)]
    sqr_op = [Operation(OpType.SQR, 0)]

    if difficulty == "easy":
        ops_pool = add_ops[:6] + sub_ops[:6]
        return ops_pool, 5, 20
    elif difficulty == "medium":
        ops_pool = add_ops + sub_ops + mul_ops[:4] + div_ops[:4]
        return ops_pool, 10, 50
    else:  # hard
        ops_pool = add_ops + sub_ops + mul_ops + div_ops + sqr_op
        return ops_pool, 10, 100


def generate_puzzle(
    date_str: str,
    difficulty: str = "medium",
    max_attempts: int = 50000,
) -> Optional[Puzzle]:
    """
    Generate a valid MathGrid puzzle for the given date.

    Uses date-based seeding so the same puzzle is generated every time
    for the same date + difficulty combination.

    Validity constraints:
    - All 9 answers must be positive integers
    - All 9 answers must be unique (no duplicates)
    - All answers must be ≤ 9999
    - Targets in the column must be distinct
    """
    seed = get_date_seed(date_str)
    rng = random.Random(seed)
    ops_pool, tmin, tmax = get_difficulty_config(difficulty)

    for _ in range(max_attempts):
        # Sample 3 operations without replacement
        row_ops = rng.sample(ops_pool, 3)

        # Generate 3 distinct targets
        t1 = rng.randint(tmin, tmax)
        t2 = rng.randint(tmin, tmax)
        t3 = rng.randint(tmin, tmax)
        if len({t1, t2, t3}) < 3:
            continue
        col_targets = [t1, t2, t3]

        # Compute all 9 answers
        answers = []
        all_answers: set = set()
        valid = True

        for op in row_ops:
            row_answers = []
            for target in col_targets:
                ans = op.compute_answer(target)
                if ans is None or ans in all_answers:
                    valid = False
                    break
                all_answers.add(ans)
                row_answers.append(ans)
            if not valid:
                break
            answers.append(row_answers)

        if valid and len(answers) == 3:
            return Puzzle(
                date=date_str,
                difficulty=difficulty,
                row_ops=row_ops,
                col_targets=col_targets,
                answers=answers,
            )

    return None


def main():
    parser = argparse.ArgumentParser(description="MathGrid Puzzle Generator")
    parser.add_argument(
        "--date",
        default=date.today().isoformat(),
        help="Date for puzzle (YYYY-MM-DD, default: today)",
    )
    parser.add_argument(
        "--difficulty",
        choices=["easy", "medium", "hard"],
        default="medium",
        help="Puzzle difficulty (default: medium)",
    )
    parser.add_argument(
        "--preview",
        action="store_true",
        help="Show puzzle with answers revealed",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="output_json",
        help="Output puzzle as JSON",
    )
    args = parser.parse_args()

    puzzle = generate_puzzle(args.date, args.difficulty)
    if puzzle is None:
        print(f"ERROR: Could not generate puzzle for {args.date} ({args.difficulty})")
        return 1

    if args.output_json:
        print(json.dumps(puzzle.to_dict(), indent=2))
    else:
        print(puzzle.display(show_answers=args.preview))

    return 0


if __name__ == "__main__":
    exit(main())
