import type { BlogPost } from "@/lib/content/blog/types";
import { monthlyPriceOf } from "@/lib/content/plan-offers";
import { tierPrice } from "@/lib/content/pricing";

const landingPageOrWebsite: BlogPost = {
  slug: "landing-page-or-full-website",
  title: "Landing page or full website: which one do you need?",
  description:
    "A single page is often enough to get a new business found and called. Here is how to tell when you need more.",
  publishedOn: "2026-11-02",
  readingMinutes: 4,
  intro: [
    {
      kind: "paragraph",
      text: 'Plenty of owners put off getting online because they picture a big, expensive project. In practice, the right first step depends on one question: what should a visitor do after they find you? If the answer is "call me" or "send a message," you may only need one page.',
    },
  ],
  sections: [
    {
      heading: "When a landing page is enough",
      blocks: [
        {
          kind: "paragraph",
          text: "A landing page is one scrolling page with everything a customer needs to decide to contact you. It suits businesses that sell a short list of services in a defined area.",
        },
        {
          kind: "list",
          items: [
            {
              lead: "You're new:",
              text: "you need something real to point people to from Google, Facebook and your truck or business card.",
            },
            {
              lead: "You offer a few services:",
              text: "a sentence or two on each fits comfortably on one page.",
            },
            {
              lead: "Customers call to buy:",
              text: "the page's job is to earn the call, not to answer every question.",
            },
          ],
        },
      ],
    },
    {
      heading: "When you've outgrown one page",
      blocks: [
        {
          kind: "paragraph",
          text: "A multi-page site starts to pay for itself when people search for specific things you do, or when they need more detail before they reach out.",
        },
        {
          kind: "list",
          items: [
            {
              text: "You offer several distinct services that people search for by name.",
            },
            {
              text: "You serve more than one town and want to show up in each.",
            },
            {
              text: "Customers ask the same questions on every call, and an FAQ or pricing page would save you time.",
            },
            { text: "You want people to book, request a quote or pay online." },
          ],
        },
      ],
    },
    {
      heading: "What every version needs",
      blocks: [
        {
          kind: "list",
          items: [
            {
              lead: "Your phone number at the top,",
              text: "set up so a tap on a phone starts the call.",
            },
            {
              lead: "Where you work:",
              text: "the towns or counties you serve, in plain words.",
            },
            {
              lead: "Proof:",
              text: "a few photos of real work and reviews from real customers.",
            },
            {
              lead: "One clear next step:",
              text: "call, message or book, not five different buttons.",
            },
          ],
        },
        {
          kind: "paragraph",
          text: "Start small if that is what the budget allows. A good landing page can grow into a full site later without starting over.",
        },
      ],
    },
  ],
};

const websiteCost: BlogPost = {
  slug: "what-a-small-business-website-costs",
  title: "What a small business website costs in 2026",
  description:
    "Do-it-yourself builders, freelancers and agencies charge very different amounts. Here is what each route usually costs and what you get.",
  publishedOn: "2026-11-02",
  readingMinutes: 5,
  intro: [
    {
      kind: "paragraph",
      text: "Ask three web designers for a price and you can get three answers that are thousands of dollars apart. Most of that gap comes from who builds the site and what is included after launch. Here is a plain breakdown of the usual routes.",
    },
  ],
  sections: [
    {
      heading: "The three usual routes",
      blocks: [
        {
          kind: "list",
          items: [
            {
              lead: "Do it yourself:",
              text: "website builders typically run about $15 to $60 a month. Cheap in dollars, expensive in evenings, and the result depends on your design eye.",
            },
            {
              lead: "Freelancer:",
              text: "commonly around $1,500 to $5,000 for a small business site. Quality and reliability vary a lot from person to person.",
            },
            {
              lead: "Agency:",
              text: "often $3,000 to $8,000 or more for a basic site, and well beyond that for online stores or custom features.",
            },
          ],
        },
      ],
    },
    {
      heading: "Costs people forget",
      blocks: [
        {
          kind: "list",
          items: [
            { lead: "Domain name:", text: "usually $10 to $35 a year." },
            {
              lead: "Hosting and upkeep:",
              text: "security updates, backups and small edits, often sold as a monthly care plan.",
            },
            {
              lead: "Your time:",
              text: "writing copy and gathering photos takes longer than most owners expect, so ask what help is included.",
            },
          ],
        },
      ],
    },
    {
      heading: "Questions to ask before you sign",
      blocks: [
        {
          kind: "list",
          items: [
            {
              text: "Do I own the site and the domain, or does it disappear if I stop paying?",
            },
            { text: "What does the monthly fee cover, and what costs extra?" },
            { text: "How long will it take, and what do you need from me?" },
            { text: "Can I see sites you've built for businesses like mine?" },
          ],
        },
      ],
    },
    {
      heading: "Where we fit",
      blocks: [
        {
          kind: "paragraph",
          text: `We publish our prices because small business owners shouldn't have to guess. A one-page site starts at ${tierPrice("Landing page")}, a full business site at ${tierPrice("Business site")}, and there is a pay-monthly option with nothing down. You own what we build.`,
        },
      ],
    },
  ],
};

