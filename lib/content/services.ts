import {
  ChartBarIcon,
  ComputerDesktopIcon,
  MapPinIcon,
  MegaphoneIcon,
  PhoneArrowDownLeftIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";
import type { IconComponent } from "@/lib/content/types";

/** The six things the studio sets up, in the order the site presents them. */
export const businessServiceIds = [
  "website",
  "google-business",
  "google-ads",
  "analytics",
  "admin-dashboard",
  "ai-assistant",
] as const;

export type BusinessServiceId = (typeof businessServiceIds)[number];

/** One task in a service, explained in plain words. */
export type ServiceStep = {
  title: string;
  description: string;
};

export type BusinessService = {
  id: BusinessServiceId;
  title: string;
  icon: IconComponent;
  /** The short version, for the homepage and the AI receptionist. */
  description: string;
  highlights: readonly string[];
  /** The full version, for the services page. */
  introduction: string;
  whyItMatters: string;
  steps: readonly ServiceStep[];
  needs: readonly string[];
  results: readonly string[];
  note?: { lead?: string; text: string };
};

const googleBusiness: BusinessService = {
  id: "google-business",
  title: "Google Business Profile",
  icon: MapPinIcon,
  description:
    "The box with your name, hours, photos and reviews that shows up on Google Search and Google Maps.",
  highlights: [
    "Claimed or created, and taken through Google verification",
    "Categories, service area, hours and services filled in",
    "Photos, a description and first posts added",
    "A review link you can text to customers",
  ],
  introduction:
    "When somebody looks you up on Google, or searches for a business like yours nearby, Google can show a box with your name, hours, phone number, photos and reviews. That box is your Google Business Profile. Google does not charge for it, and it is often the first thing a customer sees.",
  whyItMatters:
    "A half-finished profile costs you work without telling you. Wrong hours send people to a locked door. A missing phone number sends them to the next name on the list. A complete one lets a customer decide to call before they ever open your website.",
  steps: [
    {
      title: "Claim or create it",
      description:
        "We find the profile Google may already have for you and claim it, or create a new one. You are the owner on the account.",
    },
    {
      title: "Verify it",
      description:
        "We walk you through the check Google asks for, which may be a video, a phone call, an email or a postcard.",
    },
    {
      title: "Choose your categories",
      description:
        "One main category that says exactly what you do, plus extra ones for the other work you take on.",
    },
    {
      title: "Set your address or service area",
      description:
        "A storefront shows its address. If you travel to customers, we list the towns you cover and hide your home address.",
    },
    {
      title: "Hours and holidays",
      description:
        "Regular hours, plus special hours so nobody drives over on Thanksgiving.",
    },
    {
      title: "List your services",
      description:
        "Every service you offer, each with a short description in the words customers use.",
    },
    {
      title: "Add photos",
      description:
        "Your storefront, truck, team and finished work, picked and labeled from what you send us.",
    },
    {
      title: "Write your description",
      description: "Who you are, what you do and where, with no buzzwords.",
    },
    {
      title: "Make your review link",
      description:
        "A short link and a printable QR code, with a message you can text after a good job.",
    },
    {
      title: "Publish your first posts",
      description:
        "Short updates that appear on your profile, plus a list of ideas to keep it fresh.",
    },
  ],
  needs: [
    "Your business name, address, phone number and hours",
    "A list of what you do and the towns you serve",
    "10 or more real photos. Phone photos are fine.",
    "About 15 minutes with us when Google asks to verify",
  ],
  results: [
    "A complete profile in your own Google account",
    "A review link and QR code to share",
    "Written steps for changing hours and adding photos",
  ],
  note: {
    text: "Google decides how and when a profile is verified, and where it appears in results. Nobody can promise you a spot, so we do not.",
  },
};

const googleAds: BusinessService = {
  id: "google-ads",
  title: "Google Ads",
  icon: MegaphoneIcon,
  description:
    "Paid spots at the top of Google. You choose the daily budget and pay when somebody clicks or calls.",
  highlights: [
    "Account and billing set up in your name",
    "First local campaign, written and launched",
    "Your phone number and location shown on the ad",
    "Calls and forms counted, so you see what worked",
  ],
  introduction:
    "Google Ads puts your business in the sponsored spots when someone nearby searches for what you do. You set a budget. Google charges you when somebody clicks the ad or taps to call.",
  whyItMatters:
    "Ads can bring in calls while your profile and website are still new. They can also waste money fast when they show for the wrong searches or in the wrong town. Most of our work is making sure you pay for people who could really hire you.",
  steps: [
    {
      title: "Set up the account in your name",
      description:
        "Your account, your card, your history. If we part ways, it stays with you.",
    },
    {
      title: "Build your first local campaign",
      description:
        "One campaign for your most valuable work, shown only in the area you serve.",
    },
    {
      title: "Pick your keywords",
      description:
        "These are the searches your ad shows up for, like “water heater repair”.",
    },
    {
      title: "Block the wrong searches",
      description:
        "Called negative keywords. They keep you from paying for searches like “plumbing jobs” or “how to fix it myself”.",
    },
    {
      title: "Write the ads",
      description:
        "Several versions of each ad, in plain words, so Google can show the ones people respond to.",
    },
    {
      title: "Add your phone and location",
      description:
        "Customers can tap to call you straight from the ad, or get directions.",
    },
    {
      title: "Count the results",
      description:
        "We track calls, forms and bookings that come from ads. Google calls this conversion tracking.",
    },
    {
      title: "Set the budget with you",
      description:
        "You approve a daily amount before anything goes live, and you can pause at any time.",
    },
  ],
  needs: [
    "A payment card for Google, in your name",
    "The monthly amount you are comfortable spending",
    "Which jobs you want more of, and which you do not",
    "The towns or distance you are willing to travel",
  ],
  results: [
    "A running campaign in an account you own",
    "A list of the searches you show up for and the ones we blocked",
    "Calls and leads counted by ad",
  ],
  note: {
    lead: "Ad spend is separate.",
    text: "You pay Google directly for your ads. It never passes through us and is never part of our price. Monthly management is optional: we check searches, adjust how much we offer per click, refresh ads and tell you what changed.",
  },
};

const analytics: BusinessService = {
  id: "analytics",
  title: "Analytics",
  icon: ChartBarIcon,
  description:
    "Counts who visits, who calls and what brought them, then tells you in a report you can read in two minutes.",
  highlights: [
    "Google Analytics and Search Console connected",
    "Calls, forms and bookings counted",
    "A monthly report in plain sentences",
  ],
  introduction:
    "Analytics means counting what happens on your website and what brought people there. We use two free Google tools. Google Analytics counts visits and what people do. Google Search Console shows which searches lead to your site.",
  whyItMatters:
    "You are paying for a truck wrap, a flyer, a listing and maybe an ad. Without counting, you are guessing which one makes the phone ring. With it, you can put money where the calls come from and stop paying for the rest.",
  steps: [
    {
      title: "Set up Google Analytics",
      description:
        "Created in your Google account and connected to every page of your site.",
    },
    {
      title: "Set up Google Search Console",
      description:
        "We prove to Google that the site is yours and hand it a list of your pages.",
    },
    {
      title: "Track phone calls",
      description:
        "Every tap on your phone number is counted, along with the page it came from.",
    },
    {
      title: "Track forms and bookings",
      description:
        "Quote requests, contact forms and appointments each get their own count.",
    },
    {
      title: "Connect your ads",
      description: "If you run Google Ads, the two accounts share results.",
    },
    {
      title: "Leave you and us out",
      description:
        "Your own visits are filtered so they do not inflate the numbers.",
    },
    {
      title: "Build your report",
      description:
        "One page in plain sentences: how many people reached out, where they came from and what we would do next.",
    },
  ],
  needs: [
    "A Google account, or we help you make one",
    "Access to your website, if we did not build it",
    "What counts as a win for you: a call, a form, a booking",
  ],
  results: [
    "Both tools running in your own account",
    "Calls, forms and bookings counted from day one",
    "A report that arrives by email",
  ],
  note: {
    text: "Google Analytics starts counting on the day it is connected. It cannot show visits or calls from before that.",
  },
};

const website: BusinessService = {
  id: "website",
  title: "Marketing website",
  icon: ComputerDesktopIcon,
  description:
    "A site that looks right on a phone, says what you do and makes it easy to call, book or ask for a quote.",
  highlights: [
    "Designed for phones first, then bigger screens",
    "Pages for your services and the towns you serve",
    "Booking page, plus a booking form that pops up from any page",
    "Hosted on our servers, with backups",
  ],
  introduction:
    "Your website is the one place online that is only about your business. It says what you do, where you work and why somebody should pick you, then makes it easy to call, ask for a quote or book.",
  whyItMatters:
    "People check your website after they find you on Google, usually on a phone and usually in a hurry. If it is slow, dated or hides the phone number, they go back and tap the next business.",
  steps: [
    {
      title: "Plan the pages",
      description:
        "A landing page with an About us section, a services page and a booking page, plus extra pages if they would help.",
    },
    {
      title: "Write the words",
      description:
        "We interview you and write the pages. You correct anything that does not sound like you.",
    },
    {
      title: "Design for phones first",
      description:
        "Big buttons, readable text and your phone number always within reach.",
    },
    {
      title: "Add ways to reach you",
      description:
        "Tap to call, a contact form, and a Book now button on every page that opens a booking form.",
    },
    {
      title: "Cover local search basics",
      description:
        "Clear page titles, your town names, your business details in a format Google reads, and a map.",
    },
    {
      title: "Make it fast",
      description:
        "Images sized properly and pages kept light, so they open quickly on a weak signal.",
    },
    {
      title: "Make it usable for everyone",
      description:
        "Good contrast, labels and keyboard support for customers with disabilities.",
    },
    {
      title: "Host your site",
      description:
        "Hosting is the computer your site lives on. Yours runs on our servers. We connect your domain name and look after the security certificate, updates and backups.",
    },
  ],
  needs: [
    "Your logo and photos, if you have them",
    "One conversation about your business and customers",
    "A domain name, like yourbusiness.com. We help you buy it in your name.",
    "Your corrections on the first draft",
  ],
  results: [
    "A finished site on your own domain",
    "Every form tested and sent to your inbox",
    "A walkthrough of how to ask for or make changes",
  ],
  note: {
    text: "Your domain name costs extra. The price depends on the name you choose, and you pay it yearly to the company you register it with.",
  },
};

const adminDashboard: BusinessService = {
  id: "admin-dashboard",
  title: "Admin dashboard",
  icon: Squares2X2Icon,
  description:
    "A private page, behind a password, where you handle leads, bookings, inventory or website content.",
  highlights: [
    "Leads from calls, forms and bookings in one list",
    "Add, edit or remove items on your website",
    "Separate sign-ins for you and your staff",
  ],
  introduction:
    "A dashboard is the private side of your website. You sign in with a password and see the things you manage every day: new leads, bookings, stock, prices, menus or photos. When you change something there, the public site changes too.",
  whyItMatters:
    "If your information changes every week, waiting on a web person for each edit gets old. So does digging through texts, emails and sticky notes for the customer who asked about Tuesday.",
  steps: [
    {
      title: "Work out what you manage",
      description:
        "We look at how you do it today, on paper or in a spreadsheet, and build around that.",
    },
    {
      title: "One list for every lead",
      description:
        "Name, number, what they need, where they came from and whether you have called back.",
    },
    {
      title: "Bookings",
      description:
        "See the week, confirm or move an appointment, and block days off.",
    },
    {
      title: "Inventory or menu",
      description:
        "Add an item with photos and a price, change it, or mark it sold. The website updates itself.",
    },
    {
      title: "Website content",
      description:
        "Edit hours, announcements and photos without touching code.",
    },
    {
      title: "Sign-ins for your team",
      description:
        "You decide who can see what, and remove someone when they leave.",
    },
    {
      title: "Train you on it",
      description:
        "We sit down together, go through your real tasks and leave you written steps.",
    },
  ],
  needs: [
    "A look at how you keep track of things now",
    "Your current list, if you have one, in any format",
    "Who needs to sign in and what each person should see",
  ],
  results: [
    "A private sign-in at your own web address",
    "Your existing list already loaded",
    "A dashboard that works on your phone",
  ],
  note: {
    text: "Most businesses do fine without one. If your site rarely changes and leads can go to your email, we will tell you to skip it.",
  },
};

const aiReceptionist: BusinessService = {
  id: "ai-assistant",
  title: "AI phone receptionist",
  icon: PhoneArrowDownLeftIcon,
  description:
    "A computer voice that answers your business line, day and night, when you cannot. It answers questions, takes messages, books appointments and hands the call to you when a person is needed.",
  highlights: [
    "You keep your phone number",
    "Send it every call, or only the ones you miss",
    "You get a written record of each call",
    "You decide what it can say and when it passes the call on",
  ],
  introduction:
    "It is a computer voice that picks up your business line, talks with the caller in normal sentences and does what a good front desk does. It answers questions, takes a message, books an appointment or passes the call to you.",
  whyItMatters:
    "You cannot answer from a roof, from under a car or with a client in the chair. Plenty of callers will not leave a voicemail. They call the next business. This way somebody gets an answer, and you get their name and number.",
  steps: [
    {
      title: "Teach it your business",
      description:
        "Your services, hours, prices you are happy to share, service area and the questions you hear every week.",
    },
    {
      title: "Write how it talks",
      description:
        "The greeting, the tone and the things it should never say or promise.",
    },
    {
      title: "Connect your phone",
      description:
        "Send it every call, only the calls you miss, or only after hours. You keep your number.",
    },
    {
      title: "Take messages and leads",
      description:
        "Name, number and what they need, sent to you by text or email.",
    },
    {
      title: "Book appointments",
      description:
        "It offers open times from your calendar and saves the one the caller picks.",
    },
    {
      title: "Hand off to a person",
      description:
        "You set the rules, such as emergencies, upset callers or anyone who asks for you.",
    },
    {
      title: "Test it with you",
      description:
        "We call it, you call it, and we fix the answers before customers hear it.",
    },
    {
      title: "Keep it current",
      description:
        "When your hours or services change, tell us and we update what it knows.",
    },
  ],
  needs: [
    "The questions callers ask most, and your answers",
    "Your calendar, if you want it to book",
    "A number to reach you when a call needs a person",
    "Half an hour to test it with us",
  ],
  results: [
    "Your line answered day and night",
    "A written record of each call",
    "Leads and bookings sent to you as they happen",
  ],
};

export const servicesById: Record<BusinessServiceId, BusinessService> = {
  "google-business": googleBusiness,
  "google-ads": googleAds,
  analytics,
  website,
  "admin-dashboard": adminDashboard,
  "ai-assistant": aiReceptionist,
};

export const services: readonly BusinessService[] = businessServiceIds.map(
  (id) => servicesById[id],
);

/** Smaller or rarer work, listed after the six. */
export const otherServices: readonly ServiceStep[] = [
  {
    title: "Brand logos",
    description:
      "A new logo, or a cleaned-up version of yours, with files for signs, shirts and social media.",
  },
  {
    title: "Care Pro",
    description:
      "Optional monthly help after launch: content updates, custom feature requests and custom reports.",
  },
  {
    title: "Custom software",
    description:
      "Tools built around how you work, when nothing off the shelf fits.",
  },
  {
    title: "Mobile apps",
    description:
      "iPhone and Android apps, for the few businesses that really need one.",
  },
];
