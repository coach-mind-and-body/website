import { describe, expect, it } from "vitest";
import {
  BELLY_QUIZ_QUESTIONS,
  scoreBellyQuiz,
  type BellyAnswerLetter,
} from "@shared/bellyQuiz";

function answersFor(letter: BellyAnswerLetter, count: number, filler: BellyAnswerLetter): BellyAnswerLetter[] {
  return Array.from({ length: 8 }, (_, index) => (index < count ? letter : filler));
}

describe("scoreBellyQuiz", () => {
  it("has 8 questions with 4 mapped options each", () => {
    expect(BELLY_QUIZ_QUESTIONS).toHaveLength(8);
    for (const question of BELLY_QUIZ_QUESTIONS) {
      expect(question.options.map((option) => option.letter).sort()).toEqual(["C", "F", "G", "H"]);
    }
  });

  it("assigns Hormone Shift when H is the unique high score above 3", () => {
    const result = scoreBellyQuiz(["H", "H", "H", "H", "C", "G", "F", "C"]);
    expect(result.scores).toEqual({ H: 4, C: 2, G: 1, F: 1 });
    expect(result.tag).toBe("belly-hormone");
    expect(result.isPerfectStorm).toBe(false);
  });

  it("assigns Wired & Tired, Bloat Boss, and Food Noise on a clear win", () => {
    expect(scoreBellyQuiz(answersFor("C", 5, "H")).tag).toBe("belly-cortisol");
    expect(scoreBellyQuiz(answersFor("G", 6, "F")).tag).toBe("belly-gut");
    expect(scoreBellyQuiz(answersFor("F", 8, "H")).tag).toBe("belly-foodnoise");
  });

  it("assigns Perfect Storm when the top score is 3 or less", () => {
    const result = scoreBellyQuiz(["H", "H", "H", "C", "C", "G", "G", "F"]);
    expect(result.topScore).toBe(3);
    expect(result.tag).toBe("belly-perfectstorm");
    expect(result.isPerfectStorm).toBe(true);
  });

  it("assigns Perfect Storm when two or more types tie for the lead", () => {
    const result = scoreBellyQuiz(["H", "H", "H", "H", "C", "C", "C", "C"]);
    expect(result.scores.H).toBe(4);
    expect(result.scores.C).toBe(4);
    expect(result.winners).toEqual(["H", "C"]);
    expect(result.tag).toBe("belly-perfectstorm");
  });

  it("rejects incomplete or invalid answer sets", () => {
    expect(() => scoreBellyQuiz(["H", "C"])).toThrow(/8 answers/);
    expect(() => scoreBellyQuiz(["H", "H", "H", "H", "H", "H", "H", "Z"])).toThrow(/invalid/);
  });
});