const googleBusinessProfile: BlogPost = {
  slug: "google-business-profile-checklist",
  title: "A Google Business Profile checklist for local businesses",
  description:
    "Your Google Business Profile is often the first thing customers see, before your website. Use this checklist to get it right in an afternoon.",
  publishedOn: "2026-11-02",
  readingMinutes: 4,
  intro: [
    {
      kind: "paragraph",
      text: 'When someone searches for a service "near me," Google usually shows a map with three businesses before any website. Those listings come from Google Business Profiles. Setting yours up is free, and it is one of the best hours you can spend on marketing.',
    },
  ],
  sections: [
    {
      heading: "Set up the basics",
      blocks: [
        {
          kind: "list",
          items: [
            {
              lead: "Claim and verify",
              text: "your profile at business.google.com. Google may ask for a video or a postcard to confirm you're real.",
            },
            {
              lead: "Pick the right primary category.",
              text: 'Be specific, such as "Electrician" rather than "Contractor." Add secondary categories for other work you do.',
            },
            {
              lead: "Match your details everywhere.",
              text: "Use exactly the same business name, phone number and address on your profile, website and social pages.",
            },
            {
              lead: "Set your service area",
              text: "if you travel to customers, and hide your home address.",
            },
          ],
        },
      ],
    },
    {
      heading: "Make it convincing",
      blocks: [
        {
          kind: "list",
          items: [
            {
              text: "Add real photos: your work, your team, your vehicle or storefront. Skip stock photos.",
            },
            { text: "List your services with a short description of each." },
            {
              text: "Link to your website and, if you take bookings, your booking page.",
            },
            { text: "Keep your hours accurate, including holidays." },
          ],
        },
      ],
    },
    {
      heading: "Keep it alive",
      blocks: [
        {
          kind: "list",
          items: [
            {
              lead: "Ask for reviews",
              text: "right after a job goes well. A short link sent by text works best.",
            },
            {
              lead: "Reply to every review,",
              text: "good or bad. Future customers read the replies too.",
            },
            {
              lead: "Post an update",
              text: "now and then: a finished project, a seasonal offer or a new service.",
            },
          ],
        },
      ],
    },
  ],
};

const aiReceptionist: BlogPost = {
  slug: "is-an-ai-receptionist-right-for-you",
  title: "Is an AI receptionist right for your business?",
  description:
    "If you lose jobs to voicemail, an AI receptionist can answer, take details and book appointments while you work. Here is when it makes sense.",
  publishedOn: "2026-11-02",
  readingMinutes: 4,
  intro: [
    {
      kind: "paragraph",
      text: "Many callers who reach voicemail don't leave a message. They call the next business on the list. For a contractor on a roof or a stylist with a client in the chair, that happens every day. An AI receptionist answers those calls for you.",
    },
  ],
  sections: [
    {
      heading: "What it can do",
      blocks: [
        {
          kind: "list",
          items: [
            {
              text: "Answer calls and website chats any time, including nights and weekends.",
            },
            {
              text: "Answer common questions about your hours, services and service area.",
            },
            {
              text: "Take the caller's name, number and what they need, then text or email it to you.",
            },
            { text: "Book appointments straight into your calendar." },
          ],
        },
      ],
    },
    {
      heading: "When it makes sense",
      blocks: [
        {
          kind: "list",
          items: [
            { text: "You miss calls while you're working with your hands." },
            { text: "Many calls are the same few questions." },
            { text: "One extra job a month would more than pay for it." },
          ],
        },
        {
          kind: "paragraph",
          text: "It is less useful if most of your calls need a judgment call from you, or if you already have someone answering the phone full time.",
        },
      ],
    },
    {
      heading: "What to watch for",
      blocks: [
        {
          kind: "list",
          items: [
            {
              lead: "Train it on your business,",
              text: "not a generic script, so it gives correct answers.",
            },
            {
              lead: "Give callers a way to a human",
              text: "for anything urgent or unusual.",
            },
            {
              lead: "Check the rules on recording calls",
              text: "and tell callers when they are talking to an assistant.",
            },
          ],
        },
        {
          kind: "paragraph",
          text: `Our AI Assistant is ${monthlyPriceOf("ai_assistant")} with no setup fee. We set it up around your services and connect it to your calendar.`,
        },
      ],
    },
  ],
};

// Newest first; the blog index lists them in this order.
export const blogPosts: readonly BlogPost[] = [
  landingPageOrWebsite,
  websiteCost,
  googleBusinessProfile,
  aiReceptionist,
];

export const findBlogPost = (slug: string): BlogPost | undefined =>
  blogPosts.find((post) => post.slug === slug);
