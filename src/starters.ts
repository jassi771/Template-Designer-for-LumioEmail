import type { TemplateDocument } from "./schema.js";

export interface Starter {
  id: string;
  name: string;
  category: "onboarding" | "newsletter" | "announcement" | "promotion" | "transactional" | "event";
  description: string;
  document: TemplateDocument;
}

const footer = (extra: Partial<Extract<TemplateDocument["blocks"][number], { type: "footer" }>> = {}) => ({
  type: "footer" as const,
  companyName: "{{company_name}}",
  address: "{{company_address}}",
  ...extra,
});

export const STARTERS: Starter[] = [
  {
    id: "welcome",
    name: "Welcome aboard",
    category: "onboarding",
    description: "Warm first email with three getting-started steps and a single clear call to action.",
    document: {
      name: "Welcome email",
      subject: "Welcome to {{company_name}}, {{first_name}} 👋",
      preheader: "Three quick steps to get the most out of your new account.",
      themeId: "aurora",
      blocks: [
        { type: "header", brandName: "{{company_name}}", links: [{ label: "Help center", url: "{{help_url}}" }] },
        {
          type: "hero",
          eyebrow: "Welcome aboard",
          heading: "Hi {{first_name}}, you're all set.",
          subheading: "We're thrilled to have you. Here's everything you need to hit the ground running in the next five minutes.",
          button: { label: "Open your dashboard", url: "{{dashboard_url}}" },
        },
        { type: "divider" },
        {
          type: "features",
          heading: "Get started in three steps",
          items: [
            { icon: "✨", title: "Set up your profile", body: "Add a photo and a short bio so your team knows who you are." },
            { icon: "🔗", title: "Connect your tools", body: "Sync the apps you already use in a couple of clicks." },
            { icon: "🚀", title: "Launch your first project", body: "Start from a template or a blank canvas. It's up to you." },
          ],
        },
        {
          type: "text",
          body: "Questions? Just reply to this email. A real human reads every message.\n\n**The {{company_name}} team**",
        },
        footer({ note: "You're receiving this because you created an account." }),
      ],
    },
  },
  {
    id: "newsletter",
    name: "Editorial newsletter",
    category: "newsletter",
    description: "Long-read friendly layout with a lead story, a pull quote and a short reading list.",
    document: {
      name: "Monthly newsletter",
      subject: "The {{month}} edition: ideas worth your time",
      preheader: "Our lead story, a reader's note, and three links we loved this month.",
      themeId: "editorial",
      blocks: [
        { type: "header", brandName: "The Dispatch" },
        {
          type: "hero",
          eyebrow: "Issue {{issue_number}} · {{month}}",
          heading: "Slow work is having a moment",
          subheading: "Why the most thoughtful teams are trading speed for depth, and what they gain in return.",
          align: "center",
        },
        {
          type: "text",
          body: "For a decade, the dominant advice was to ship fast and iterate. This month we spoke with a dozen founders who have quietly gone the other way.\n\nWhat they described wasn't laziness. It was *intention*: fewer projects, longer cycles and a willingness to say no.\n\n[Continue reading →]({{article_url}})",
        },
        {
          type: "quote",
          text: "We cut our roadmap in half and our customers noticed within a month. Everything got better.",
          author: "Priya Raman",
          role: "Founder, Northwind Studio",
        },
        {
          type: "text",
          heading: "Worth reading",
          body: "- **The case for boring technology.** Why proven tools still win.\n- **Calendars as a design problem.** Rethinking the shape of a work week.\n- **Notes on taste.** What separates good from great.",
        },
        { type: "button", label: "Read the full issue", url: "{{issue_url}}", variant: "secondary", align: "center" },
        footer({ note: "You subscribed to The Dispatch. We send one issue a month." }),
      ],
    },
  },
  {
    id: "product-launch",
    name: "Product launch",
    category: "announcement",
    description: "Bold dark announcement with key numbers, feature highlights and a strong CTA.",
    document: {
      name: "Product launch",
      subject: "Introducing {{product_name}}: faster than ever",
      preheader: "Rebuilt from the ground up. Available today for every plan.",
      themeId: "midnight",
      blocks: [
        { type: "header", brandName: "{{company_name}}", links: [{ label: "Changelog", url: "{{changelog_url}}" }, { label: "Docs", url: "{{docs_url}}" }] },
        {
          type: "hero",
          eyebrow: "Now available",
          heading: "Meet {{product_name}}. Built for speed.",
          subheading: "We rebuilt the engine from scratch. Everything you love, now dramatically faster.",
          button: { label: "Try it now", url: "{{cta_url}}" },
        },
        {
          type: "stats",
          items: [
            { value: "3×", label: "Faster builds" },
            { value: "60%", label: "Less memory" },
            { value: "0", label: "Config changes" },
          ],
        },
        { type: "divider" },
        {
          type: "features",
          items: [
            { icon: "⚡", title: "Instant previews", body: "See every change live in under 100 ms.", link: { label: "Learn more", url: "{{docs_url}}" } },
            { icon: "🛡️", title: "Secure by default", body: "Every deploy is isolated, signed and audited.", link: { label: "Security", url: "{{security_url}}" } },
          ],
        },
        footer({ socials: [{ network: "x", url: "{{x_url}}" }, { network: "github", url: "{{github_url}}" }] }),
      ],
    },
  },
  {
    id: "flash-sale",
    name: "Flash sale",
    category: "promotion",
    description: "Energetic promo with a coloured hero, a coupon code and urgency.",
    document: {
      name: "Flash sale",
      subject: "48 hours only: {{discount}} off everything",
      preheader: "Your code is inside. The clock is ticking.",
      themeId: "sunset",
      blocks: [
        { type: "header", brandName: "{{company_name}}" },
        {
          type: "hero",
          background: "primary",
          eyebrow: "Flash sale",
          heading: "{{discount}} off everything, this weekend only",
          subheading: "Treat yourself, {{first_name}}. Our biggest sale of the season ends Sunday at midnight.",
          button: { label: "Shop the sale", url: "{{shop_url}}" },
          align: "center",
        },
        { type: "code", label: "Use this code at checkout", code: "{{coupon_code}}", note: "Valid until Sunday 23:59. One use per customer." },
        {
          type: "features",
          items: [
            { icon: "🚚", title: "Free shipping", body: "On every order over $50." },
            { icon: "↩️", title: "Easy returns", body: "30 days, no questions asked." },
            { icon: "💬", title: "Real support", body: "Friendly humans, 7 days a week." },
          ],
        },
        footer({ socials: [{ network: "instagram", url: "{{instagram_url}}" }, { network: "tiktok", url: "{{tiktok_url}}" }] }),
      ],
    },
  },
  {
    id: "verification-code",
    name: "Verification code",
    category: "transactional",
    description: "Clean, distraction-free one-time code email.",
    document: {
      name: "Verification code",
      subject: "Your {{company_name}} verification code",
      preheader: "Use this code to finish signing in. It expires in 10 minutes.",
      themeId: "minimal",
      blocks: [
        { type: "header", brandName: "{{company_name}}" },
        {
          type: "text",
          heading: "Confirm it's you",
          body: "Hi {{first_name}}, enter the code below to finish signing in. It expires in 10 minutes.",
        },
        { type: "code", code: "{{otp_code}}" },
        {
          type: "text",
          body: "Didn't request this? You can safely ignore this email. Someone may have typed your address by mistake.",
        },
        footer({ note: "This is a security email about your account." }),
      ],
    },
  },
  {
    id: "event-invite",
    name: "Event invitation",
    category: "event",
    description: "Calm, elegant invitation with the key details and an RSVP button.",
    document: {
      name: "Event invitation",
      subject: "You're invited: {{event_name}}",
      preheader: "Join us on {{event_date}}. Seats are limited.",
      themeId: "forest",
      blocks: [
        { type: "header", brandName: "{{company_name}}" },
        {
          type: "hero",
          background: "tinted",
          eyebrow: "You're invited",
          heading: "{{event_name}}",
          subheading: "An evening of conversation, good food and fresh ideas with people who care about the same things you do.",
          button: { label: "Reserve your seat", url: "{{rsvp_url}}" },
          align: "center",
        },
        {
          type: "features",
          items: [
            { icon: "📅", title: "When", body: "{{event_date}}\n{{event_time}}" },
            { icon: "📍", title: "Where", body: "{{event_venue}}" },
            { icon: "🎟️", title: "Seats", body: "Limited to 60 guests" },
          ],
        },
        {
          type: "quote",
          text: "The best evening of the year. I left with three new friends and a notebook full of ideas.",
          author: "Last year's guest",
        },
        footer(),
      ],
    },
  },
];

export const getStarter = (id: string) => STARTERS.find((s) => s.id === id);

/** Friendly sample values used when previewing templates with ?sample=true. */
export const SAMPLE_DATA: Record<string, string> = {
  first_name: "Alex",
  company_name: "Lumio",
  company_address: "100 Market Street, San Francisco, CA 94105",
  month: "March",
  issue_number: "42",
  product_name: "Lumio 2.0",
  discount: "30%",
  coupon_code: "SPRING30",
  otp_code: "482913",
  event_name: "Lumio Summer Social",
  event_date: "Thursday, June 12",
  event_time: "6:30 PM – 9:30 PM",
  event_venue: "The Greenhouse, Portland",
};
