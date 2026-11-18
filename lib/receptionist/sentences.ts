type SentenceSplit = { sentences: string[]; rest: string };

// A sentence ends at ., ! or ? followed by whitespace, so "$29.99" and
// "hello@studio.io" are never cut in half mid-stream.
const sentenceEnd = /[.!?]+(?=\s)|\n/g;

/** Splits streamed text into sentences ready to speak and the unfinished tail. */
export const takeCompleteSentences = (text: string): SentenceSplit => {
  const sentences: string[] = [];
  let start = 0;

  for (const match of text.matchAll(sentenceEnd)) {
    const end = match.index + match[0].length;
    const sentence = text.slice(start, end).trim();
    if (sentence) sentences.push(sentence);
    start = end;
  }

  return { sentences, rest: text.slice(start).trimStart() };
};

const wordGap = /\s+/g;

// The latest end of a match that still fits, or 0 when none does.
const lastCutBefore = (text: string, pattern: RegExp, maxLength: number) => {
  let cut = 0;
  for (const match of text.matchAll(pattern)) {
    const end = match.index + match[0].length;
    if (end > maxLength) break;
    cut = end;
  }
  return cut;
};

const lastWordGapBefore = (text: string, maxLength: number) => {
  let cut = 0;
  for (const match of text.matchAll(wordGap)) {
    if (match.index > maxLength) break;
    cut = match.index;
  }
  return cut;
};

/**
 * Shortens text to at most `maxLength` characters, ending on a whole sentence
 * when that keeps at least half of it, else on a whole word.
 */
export const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  const sentenceCut = lastCutBefore(text, sentenceEnd, maxLength);
  if (sentenceCut >= maxLength / 2) return text.slice(0, sentenceCut).trimEnd();
  const wordCut = lastWordGapBefore(text, maxLength);
  return text.slice(0, wordCut || maxLength).trimEnd();
};
