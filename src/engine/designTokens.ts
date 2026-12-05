import { DEFAULT_DARK_PALETTE, FONT_PRESETS } from '../data/presets.ts';
import type { BrandIdentity, BrandPalette, FontPreset, W3cDesignTokensFile } from '../types.ts';
import { pickDarkAccentColor } from './templateEngine.ts';

export const W3C_DTCG_SCHEMA_URL = 'https://tr.designtokens.org/format/';

/**
 * Export the current SMB brand kit in W3C Design Tokens Community Group (DTCG) JSON format.
 */
export function exportW3cDesignTokens(params: {
  brand: BrandIdentity;
  palette: BrandPalette;
  fontPreset: FontPreset;
}): W3cDesignTokensFile {
  const { brand, palette, fontPreset } = params;

  return {
    $schema: W3C_DTCG_SCHEMA_URL,
    $description: `W3C Design Tokens brand kit for ${brand.brand_name}`,
    brand: {
      name: { $type: 'string', $value: brand.brand_name },
      tagline: { $type: 'string', $value: brand.brand_tagline },
      websiteUrl: { $type: 'string', $value: brand.brand_website_url },
      replyEmail: { $type: 'string', $value: brand.brand_reply_email },
      address: { $type: 'string', $value: brand.brand_address },
      unsubscribeUrl: { $type: 'string', $value: brand.unsubscribe_url },
      preferencesUrl: { $type: 'string', $value: brand.preferences_url },
    },
    color: {
      light: {
        primary: { $type: 'color', $value: palette.color_primary },
        secondary: { $type: 'color', $value: palette.color_secondary },
        background: { $type: 'color', $value: palette.color_background },
        surface: { $type: 'color', $value: palette.color_surface },
        text: { $type: 'color', $value: palette.color_text },
        muted: { $type: 'color', $value: palette.color_muted },
      },
      dark: {
        background: { $type: 'color', $value: palette.color_dark_bg },
        surface: { $type: 'color', $value: palette.color_dark_surface },
        elevated: { $type: 'color', $value: palette.color_dark_elevated },
        text: { $type: 'color', $value: palette.color_dark_text },
        muted: { $type: 'color', $value: palette.color_dark_muted },
        border: { $type: 'color', $value: palette.color_dark_border },
        accent: {
          $type: 'color',
          $value:
            palette.color_dark_accent ??
            pickDarkAccentColor(palette.color_primary, palette.color_dark_elevated),
        },
      },
    },
    typography: {
      presetId: { $type: 'string', $value: fontPreset.id },
      heading: { $type: 'fontFamily', $value: fontPreset.font_heading },
      body: { $type: 'fontFamily', $value: fontPreset.font_body },
    },
    radius: {
      card: { $type: 'dimension', $value: palette.border_radius },
      button: { $type: 'dimension', $value: palette.button_radius },
    },
  };
}

function readTokenValue(node: unknown): string | undefined {
  if (!node || typeof node !== 'object') return undefined;
  const record = node as Record<string, unknown>;
  return typeof record.$value === 'string' ? record.$value : undefined;
}

export interface ImportedBrandKit {
  brand: Partial<BrandIdentity>;
  palette: Partial<BrandPalette>;
  fontPresetId?: string;
}

/**
 * Parse and validate a W3C DTCG `*.tokens.json` brand kit back into Studio/CLI state.
 */
export function importW3cDesignTokens(jsonString: string): ImportedBrandKit {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('Invalid JSON: could not parse W3C Design Tokens file.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid Design Tokens structure: expected a JSON object.');
  }

  const root = parsed as Record<string, unknown>;
  const brandSection = (root.brand ?? {}) as Record<string, unknown>;
  const colorSection = (root.color ?? {}) as Record<string, unknown>;
  const lightSection = (colorSection.light ?? {}) as Record<string, unknown>;
  const darkSection = (colorSection.dark ?? {}) as Record<string, unknown>;
  const typographySection = (root.typography ?? {}) as Record<string, unknown>;
  const radiusSection = (root.radius ?? {}) as Record<string, unknown>;

  const brand: Partial<BrandIdentity> = {};
  const setBrand = (key: keyof BrandIdentity, raw?: string) => {
    if (raw !== undefined) brand[key] = raw;
  };
  setBrand('brand_name', readTokenValue(brandSection.name));
  setBrand('brand_tagline', readTokenValue(brandSection.tagline));
  setBrand('brand_website_url', readTokenValue(brandSection.websiteUrl));
  setBrand('brand_reply_email', readTokenValue(brandSection.replyEmail));
  setBrand('brand_address', readTokenValue(brandSection.address));
  setBrand('unsubscribe_url', readTokenValue(brandSection.unsubscribeUrl));
  setBrand('preferences_url', readTokenValue(brandSection.preferencesUrl));

  const palette: Partial<BrandPalette> = {
    color_dark_bg: readTokenValue(darkSection.background) ?? DEFAULT_DARK_PALETTE.color_dark_bg,
    color_dark_surface:
      readTokenValue(darkSection.surface) ?? DEFAULT_DARK_PALETTE.color_dark_surface,
    color_dark_elevated:
      readTokenValue(darkSection.elevated) ?? DEFAULT_DARK_PALETTE.color_dark_elevated,
    color_dark_text: readTokenValue(darkSection.text) ?? DEFAULT_DARK_PALETTE.color_dark_text,
    color_dark_muted: readTokenValue(darkSection.muted) ?? DEFAULT_DARK_PALETTE.color_dark_muted,
    color_dark_border: readTokenValue(darkSection.border) ?? DEFAULT_DARK_PALETTE.color_dark_border,
    ...(readTokenValue(darkSection.accent)
      ? { color_dark_accent: readTokenValue(darkSection.accent) }
      : {}),
  };

  const primary = readTokenValue(lightSection.primary);
  const secondary = readTokenValue(lightSection.secondary);
  const background = readTokenValue(lightSection.background);
  const surface = readTokenValue(lightSection.surface);
  const text = readTokenValue(lightSection.text);
  const muted = readTokenValue(lightSection.muted);
  const cardRadius = readTokenValue(radiusSection.card);
  const buttonRadius = readTokenValue(radiusSection.button);

  if (primary) palette.color_primary = primary;
  if (secondary) palette.color_secondary = secondary;
  if (background) palette.color_background = background;
  if (surface) palette.color_surface = surface;
  if (text) palette.color_text = text;
  if (muted) palette.color_muted = muted;
  if (cardRadius) palette.border_radius = cardRadius;
  if (buttonRadius) palette.button_radius = buttonRadius;

  const rawFontId = readTokenValue(typographySection.presetId);
  const matchedFont = FONT_PRESETS.find((f) => f.id === rawFontId);

  if (Object.keys(brand).length === 0 && !primary && !rawFontId) {
    throw new Error(
      'Design Tokens file did not contain recognized brand, color, or typography keys.'
    );
  }

  return {
    brand,
    palette,
    fontPresetId: matchedFont?.id,
  };
}
