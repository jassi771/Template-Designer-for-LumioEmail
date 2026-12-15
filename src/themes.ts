import type { StyleOverrides, ThemeId } from "./schema.js";

export interface ThemeFont {
  /** CSS font-family stack; always ends in web-safe fallbacks for Outlook. */
  family: string;
  /** Optional web font stylesheet (Google Fonts). Clients that block it use the fallbacks. */
  href?: string;
}

export interface Theme {
  id: ThemeId;
  name: string;
  description: string;
  mood: string[];
  colors: {
    background: string; // page behind the card
    surface: string; // card / content background
    tinted: string; // soft accent panel
    text: string;
    muted: string;
    heading: string;
    primary: string;
    onPrimary: string; // text on primary
    secondary: string;
    onSecondary: string;
    border: string;
    footerText: string;
  };
  fonts: { heading: ThemeFont; body: ThemeFont };
  /** Corner radius in px for cards, images and buttons. */
  radius: { card: number; button: number; image: number };
  /** Base body size and heading scale. */
  type: { body: number; h1: number; h2: number; h3: number; lineHeight: number; headingWeight: number; letterSpacing: string };
  /** Hero and footer treatment. */
  layout: { cardShadow: boolean; headerAlign: "left" | "center"; uppercaseEyebrow: boolean };
}

const gf = (q: string) => `https://fonts.googleapis.com/css2?${q}&display=swap`;

export const THEMES: Record<ThemeId, Theme> = {
  aurora: {
    id: "aurora",
    name: "Aurora",
    description: "Crisp, modern SaaS look with an indigo-violet accent and generous whitespace.",
    mood: ["modern", "tech", "product", "onboarding"],
    colors: {
      background: "#f4f4fb",
      surface: "#ffffff",
      tinted: "#eef0ff",
      text: "#3f3f55",
      muted: "#7a7a92",
      heading: "#14142b",
      primary: "#5b4cf0",
      onPrimary: "#ffffff",
      secondary: "#14142b",
      onSecondary: "#ffffff",
      border: "#e6e6f2",
      footerText: "#8d8da6",
    },
    fonts: {
      heading: { family: "'Inter', 'Segoe UI', Helvetica, Arial, sans-serif", href: gf("family=Inter:wght@400;600;700;800") },
      body: { family: "'Inter', 'Segoe UI', Helvetica, Arial, sans-serif", href: gf("family=Inter:wght@400;600;700;800") },
    },
    radius: { card: 16, button: 10, image: 12 },
    type: { body: 16, h1: 34, h2: 24, h3: 18, lineHeight: 1.65, headingWeight: 800, letterSpacing: "-0.02em" },
    layout: { cardShadow: true, headerAlign: "left", uppercaseEyebrow: true },
  },
  editorial: {
    id: "editorial",
    name: "Editorial",
    description: "Magazine-style serif typography on warm paper. Made for newsletters and long reads.",
    mood: ["newsletter", "story", "premium", "publishing"],
    colors: {
      background: "#f3eee6",
      surface: "#fffdf9",
      tinted: "#f6efe3",
      text: "#3b352e",
      muted: "#857a6c",
      heading: "#1d1a16",
      primary: "#9a3412",
      onPrimary: "#fffdf9",
      secondary: "#1d1a16",
      onSecondary: "#fffdf9",
      border: "#e7ddcd",
      footerText: "#857a6c",
    },
    fonts: {
      heading: { family: "'Playfair Display', Georgia, 'Times New Roman', serif", href: gf("family=Playfair+Display:wght@600;700") },
      body: { family: "'Source Serif 4', Georgia, 'Times New Roman', serif", href: gf("family=Source+Serif+4:wght@400;600") },
    },
    radius: { card: 2, button: 2, image: 2 },
    type: { body: 17, h1: 38, h2: 26, h3: 19, lineHeight: 1.7, headingWeight: 700, letterSpacing: "-0.01em" },
    layout: { cardShadow: false, headerAlign: "center", uppercaseEyebrow: true },
  },
  midnight: {
    id: "midnight",
    name: "Midnight",
    description: "Dark, high-contrast design with a glowing teal accent. Great for launches and dev tools.",
    mood: ["dark", "launch", "developer", "bold"],
    colors: {
      background: "#07090f",
      surface: "#111522",
      tinted: "#161c2e",
      text: "#c3c9dc",
      muted: "#7d86a3",
      heading: "#f5f7ff",
      primary: "#2dd4bf",
      onPrimary: "#04201c",
      secondary: "#f5f7ff",
      onSecondary: "#07090f",
      border: "#232a40",
      footerText: "#6b7391",
    },
    fonts: {
      heading: { family: "'Space Grotesk', 'Segoe UI', Helvetica, Arial, sans-serif", href: gf("family=Space+Grotesk:wght@500;700") },
      body: { family: "'Inter', 'Segoe UI', Helvetica, Arial, sans-serif", href: gf("family=Inter:wght@400;600") },
    },
    radius: { card: 14, button: 8, image: 10 },
    type: { body: 16, h1: 36, h2: 24, h3: 18, lineHeight: 1.65, headingWeight: 700, letterSpacing: "-0.02em" },
    layout: { cardShadow: false, headerAlign: "left", uppercaseEyebrow: true },
  },
  sunset: {
    id: "sunset",
    name: "Sunset",
    description: "Warm coral and peach with friendly rounded shapes. Ideal for e-commerce and promotions.",
    mood: ["warm", "friendly", "ecommerce", "promo"],
    colors: {
      background: "#fff3ec",
      surface: "#ffffff",
      tinted: "#ffe8dc",
      text: "#4a3a35",
      muted: "#9a817a",
      heading: "#2b1a15",
      primary: "#f0583a",
      onPrimary: "#ffffff",
      secondary: "#2b1a15",
      onSecondary: "#ffffff",
      border: "#f6dfd5",
      footerText: "#a38a83",
    },
    fonts: {
      heading: { family: "'Poppins', 'Segoe UI', Helvetica, Arial, sans-serif", href: gf("family=Poppins:wght@500;700") },
      body: { family: "'Nunito Sans', 'Segoe UI', Helvetica, Arial, sans-serif", href: gf("family=Nunito+Sans:wght@400;700") },
    },
    radius: { card: 24, button: 999, image: 18 },
    type: { body: 16, h1: 34, h2: 24, h3: 18, lineHeight: 1.6, headingWeight: 700, letterSpacing: "-0.01em" },
    layout: { cardShadow: true, headerAlign: "center", uppercaseEyebrow: true },
  },
  minimal: {
    id: "minimal",
    name: "Minimal",
    description: "Monochrome, Swiss-style layout with sharp edges. Lets the content speak.",
    mood: ["clean", "corporate", "transactional", "neutral"],
    colors: {
      background: "#ffffff",
      surface: "#ffffff",
      tinted: "#f5f5f5",
      text: "#333333",
      muted: "#777777",
      heading: "#000000",
      primary: "#000000",
      onPrimary: "#ffffff",
      secondary: "#ffffff",
      onSecondary: "#000000",
      border: "#e5e5e5",
      footerText: "#8a8a8a",
    },
    fonts: {
      heading: { family: "'Helvetica Neue', Helvetica, Arial, sans-serif" },
      body: { family: "'Helvetica Neue', Helvetica, Arial, sans-serif" },
    },
    radius: { card: 0, button: 0, image: 0 },
    type: { body: 15, h1: 32, h2: 22, h3: 17, lineHeight: 1.6, headingWeight: 700, letterSpacing: "-0.01em" },
    layout: { cardShadow: false, headerAlign: "left", uppercaseEyebrow: true },
  },
  forest: {
    id: "forest",
    name: "Forest",
    description: "Calm sage and deep green with soft corners. Suits wellness, sustainability and community.",
    mood: ["calm", "natural", "wellness", "community"],
    colors: {
      background: "#eef2ea",
      surface: "#fbfcf8",
      tinted: "#e3ecdc",
      text: "#36443a",
      muted: "#748577",
      heading: "#16281c",
      primary: "#2f6b45",
      onPrimary: "#ffffff",
      secondary: "#d9a441",
      onSecondary: "#16281c",
      border: "#dbe4d4",
      footerText: "#7d8d80",
    },
    fonts: {
      heading: { family: "'DM Serif Display', Georgia, serif", href: gf("family=DM+Serif+Display") },
      body: { family: "'DM Sans', 'Segoe UI', Helvetica, Arial, sans-serif", href: gf("family=DM+Sans:wght@400;700") },
    },
    radius: { card: 18, button: 12, image: 14 },
    type: { body: 16, h1: 36, h2: 25, h3: 18, lineHeight: 1.65, headingWeight: 400, letterSpacing: "0" },
    layout: { cardShadow: false, headerAlign: "center", uppercaseEyebrow: true },
  },
};

