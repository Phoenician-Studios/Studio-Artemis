import { Eyebrow } from "@/components/marketing/eyebrow";

type PageIntroProps = {
  eyebrow: string;
  heading: string;
  description: string;
};

/** The eyebrow, h1 and lead paragraph that open a standalone page. */
export const PageIntro = ({
  eyebrow,
  heading,
  description,
}: PageIntroProps) => (
  <header className="flex max-w-[720px] flex-col gap-4">
    <Eyebrow>{eyebrow}</Eyebrow>
    <h1 className="font-heading text-[clamp(40px,8vw,60px)] leading-[1.05] font-bold">
      {heading}
    </h1>
    <p className="text-lg text-muted-foreground">{description}</p>
  </header>
);
