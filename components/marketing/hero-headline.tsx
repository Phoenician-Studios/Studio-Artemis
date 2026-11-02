import { ArrowLongRightIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";
import {
  delayStyle,
  heroArrowDelay,
  heroRippleDelay,
  heroWordDelay,
} from "@/components/marketing/hero-timeline";
import { cn } from "@/lib/utils";

type HeroHeadlineProps = {
  id: string;
  lead: string;
  /** Highlighted closing words; the arrow lands on their last character. */
  accent: string;
};

type HeadlineWord = {
  text: string;
  isAccent: boolean;
};

const toWords = (text: string, isAccent: boolean): HeadlineWord[] =>
  text.split(" ").map((word) => ({ text: word, isAccent }));

export const HeroHeadline = ({ id, lead, accent }: HeroHeadlineProps) => {
  const words = [...toWords(lead, false), ...toWords(accent, true)];
  const lastIndex = words.length - 1;

  return (
    <h1
      id={id}
      className="max-w-[960px] font-heading text-[clamp(44px,7vw,88px)] leading-[1.02] font-bold tracking-[-0.02em]"
    >
      {/* Split words read as fragments in some screen readers, so they get
          the sentence whole and the animated copy is hidden from them. */}
      <span className="sr-only">{`${lead} ${accent}`}</span>
      <span aria-hidden="true">
        {words.map((word, index) => (
          // The words are fixed copy, so their position is a stable key.
          <span key={index}>
            <RisingWord
              word={word}
              delayMs={heroWordDelay(index)}
              impact={
                index === lastIndex ? (
                  <ArrowImpact wordCount={words.length} />
                ) : null
              }
            />
            {index < lastIndex ? " " : null}
          </span>
        ))}
      </span>
    </h1>
  );
};

type RisingWordProps = {
  word: HeadlineWord;
  delayMs: number;
  impact: ReactNode;
};

// The outer span masks the word so it rises out of its own baseline; the
// impact sits outside the mask so the ripple is not clipped.
const RisingWord = ({ word, delayMs, impact }: RisingWordProps) => (
  <span className="relative inline-block">
    <span className="-mb-[0.1em] inline-block overflow-hidden pb-[0.1em] align-bottom">
      <span
        data-hero-word=""
        style={delayStyle(delayMs)}
        className={cn(
          "inline-block motion-safe:animate-hero-rise",
          word.isAccent && "text-primary",
        )}
      >
        {word.text}
      </span>
    </span>
    {impact}
  </span>
);

type ArrowImpactProps = {
  wordCount: number;
};

const ArrowImpact = ({ wordCount }: ArrowImpactProps) => {
  const arrowDelay = delayStyle(heroArrowDelay(wordCount));

  return (
    <span
      data-hero-impact=""
      aria-hidden="true"
      className="pointer-events-none absolute right-[0.12em] bottom-[0.5em] motion-reduce:hidden"
    >
      <span
        style={arrowDelay}
        className="absolute right-0 bottom-0 block motion-safe:animate-hero-arrow-x"
      >
        <span
          style={arrowDelay}
          className="block opacity-0 motion-safe:animate-hero-arrow-y"
        >
          <ArrowLongRightIcon className="size-[0.5em] stroke-[2.5] text-primary" />
        </span>
      </span>
      <span
        style={delayStyle(heroRippleDelay(wordCount))}
        className="absolute size-[0.28em] -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-primary opacity-0 motion-safe:animate-hero-ripple"
      />
    </span>
  );
};
