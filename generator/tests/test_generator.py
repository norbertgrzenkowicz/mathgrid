"""Tests for the MathGrid puzzle generator."""

import pytest
from datetime import date, timedelta
from generator.puzzle_generator import (
    Operation, OpType, Puzzle,
    generate_puzzle, get_date_seed, get_difficulty_config,
)


class TestOperation:
    def test_add_operation(self):
        op = Operation(OpType.ADD, 5)
        assert str(op) == "+5"
        assert op.compute_answer(12) == 7   # 7 + 5 = 12
        assert op.compute_answer(3) is None  # 3 - 5 = -2, invalid

    def test_subtract_operation(self):
        op = Operation(OpType.SUB, 3)
        assert str(op) == "-3"
        assert op.compute_answer(10) == 13  # 13 - 3 = 10
        assert op.compute_answer(100) == 103

    def test_multiply_operation(self):
        op = Operation(OpType.MUL, 3)
        assert str(op) == "×3"
        assert op.compute_answer(12) == 4   # 4 × 3 = 12
        assert op.compute_answer(18) == 6   # 6 × 3 = 18
        assert op.compute_answer(7) is None  # 7 not divisible by 3

    def test_divide_operation(self):
        op = Operation(OpType.DIV, 4)
        assert str(op) == "÷4"
        assert op.compute_answer(12) == 48  # 48 ÷ 4 = 12
        assert op.compute_answer(3) == 12   # 12 ÷ 4 = 3

    def test_square_operation(self):
        op = Operation(OpType.SQR, 0)
        assert str(op) == "n²"
        assert op.compute_answer(9) == 3    # 3² = 9
        assert op.compute_answer(25) == 5   # 5² = 25
        assert op.compute_answer(16) == 4   # 4² = 16
        assert op.compute_answer(10) is None  # not perfect square
        assert op.compute_answer(1) is None  # sqrt=1, excluded (too trivial)

    def test_answer_bounds(self):
        # ÷ operation should reject answers > 9999
        op = Operation(OpType.DIV, 100)
        assert op.compute_answer(200) is None  # 200 × 100 = 20000 > 9999


class TestPuzzleGeneration:
    def test_generate_medium_puzzle(self):
        puzzle = generate_puzzle("2026-03-12", "medium")
        assert puzzle is not None
        assert puzzle.date == "2026-03-12"
        assert puzzle.difficulty == "medium"
        assert len(puzzle.row_ops) == 3
        assert len(puzzle.col_targets) == 3
        assert len(puzzle.answers) == 3
        assert all(len(row) == 3 for row in puzzle.answers)

    def test_generate_easy_puzzle(self):
        puzzle = generate_puzzle("2026-03-12", "easy")
        assert puzzle is not None
        # Easy puzzles use add/subtract ops only
        for op in puzzle.row_ops:
            assert op.op_type in (OpType.ADD, OpType.SUB)

    def test_all_answers_positive(self):
        for difficulty in ("easy", "medium", "hard"):
            puzzle = generate_puzzle("2026-03-12", difficulty)
            if puzzle:
                for row in puzzle.answers:
                    for ans in row:
                        assert ans >= 1, f"Answer {ans} is not positive"

    def test_all_answers_unique(self):
        puzzle = generate_puzzle("2026-03-12", "medium")
        assert puzzle is not None
        all_answers = [ans for row in puzzle.answers for ans in row]
        assert len(all_answers) == len(set(all_answers)), "Duplicate answers found"

    def test_answers_are_correct(self):
        """Verify that applying the row operation to each answer gives the column target."""
        puzzle = generate_puzzle("2026-03-12", "medium")
        assert puzzle is not None
        for r, op in enumerate(puzzle.row_ops):
            for c, target in enumerate(puzzle.col_targets):
                ans = puzzle.answers[r][c]
                computed = op.compute_answer(target)
                assert computed == ans, (
                    f"Cell ({r},{c}): op={op}, target={target}, "
                    f"expected {ans}, got {computed}"
                )

    def test_deterministic_generation(self):
        """Same date + difficulty always produces the same puzzle."""
        p1 = generate_puzzle("2026-03-12", "medium")
        p2 = generate_puzzle("2026-03-12", "medium")
        assert p1.to_dict() == p2.to_dict()

    def test_different_dates_different_puzzles(self):
        """Different dates should (almost always) produce different puzzles."""
        p1 = generate_puzzle("2026-03-12", "medium")
        p2 = generate_puzzle("2026-03-13", "medium")
        # Not guaranteed, but very likely
        assert p1.to_dict() != p2.to_dict()

    def test_column_targets_distinct(self):
        """Column targets must be distinct."""
        for d in ("easy", "medium", "hard"):
            puzzle = generate_puzzle("2026-03-12", d)
            if puzzle:
                targets = puzzle.col_targets
                assert len(targets) == len(set(targets)), f"Duplicate targets in {d}"

    def test_generate_multiple_dates(self):
        """Generate puzzles for a week of dates."""
        base = date(2026, 3, 12)
        for i in range(7):
            d = (base + timedelta(days=i)).isoformat()
            puzzle = generate_puzzle(d, "medium")
            assert puzzle is not None, f"Failed to generate puzzle for {d}"

    def test_to_dict(self):
        puzzle = generate_puzzle("2026-03-12", "medium")
        assert puzzle is not None
        d = puzzle.to_dict()
        assert "date" in d
        assert "difficulty" in d
        assert "rows" in d
        assert "cols" in d
        assert "answers" in d
        assert len(d["rows"]) == 3
        assert len(d["cols"]) == 3
        assert len(d["answers"]) == 3

    def test_display(self):
        puzzle = generate_puzzle("2026-03-12", "medium")
        assert puzzle is not None
        text = puzzle.display(show_answers=True)
        assert "MathGrid" in text
        assert "2026-03-12" in text

    def test_hard_puzzle(self):
        puzzle = generate_puzzle("2026-03-12", "hard")
        assert puzzle is not None
        all_answers = [ans for row in puzzle.answers for ans in row]
        assert len(all_answers) == len(set(all_answers))