export const listThemes = (): Theme[] => Object.values(THEMES);

const RADIUS_SCALE = { none: 0, small: 4, medium: 10, large: 20 } as const;

/** Picks a readable text colour (black or white) for a given background. */
export function contrastText(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.4 ? "#111111" : "#ffffff";
}

/** Mixes a hex colour with white (amount 0..1) to produce a soft tint. */
export function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Keeps only characters that are valid in a font name, then quotes it. */
function fontName(raw: string): string {
  const clean = raw.replace(/[^\w\s-]/g, "").trim().slice(0, 60);
  return `'${clean}'`;
}

/** Returns the theme with any per-template overrides applied. */
export function resolveTheme(id: ThemeId, style?: StyleOverrides): Theme {
  const base = THEMES[id];
  if (!style) return base;
  const t: Theme = structuredClone(base);
  if (style.primary) {
    t.colors.primary = style.primary;
    t.colors.onPrimary = contrastText(style.primary);
    // Re-derive the soft accent panel on light themes; dark themes keep their own.
    if (contrastText(t.colors.surface) !== "#ffffff") t.colors.tinted = tint(style.primary, 0.9);
  }
  if (style.background) t.colors.background = style.background;
  if (style.surface) t.colors.surface = style.surface;
  if (style.text) t.colors.text = style.text;
  if (style.heading) t.colors.heading = style.heading;
  if (style.headingFont) t.fonts.heading = { family: `${fontName(style.headingFont)}, Helvetica, Arial, sans-serif` };
  if (style.bodyFont) t.fonts.body = { family: `${fontName(style.bodyFont)}, Helvetica, Arial, sans-serif` };
  if (style.radius) {
    const r = RADIUS_SCALE[style.radius];
    t.radius = { card: r, button: r, image: r };
  }
  return t;
}
