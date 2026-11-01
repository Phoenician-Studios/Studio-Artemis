import { Container } from "@/components/layout/container";

// Placeholder until the Homepage issue builds the real sections.
const HomePage = () => (
  <Container className="flex flex-col gap-7 pt-24 pb-28">
    <h1 className="max-w-[960px] font-heading text-[clamp(44px,7vw,88px)] leading-[1.02] font-bold tracking-[-0.02em]">
      We build software that hits the mark.
    </h1>
    <p className="max-w-[640px] text-xl text-muted-foreground">
      Studio Artemis designs and develops custom websites, web apps and mobile
      platforms, then connects them to AI phone and chat assistants that answer
      your customers around the clock.
    </p>
  </Container>
);

export default HomePage;
