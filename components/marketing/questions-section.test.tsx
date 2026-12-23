import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuestionsSection } from "@/components/marketing/questions-section";
import { questions } from "@/lib/content/questions";

describe("QuestionsSection", () => {
  it.each(questions)("answers: $question", ({ question, answer }) => {
    render(<QuestionsSection heading="Fair questions" questions={questions} />);

    expect(
      screen.getByRole("heading", { level: 3, name: question }),
    ).toBeInTheDocument();
    expect(screen.getByText(answer)).toBeInTheDocument();
  });
});
