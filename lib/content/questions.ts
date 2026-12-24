export type Question = {
  question: string;
  answer: string;
};

export const ownershipQuestion: Question = {
  question: "Who owns everything when you are done?",
  answer:
    "You do. Your Google accounts, your ad account and your domain name are all in your name.",
};

export const searchRankingQuestion: Question = {
  question: "Can you get me to the top of Google?",
  answer:
    "Nobody can promise that, because Google decides the order. We can make sure your profile, website and ads give you a fair shot.",
};

export const computerSkillsQuestion: Question = {
  question: "I am not good with computers. Is that a problem?",
  answer:
    "No. You need a phone, some photos and answers to our questions. We do the technical part and show you the rest.",
};

export const questions: readonly Question[] = [
  {
    question: "Do I need a website before you can help?",
    answer:
      "No. Many businesses start with a Google Business Profile and add the website later. The profile works on its own.",
  },
  {
    question: "I already have a Google listing. Can you fix it?",
    answer:
      "Yes. We claim it if nobody has, correct what is wrong, fill in what is missing and hand it back to you.",
  },
  ownershipQuestion,
  searchRankingQuestion,
  computerSkillsQuestion,
];
