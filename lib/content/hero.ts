const headlineLead = "We build software that";
const headlineAccent = "hits the mark.";

// Shared by the homepage hero and the Open Graph image, so shared links match
// the site. The hero animates the accent, so it is kept apart from the lead.
export const heroContent = {
  eyebrow: "Web · Software · Mobile · AI",
  headlineLead,
  headlineAccent,
  headline: `${headlineLead} ${headlineAccent}`,
} as const;
