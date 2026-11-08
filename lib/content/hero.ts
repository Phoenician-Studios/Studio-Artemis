const headlineLead = "We build software that";
const headlineAccent = "hits the mark.";

// Shared by the homepage hero and the Open Graph image, so shared links match
// the site. The hero animates the accent, so it is kept apart from the lead.
export const heroContent = {
  eyebrow: "Web · Software · Mobile · AI",
  headlineLead,
  headlineAccent,
  headline: `${headlineLead} ${headlineAccent}`,
  description:
    "Custom software, built properly. Web apps, mobile apps and websites, designed and engineered to last.",
} as const;
