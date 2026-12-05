import type {
  BrandIdentity,
  BrandPreset,
  CornerStyle,
  EmailLanguage,
  FontPreset,
} from '../types.ts';

export const DEFAULT_DARK_PALETTE = {
  color_dark_bg: '#0B0F17',
  color_dark_surface: '#141B26',
  color_dark_elevated: '#1E293B',
  color_dark_text: '#F8FAFC',
  color_dark_muted: '#CBD5E1',
  color_dark_border: '#2D3B4E',
} as const;

export const BRAND_PRESETS: readonly BrandPreset[] = [
  {
    id: 'artisan-warmth',
    name: 'Artisan Warmth',
    tagline: 'Roasteries, bakeries, crafts & hospitality',
    defaultFont: 'editorial-serif',
    palette: {
      color_primary: '#9A3412',
      color_secondary: '#FEF3C7',
      color_background: '#F5F2EB',
      color_surface: '#FFFFFF',
      color_text: '#1C1917',
      color_muted: '#57534E',
      border_radius: '8px',
      button_radius: '6px',
      ...DEFAULT_DARK_PALETTE,
    },
  },
  {
    id: 'modern-saas',
    name: 'Modern Advisory',
    tagline: 'Consultancies, B2B agencies & local tech',
    defaultFont: 'modern-sans',
    palette: {
      color_primary: '#1D4ED8',
      color_secondary: '#DBEAFE',
      color_background: '#F1F5F9',
      color_surface: '#FFFFFF',
      color_text: '#0F172A',
      color_muted: '#475569',
      border_radius: '12px',
      button_radius: '8px',
      ...DEFAULT_DARK_PALETTE,
    },
  },
  {
    id: 'botanical-wellness',
    name: 'Botanical Wellness',
    tagline: 'Clinics, studios, salons & organic grocers',
    defaultFont: 'warm-humanist',
    palette: {
      color_primary: '#166534',
      color_secondary: '#DCFCE7',
      color_background: '#F0F5F1',
      color_surface: '#FFFFFF',
      color_text: '#14261C',
      color_muted: '#4B6355',
      border_radius: '16px',
      button_radius: '999px',
      ...DEFAULT_DARK_PALETTE,
    },
  },
  {
    id: 'bold-retail',
    name: 'Bold Retail Sale',
    tagline: 'Boutiques, seasonal promos & flash offers',
    defaultFont: 'geometric-bold',
    palette: {
      color_primary: '#B91C1C',
      color_secondary: '#FEE2E2',
      color_background: '#F3F4F6',
      color_surface: '#FFFFFF',
      color_text: '#111827',
      color_muted: '#4B5563',
      border_radius: '6px',
      button_radius: '6px',
      ...DEFAULT_DARK_PALETTE,
    },
  },
  {
    id: 'luxury-atelier',
    name: 'Luxury Atelier',
    tagline: 'Architecture, design studios & fine goods',
    defaultFont: 'classic-trust',
    palette: {
      color_primary: '#18181B',
      color_secondary: '#F4F4F5',
      color_background: '#FAF9F6',
      color_surface: '#FFFFFF',
      color_text: '#18181B',
      color_muted: '#52525B',
      border_radius: '0px',
      button_radius: '0px',
      ...DEFAULT_DARK_PALETTE,
    },
  },
  {
    id: 'neighborhood-fresh',
    name: 'Neighborhood Fresh',
    tagline: 'Home care, community spaces & local services',
    defaultFont: 'clean-plex',
    palette: {
      color_primary: '#0F766E',
      color_secondary: '#CCFBF1',
      color_background: '#F5F5F4',
      color_surface: '#FFFFFF',
      color_text: '#132A28',
      color_muted: '#57534E',
      border_radius: '12px',
      button_radius: '10px',
      ...DEFAULT_DARK_PALETTE,
    },
  },
];

export const FONT_PRESETS: readonly FontPreset[] = [
  {
    id: 'modern-sans',
    name: 'Modern Sans',
    description: 'Inter with clean system sans fallback',
    font_heading:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    font_body:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    googleFontUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap',
  },
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    description: 'Playfair Display headings paired with crisp sans body',
    font_heading: "'Playfair Display', Georgia, 'Times New Roman', serif",
    font_body: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&display=swap',
  },
  {
    id: 'warm-humanist',
    name: 'Warm Humanist',
    description: 'Friendly DM Sans with Trebuchet & Verdana fallback',
    font_heading: "'DM Sans', 'Trebuchet MS', Verdana, Arial, sans-serif",
    font_body: "'DM Sans', 'Trebuchet MS', Verdana, Arial, sans-serif",
    googleFontUrl: 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&display=swap',
  },
  {
    id: 'classic-trust',
    name: 'Classic Trust',
    description: 'Merriweather & Georgia serif editorial authority',
    font_heading: "'Merriweather', Georgia, 'Times New Roman', serif",
    font_body: "Georgia, 'Times New Roman', serif",
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Merriweather:wght@400;700&display=swap',
  },
  {
    id: 'geometric-bold',
    name: 'Geometric Bold',
    description: 'Plus Jakarta Sans for punchy retail & promos',
    font_heading: "'Plus Jakarta Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    font_body: "'Plus Jakarta Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap',
  },
  {
    id: 'clean-plex',
    name: 'Clean Plex',
    description: 'IBM Plex Sans for structured schedules & digests',
    font_heading: "'IBM Plex Sans', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
    font_body: "'IBM Plex Sans', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
    googleFontUrl:
      'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&display=swap',
  },
];

export const CORNER_STYLES: readonly CornerStyle[] = [
  { id: 'sharp', label: 'Sharp', border_radius: '0px', button_radius: '0px' },
  { id: 'classic', label: 'Classic', border_radius: '8px', button_radius: '6px' },
  { id: 'modern', label: 'Modern', border_radius: '12px', button_radius: '8px' },
  { id: 'soft', label: 'Soft Pill', border_radius: '16px', button_radius: '999px' },
];

export const SUPPORTED_LANGUAGES: readonly { code: EmailLanguage; label: string }[] = [
  { code: 'en', label: 'English (en)' },
  { code: 'pt-BR', label: 'Portugues (pt-BR)' },
  { code: 'es', label: 'Espanol (es)' },
];

export const DEFAULT_BRAND_IDENTITY: BrandIdentity = {
  brand_name: 'Terra & Grao Roasters',
  brand_tagline: 'Small-batch specialty coffee roasted weekly',
  brand_website_url: 'https://example.com',
  brand_reply_email: 'hello@terragrao.example',
  brand_address: '214 Cedar Market St, Suite 4, Portland, OR 97205',
  unsubscribe_url: 'https://example.com/unsubscribe',
  preferences_url: 'https://example.com/email-preferences',
};

export function getBrandPreset(id?: string): BrandPreset {
  const match = BRAND_PRESETS.find((preset) => preset.id === id);
  const fallback = BRAND_PRESETS[0];
  if (!fallback) {
    throw new Error('BRAND_PRESETS is empty.');
  }
  return match ?? fallback;
}

export function getFontPreset(id?: string): FontPreset {
  const match = FONT_PRESETS.find((preset) => preset.id === id);
  const fallback = FONT_PRESETS[0];
  if (!fallback) {
    throw new Error('FONT_PRESETS is empty.');
  }
  return match ?? fallback;
}
