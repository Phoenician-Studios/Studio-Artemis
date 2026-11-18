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
