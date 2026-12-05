import { DEFAULT_DARK_PALETTE } from '../data/presets.ts';
import type {
  AuditCheck,
  BrandIdentity,
  BrandPalette,
  CompiledEmailResult,
  CompileEmailInput,
  EmailAuditReport,
  EmailLanguage,
  EspFormat,
  FontPreset,
  GmailAnnotationType,
  ResolvedBrandPalette,
  TemplateFieldSchema,
} from '../types.ts';

const TOKEN_PATTERN = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const LENGTH_PATTERN = /^\d{1,4}(?:px|%)$/;

const STYLE_KEYS = new Set([
  'color_primary',
  'color_primary_text',
  'color_secondary',
  'color_background',
  'color_surface',
  'color_text',
  'color_muted',
  'border_radius',
  'button_radius',
  'color_dark_bg',
  'color_dark_surface',
  'color_dark_elevated',
  'color_dark_text',
  'color_dark_muted',
  'color_dark_border',
  'color_dark_accent',
  'color_dark_cta_bg',
  'color_dark_cta_text',
]);

const RAW_HEAD_KEYS = new Set([
  'font_heading',
  'font_body',
  'font_import_tag',
  'structured_data_tag',
]);

const BRAND_KEYS = new Set([
  'brand_name',
  'brand_tagline',
  'brand_monogram',
  'brand_website_url',
  'brand_reply_email',
  'brand_address',
  'lang',
]);

const ESP_DYNAMIC_DEFAULT_KEYS = new Set(['first_name', 'unsubscribe_url', 'preferences_url']);

const MAILCHIMP_TAG_MAP: Record<string, string> = {
  first_name: '*|FNAME|*',
  unsubscribe_url: '*|UNSUB|*',
  preferences_url: '*|UPDATE_PROFILE|*',
};

const BREVO_TAG_MAP: Record<string, string> = {
  first_name: '{{ contact.FIRSTNAME }}',
  unsubscribe_url: '{{ unsubscribe }}',
  preferences_url: '{{ update_profile }}',
};

function expandHex(hex?: string): string | null {
  if (typeof hex !== 'string') return null;
  const trimmed = hex.trim();
  if (!HEX_COLOR_PATTERN.test(trimmed)) return null;
  if (trimmed.length === 4) {
    const r = trimmed[1] ?? '0';
    const g = trimmed[2] ?? '0';
    const b = trimmed[3] ?? '0';
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

function relativeLuminance(hex: string): number {
  const normalized = expandHex(hex);
  if (!normalized) return 0;
  const r = Number.parseInt(normalized.slice(1, 3), 16) / 255;
  const g = Number.parseInt(normalized.slice(3, 5), 16) / 255;
  const b = Number.parseInt(normalized.slice(5, 7), 16) / 255;

  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Compute WCAG 2.2 contrast ratio between two hex colors (1.0 to 21.0).
 */
export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Pick WCAG-readable foreground text (#FFFFFF or #111827) for any background hex.
 */
export function pickReadableTextColor(bgHex: string): string {
  const whiteRatio = contrastRatio(bgHex, '#FFFFFF');
  if (whiteRatio >= 4.5) return '#FFFFFF';
  const darkRatio = contrastRatio(bgHex, '#111827');
  return darkRatio >= whiteRatio ? '#111827' : '#FFFFFF';
}

function mixHexWithWhite(hex: string, ratio: number): string {
  const normalized = expandHex(hex) ?? '#1D4ED8';
  const r = Math.round(Number.parseInt(normalized.slice(1, 3), 16) * (1 - ratio) + 255 * ratio);
  const g = Math.round(Number.parseInt(normalized.slice(3, 5), 16) * (1 - ratio) + 255 * ratio);
  const b = Math.round(Number.parseInt(normalized.slice(5, 7), 16) * (1 - ratio) + 255 * ratio);
  const toHex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Derive a WCAG 2.2 AA (>= 4.8:1) dark-mode accent text color from any brand primary color.
 */
export function pickDarkAccentColor(primaryHex: string, darkElevatedHex: string): string {
  const normalizedPrimary = expandHex(primaryHex) ?? '#1D4ED8';
  const normalizedBg = expandHex(darkElevatedHex) ?? DEFAULT_DARK_PALETTE.color_dark_elevated;
  if (contrastRatio(normalizedPrimary, normalizedBg) >= 4.8) {
    return normalizedPrimary;
  }
  for (let step = 2; step <= 100; step += 2) {
    const candidate = mixHexWithWhite(normalizedPrimary, step / 100);
    if (contrastRatio(candidate, normalizedBg) >= 4.8) {
      return candidate;
    }
  }
  return '#F8FAFC';
}

/**
 * Derive dark-mode CTA colors so near-black brand buttons invert cleanly against dark cards.
 */
export function pickDarkCtaColors(
  primaryHex: string,
  primaryTextHex: string,
  darkSurfaceHex: string
): { bg: string; text: string } {
  const normalizedPrimary = expandHex(primaryHex) ?? '#1D4ED8';
  const normalizedText = expandHex(primaryTextHex) ?? pickReadableTextColor(normalizedPrimary);
  const normalizedDarkSurface =
    expandHex(darkSurfaceHex) ?? DEFAULT_DARK_PALETTE.color_dark_surface;

  if (contrastRatio(normalizedPrimary, normalizedDarkSurface) >= 2.2) {
    return { bg: normalizedPrimary, text: normalizedText };
  }
  return { bg: '#F8FAFC', text: '#111827' };
}

/**
 * Compute a crisp 1-2 character monogram from a business name.
 */
export function computeBrandMonogram(brandName?: string): string {
  const cleaned = String(brandName ?? '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  if (!cleaned) return 'MB';
  const words = cleaned.split(/\s+/).filter(Boolean);
  const first = words[0] ?? 'MB';
  const second = words[1];
  if (!second) {
    return first.slice(0, 2).toUpperCase();
  }
  return `${first[0] ?? 'M'}${second[0] ?? 'B'}`.toUpperCase();
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeUrl(url: unknown): string {
  const raw = String(url ?? '').trim();
  if (!raw) return '#';
  if (/^(\*\|[A-Z0-9_]+\|\*|\{\{[^}]+\}\})$/.test(raw)) {
    return raw;
  }
  const lower = raw.toLowerCase().replace(/\s+/g, '');
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return '#';
  }
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(raw)) {
    return raw.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  }
  return '#';
}

function sanitizeFontStack(stack?: string): string {
  const cleaned = String(stack || 'Helvetica, Arial, sans-serif')
    .replace(/"/g, "'")
    .replace(/[;<>]/g, '')
    .trim();
  return cleaned || 'Helvetica, Arial, sans-serif';
}

function sanitizeColor(hex: string | undefined, fallback: string): string {
  return expandHex(hex) ?? fallback;
}

function sanitizeLength(value: string | undefined, fallback: string): string {
  const trimmed = String(value ?? '').trim();
  return LENGTH_PATTERN.test(trimmed) ? trimmed : fallback;
}

function sanitizeLanguage(lang?: EmailLanguage | string): EmailLanguage {
  if (lang === 'pt-BR' || lang === 'es' || lang === 'en') {
    return lang;
  }
  return 'en';
}

/**
 * Extract unique {{token_name}} identifiers in order of appearance.
 * Immune to single-brace CSS rules like `{ display: block !important; }`.
 */
export function extractTokens(templateHtml: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const source = String(templateHtml ?? '');
  TOKEN_PATTERN.lastIndex = 0;
  for (let match = TOKEN_PATTERN.exec(source); match !== null; match = TOKEN_PATTERN.exec(source)) {
    const key = match[1];
    if (key && !seen.has(key)) {
      seen.add(key);
      found.push(key);
    }
  }
  return found;
}

/**
 * Convert legacy single-brace `{token_name}` placeholders into `{{token_name}}`
 * while preserving `<style>` and `<script>` blocks completely untouched.
 */
export function upgradeLegacyPlaceholders(rawHtml: string): string {
  const source = String(rawHtml ?? '');
  const preservedBlocks: string[] = [];
  const masked = source.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, (block) => {
    const marker = `__PRESERVED_BLOCK_${preservedBlocks.length}__`;
    preservedBlocks.push(block);
    return marker;
  });

  const upgraded = masked.replace(/(?<!\{)\{([a-zA-Z_][a-zA-Z0-9_]*)\}(?!\})/g, '{{$1}}');

  return upgraded.replace(
    /__PRESERVED_BLOCK_(\d+)__/g,
    (_, index) => preservedBlocks[Number(index)] ?? ''
  );
}

function formatEspMergeTag(tokenKey: string, espFormat: EspFormat): string | null {
  if (espFormat === 'handlebars') {
    return `{{${tokenKey}}}`;
  }
  if (espFormat === 'mailchimp') {
    return MAILCHIMP_TAG_MAP[tokenKey] ?? `*|${tokenKey.toUpperCase()}|*`;
  }
  if (espFormat === 'brevo') {
    return BREVO_TAG_MAP[tokenKey] ?? `{{ params.${tokenKey} }}`;
  }
  return null;
}

function buildFontImportTag(fontPreset: Partial<FontPreset>, includeWebFonts: boolean): string {
  if (!includeWebFonts) return '';
  const url = typeof fontPreset.googleFontUrl === 'string' ? fontPreset.googleFontUrl.trim() : '';
  if (!url || !/^https:\/\/fonts\.googleapis\.com\//i.test(url)) return '';
  return `<!--[if !mso]><!--><link href="${url.replace(/&/g, '&amp;')}" rel="stylesheet" type="text/css" /><!--<![endif]-->`;
}

/**
 * Emit optional Gmail Promotions Tab / Structured Data JSON-LD annotation (<script type="application/ld+json">).
 */
export function buildGmailStructuredDataTag(params: {
  annotationType?: GmailAnnotationType;
  brand: BrandIdentity;
  message: Record<string, string>;
  enabled?: boolean;
}): string {
  const { annotationType = 'none', brand, message, enabled = false } = params;
  if (!enabled || annotationType === 'none') return '';

  const safeJson = (payload: unknown) =>
    JSON.stringify(payload, null, 2).replace(/<\/script/gi, '<\\/script');

  if (annotationType === 'promotion') {
    const discountCode =
      message.coupon_code || message.offer_code || message.comeback_code || undefined;
    const description =
      message.discount_badge ||
      message.comeback_offer ||
      message.early_bird_perk ||
      message.offer_detail ||
      message.headline ||
      'Special offer';
    const graph: Record<string, unknown>[] = [
      {
        '@context': 'https://schema.org/',
        '@type': 'Organization',
        name: brand.brand_name,
        url: sanitizeUrl(brand.brand_website_url),
      },
      {
        '@context': 'https://schema.org/',
        '@type': 'DiscountOffer',
        description,
        ...(discountCode ? { discountCode } : {}),
      },
    ];
    return `<script type="application/ld+json">\n${safeJson(graph)}\n</script>`;
  }

  if (annotationType === 'reservation') {
    const payload = {
      '@context': 'https://schema.org/',
      '@type': 'Event',
      name: message.headline || message.appt_service || `${brand.brand_name} Session`,
      organizer: {
        '@type': 'Organization',
        name: brand.brand_name,
        url: sanitizeUrl(brand.brand_website_url),
      },
      location: {
        '@type': 'Place',
        name: message.event_location || message.appt_location || brand.brand_address,
      },
      description: message.preheader || message.body_intro || brand.brand_tagline,
    };
    return `<script type="application/ld+json">\n${safeJson(payload)}\n</script>`;
  }

  return '';
}

/**
 * Render a deterministic Studio iframe preview copy for Light OR Dark email client mode,
 * completely isolated from the visitor's OS prefers-color-scheme and without mutating exported HTML.
 */
export function renderEmailPreviewHtml(
  compiledHtml: string,
  palette: ResolvedBrandPalette,
  mode: 'light' | 'dark'
): string {
  const baseTag = '<base target="_blank" rel="noopener noreferrer" />';

  if (mode === 'light') {
    let preview = String(compiledHtml ?? '')
      .replace(
        /@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi,
        '@media (prefers-color-scheme: __studio_disabled__)'
      )
      .replace(
        /(<meta[^>]*name=["'](?:supported-)?color-scheme["'][^>]*content=["'])light dark(["'])/gi,
        '$1light$2'
      );

    const lightOverride = `${baseTag}\n<style data-studio-preview="light">:root, html, body { color-scheme: light !important; }</style>`;
    if (/<\/head>/i.test(preview)) {
      preview = preview.replace(/<\/head>/i, `${lightOverride}\n</head>`);
    } else {
      preview = `${lightOverride}\n${preview}`;
    }
    return preview;
  }

  const darkOverride = `${baseTag}\n<style data-studio-preview="dark">
    :root, html, body { color-scheme: dark !important; }
    html, body, .dm-bg { background-color: ${palette.color_dark_bg} !important; }
    .dm-surface { background-color: ${palette.color_dark_surface} !important; border-color: ${palette.color_dark_border} !important; }
    .dm-elevated { background-color: ${palette.color_dark_elevated} !important; border-color: ${palette.color_dark_border} !important; }
    .dm-text { color: ${palette.color_dark_text} !important; }
    .dm-muted { color: ${palette.color_dark_muted} !important; }
    .dm-divider { border-color: ${palette.color_dark_border} !important; }
    .dm-accent { color: ${palette.color_dark_accent} !important; }
    .dm-border-accent { border-color: ${palette.color_dark_accent} !important; }
    .dm-cta { background-color: ${palette.color_dark_cta_bg} !important; color: ${palette.color_dark_cta_text} !important; }
  </style>`;

  const source = String(compiledHtml ?? '');
  if (/<\/head>/i.test(source)) {
    return source.replace(/<\/head>/i, `${darkOverride}\n</head>`);
  }
  return `${darkOverride}\n${source}`;
}

/**
 * Backward-compatible alias for forced dark-mode preview rendering.
 */
export function applyForcedDarkModePreview(
  compiledHtml: string,
  palette: ResolvedBrandPalette
): string {
  return renderEmailPreviewHtml(compiledHtml, palette, 'dark');
}

/**
 * Preview helper: neutralizes external image sources so marketers can inspect blocked-image rendering.
 */
export function simulateBlockedImages(compiledHtml: string): string {
  return String(compiledHtml ?? '').replace(
    /<img\b([^>]*?)\bsrc="([^"]+)"([^>]*)>/gi,
    '<img$1src="" data-blocked-src="$2"$3>'
  );
}

/**
 * Convert compiled HTML email to a clean, readable plain-text multipart/alternative fallback.
 */
export function toPlainText(compiledHtml: string): string {
  let text = String(compiledHtml ?? '');

  text = text.replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '');
  text = text.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  text = text.replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '');
  text = text.replace(/<!--[\s\S]*?-->/g, '');
  text = text.replace(/<div[^>]*data-preheader="true"[^>]*>[\s\S]*?<\/div>/gi, '');

  text = text.replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, inner) => {
    const label = String(inner)
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const cleanHref = String(href).replace(/&amp;/g, '&').trim();
    if (!label) return cleanHref;
    if (!cleanHref || cleanHref === '#' || cleanHref === label) return label;
    return `${label} (${cleanHref})`;
  });

  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/(p|div|tr|h1|h2|h3|h4|li|table)>/gi, '\n');
  text = text.replace(/<li\b[^>]*>/gi, '- ');
  text = text.replace(/<[^>]+>/g, '');

  text = text
    .replace(/&zwnj;/gi, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&middot;/gi, '·')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&rarr;/gi, '->')
    .replace(/&#9733;/gi, '*')
    .replace(/&#10003;/gi, '[x]')
    .replace(/&#8226;/gi, '-');

  const lines = text.split('\n').map((line) => line.replace(/[ \t]+/g, ' ').trim());

  const collapsed: string[] = [];
  let blankCount = 0;
  for (const line of lines) {
    if (!line) {
      blankCount += 1;
      if (blankCount <= 1 && collapsed.length > 0) {
        collapsed.push('');
      }
    } else {
      blankCount = 0;
      collapsed.push(line);
    }
  }
  return `${collapsed.join('\n').trim()}\n`;
}

/**
 * 12-Point 2026/2027 Email Deliverability, Dark Mode, MSO & EAA/WCAG 2.2 Accessibility Audit.
 */
export function auditEmailHtml(
  compiledHtml: string,
  palette: Partial<BrandPalette> = {}
): EmailAuditReport {
  const html = String(compiledHtml ?? '');
  const byteSize = new TextEncoder().encode(html).length;
  const kbSize = Number((byteSize / 1024).toFixed(1));

  const primaryBg = sanitizeColor(palette.color_primary, '#1D4ED8');
  const primaryText = palette.color_primary_text
    ? sanitizeColor(palette.color_primary_text, pickReadableTextColor(primaryBg))
    : pickReadableTextColor(primaryBg);
  const surfaceBg = sanitizeColor(palette.color_surface, '#FFFFFF');
  const bodyText = sanitizeColor(palette.color_text, '#111827');
  const darkSurfaceBg = sanitizeColor(
    palette.color_dark_surface,
    DEFAULT_DARK_PALETTE.color_dark_surface
  );
  const darkElevatedBg = sanitizeColor(
    palette.color_dark_elevated,
    DEFAULT_DARK_PALETTE.color_dark_elevated
  );
  const darkBodyText = sanitizeColor(palette.color_dark_text, DEFAULT_DARK_PALETTE.color_dark_text);
  const darkAccent = palette.color_dark_accent
    ? sanitizeColor(palette.color_dark_accent, pickDarkAccentColor(primaryBg, darkElevatedBg))
    : pickDarkAccentColor(primaryBg, darkElevatedBg);

  const ctaContrastValue = contrastRatio(primaryBg, primaryText);
  const bodyContrastValue = contrastRatio(surfaceBg, bodyText);
  const darkBodyContrastValue = contrastRatio(darkSurfaceBg, darkBodyText);
  const darkAccentContrastValue = contrastRatio(darkElevatedBg, darkAccent);

  const hasDarkMeta =
    /<meta[^>]*name=["']color-scheme["'][^>]*content=["']light dark["']/i.test(html) &&
    /@media\s*\(\s*prefers-color-scheme:\s*dark\s*\)/i.test(html);

  const hasDoctype = /<!DOCTYPE\s+html>/i.test(html);
  const hasLangAttr = /<html\b[^>]*\blang=["'][a-zA-Z-]+["']/i.test(html);
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const hasTitle = Boolean(titleMatch?.[1] && titleMatch[1].trim().length > 0);

  const preheaderMatch = html.match(/data-preheader="true"[^>]*>([\s\S]*?)<\/div>/i);
  const preheaderClean = preheaderMatch?.[1]
    ? preheaderMatch[1].replace(/&zwnj;|&nbsp;|&#847;|\s+/gi, '')
    : '';
  const hasPreheader = preheaderClean.length > 0;

  const tables = html.match(/<table\b[^>]*>/gi) ?? [];
  const allTablesPresentation =
    tables.length > 0 && tables.every((tag) => /\brole\s*=\s*["']presentation["']/i.test(tag));

  const hasMsoSupport =
    /xmlns:v=["']urn:schemas-microsoft-com:vml["']/i.test(html) &&
    /PixelsPerInch/i.test(html) &&
    /v:roundrect/i.test(html);

  const images = html.match(/<img\b[^>]*>/gi) ?? [];
  const allImagesHaveAlt = images.every((tag) => /\balt\s*=\s*["'][^"']*["']/i.test(tag));

  // Distinguish executable <script> (forbidden) from valid Gmail <script type="application/ld+json">
  const scriptMatches = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi));
  let hasExecutableScript = false;
  let invalidJsonLd = false;
  for (const match of scriptMatches) {
    const attrs = match[1] ?? '';
    const body = match[2] ?? '';
    if (!/\btype\s*=\s*["']application\/ld\+json["']/i.test(attrs)) {
      hasExecutableScript = true;
    } else {
      try {
        JSON.parse(body.trim());
      } catch {
        invalidJsonLd = true;
      }
    }
  }
  const hasUnsupportedInlineCss = /style="[^"]*(?:display\s*:\s*grid|position\s*:\s*fixed)/i.test(
    html
  );
  const clientSafeCode = !hasExecutableScript && !invalidJsonLd && !hasUnsupportedInlineCss;

  const hasUnsubscribe = /unsubscribe|\*\|UNSUB\|\*|\{\{\s*unsubscribe\s*\}\}/i.test(html);

  const checks: AuditCheck[] = [
    {
      id: 'gmail-size',
      label: 'Gmail 102 KB Clipping Budget',
      passed: byteSize < 102 * 1024,
      detail: `${kbSize} KB / 102 KB`,
    },
    {
      id: 'cta-contrast',
      label: 'CTA Button WCAG 2.2 AA Contrast',
      passed: ctaContrastValue >= 4.5,
      detail: `${ctaContrastValue}:1 (${primaryText} on ${primaryBg})`,
    },
    {
      id: 'body-contrast',
      label: 'Light Mode Body Contrast',
      passed: bodyContrastValue >= 4.5,
      detail: `${bodyContrastValue}:1 (${bodyText} on ${surfaceBg})`,
    },
    {
      id: 'dark-contrast',
      label: 'Dark Mode Text & Accent Contrast',
      passed: darkBodyContrastValue >= 4.5 && darkAccentContrastValue >= 4.5,
      detail: `Body ${darkBodyContrastValue}:1 · Accent ${darkAccentContrastValue}:1 (${darkAccent})`,
    },
    {
      id: 'dark-mode-meta',
      label: 'Email Client Dark Mode Support',
      passed: hasDarkMeta,
      detail: hasDarkMeta
        ? 'color-scheme meta + prefers-color-scheme CSS'
        : 'Missing dark-mode metadata or CSS rules',
    },
    {
      id: 'eaa-lang-title',
      label: 'EAA / WCAG 2.2 DOCTYPE, lang & title',
      passed: hasDoctype && hasLangAttr && hasTitle,
      detail:
        hasDoctype && hasLangAttr && hasTitle
          ? 'Valid DOCTYPE, lang attribute & <title>'
          : 'Missing DOCTYPE, lang, or <title>',
    },
    {
      id: 'preheader',
      label: 'Inbox Preheader Snippet',
      passed: hasPreheader,
      detail: hasPreheader ? 'Hidden preheader + spacer present' : 'Missing preheader text',
    },
    {
      id: 'presentation-tables',
      label: 'Accessible Layout Tables',
      passed: allTablesPresentation,
      detail: `${tables.length} tables with role="presentation"`,
    },
    {
      id: 'mso-hybrid',
      label: 'Hybrid Outlook MSO VML + WebView2',
      passed: hasMsoSupport,
      detail: hasMsoSupport
        ? 'VML roundrect CTA + Office DPI XML active'
        : 'Missing MSO VML namespaces or roundrect CTA',
    },
    {
      id: 'images-alt',
      label: 'Image Alt-Text Coverage',
      passed: allImagesHaveAlt,
      detail:
        images.length === 0
          ? 'Self-contained typographic graphics (no fragile images)'
          : `${images.length} images with alt text`,
    },
    {
      id: 'client-safe-code',
      label: 'No Executable JS or Unsupported CSS',
      passed: clientSafeCode,
      detail: clientSafeCode
        ? scriptMatches.length > 0
          ? 'Valid JSON-LD only; zero JS/grid/fixed CSS'
          : 'Zero <script>, CSS grid, or fixed positioning'
        : 'Executable <script>, invalid JSON-LD, or unsupported CSS found',
    },
    {
      id: 'rfc8058-unsubscribe',
      label: 'CAN-SPAM / LGPD / RFC 8058 Footer',
      passed: hasUnsubscribe,
      detail: hasUnsubscribe ? 'Unsubscribe link present in footer' : 'Missing unsubscribe link',
    },
  ];

  const score = checks.filter((check) => check.passed).length;

  return {
    score,
    maxScore: checks.length,
    byteSize,
    kbSize,
    gmailSafe: byteSize < 102 * 1024,
    ctaContrast: ctaContrastValue,
    bodyContrast: bodyContrastValue,
    darkBodyContrast: darkBodyContrastValue,
    darkAccentContrast: darkAccentContrastValue,
    checks,
  };
}

/**
 * Compile an HTML email template with Brand Identity, Light+Dark Palette, Typography, and Copy.
 */
export function compileEmail({
  templateHtml,
  brand = {},
  palette = {},
  fontPreset = {},
  message = {},
  fieldSchemas = [],
  options = {},
}: CompileEmailInput): CompiledEmailResult {
  const espFormat: EspFormat = options.espFormat ?? 'static';
  const includeWebFonts = options.includeWebFonts !== false;
  const includeGmailAnnotations = options.includeGmailAnnotations === true;
  const lang = sanitizeLanguage(options.lang);
  const espDynamicKeys = new Set(options.espDynamicKeys ?? ESP_DYNAMIC_DEFAULT_KEYS);

  const schemaByKey = new Map<string, TemplateFieldSchema>();
  for (const field of fieldSchemas) {
    schemaByKey.set(field.key, field);
  }

  const resolvedPrimary = sanitizeColor(palette.color_primary, '#1D4ED8');
  const resolvedPrimaryText = palette.color_primary_text
    ? sanitizeColor(palette.color_primary_text, pickReadableTextColor(resolvedPrimary))
    : pickReadableTextColor(resolvedPrimary);

  const resolvedDarkBg = sanitizeColor(palette.color_dark_bg, DEFAULT_DARK_PALETTE.color_dark_bg);
  const resolvedDarkSurface = sanitizeColor(
    palette.color_dark_surface,
    DEFAULT_DARK_PALETTE.color_dark_surface
  );
  const resolvedDarkElevated = sanitizeColor(
    palette.color_dark_elevated,
    DEFAULT_DARK_PALETTE.color_dark_elevated
  );
  const candidateDarkAccent = palette.color_dark_accent
    ? sanitizeColor(
        palette.color_dark_accent,
        pickDarkAccentColor(resolvedPrimary, resolvedDarkElevated)
      )
    : undefined;
  const resolvedDarkAccent =
    candidateDarkAccent && contrastRatio(candidateDarkAccent, resolvedDarkElevated) >= 4.5
      ? candidateDarkAccent
      : pickDarkAccentColor(resolvedPrimary, resolvedDarkElevated);
  const resolvedDarkCta = pickDarkCtaColors(
    resolvedPrimary,
    resolvedPrimaryText,
    resolvedDarkSurface
  );

  const resolvedPalette: ResolvedBrandPalette = {
    color_primary: resolvedPrimary,
    color_primary_text: resolvedPrimaryText,
    color_secondary: sanitizeColor(palette.color_secondary, '#DBEAFE'),
    color_background: sanitizeColor(palette.color_background, '#F1F5F9'),
    color_surface: sanitizeColor(palette.color_surface, '#FFFFFF'),
    color_text: sanitizeColor(palette.color_text, '#0F172A'),
    color_muted: sanitizeColor(palette.color_muted, '#475569'),
    border_radius: sanitizeLength(palette.border_radius, '12px'),
    button_radius: sanitizeLength(palette.button_radius, '8px'),
    color_dark_bg: resolvedDarkBg,
    color_dark_surface: resolvedDarkSurface,
    color_dark_elevated: resolvedDarkElevated,
    color_dark_text: sanitizeColor(palette.color_dark_text, DEFAULT_DARK_PALETTE.color_dark_text),
    color_dark_muted: sanitizeColor(
      palette.color_dark_muted,
      DEFAULT_DARK_PALETTE.color_dark_muted
    ),
    color_dark_border: sanitizeColor(
      palette.color_dark_border,
      DEFAULT_DARK_PALETTE.color_dark_border
    ),
    color_dark_accent: resolvedDarkAccent,
    color_dark_cta_bg: sanitizeColor(palette.color_dark_cta_bg, resolvedDarkCta.bg),
    color_dark_cta_text: sanitizeColor(palette.color_dark_cta_text, resolvedDarkCta.text),
  };

  const resolvedBrand: BrandIdentity = {
    brand_name: brand.brand_name ?? 'Your Business',
    brand_tagline: brand.brand_tagline ?? '',
    brand_monogram: brand.brand_monogram || computeBrandMonogram(brand.brand_name),
    brand_website_url: brand.brand_website_url ?? 'https://example.com',
    brand_reply_email: brand.brand_reply_email ?? 'hello@example.com',
    brand_address: brand.brand_address ?? '',
    unsubscribe_url: brand.unsubscribe_url ?? 'https://example.com/unsubscribe',
    preferences_url: brand.preferences_url ?? 'https://example.com/preferences',
  };

  const resolvedHeadTokens = {
    lang,
    font_heading: sanitizeFontStack(fontPreset.font_heading),
    font_body: sanitizeFontStack(fontPreset.font_body),
    font_import_tag: buildFontImportTag(fontPreset, includeWebFonts),
    structured_data_tag: buildGmailStructuredDataTag({
      annotationType: options.templateMeta?.gmailAnnotationType ?? 'none',
      brand: resolvedBrand,
      message,
      enabled: includeGmailAnnotations,
    }),
  };

  const combinedRaw: Record<string, string | undefined> = {
    ...resolvedBrand,
    ...resolvedPalette,
    ...resolvedHeadTokens,
    ...message,
  };

  const unresolvedSet = new Set<string>();

  const compiledBaseHtml = String(templateHtml ?? '').replace(
    TOKEN_PATTERN,
    (fullMatch, key: string) => {
      if (
        espFormat !== 'static' &&
        espDynamicKeys.has(key) &&
        !STYLE_KEYS.has(key) &&
        !RAW_HEAD_KEYS.has(key) &&
        !BRAND_KEYS.has(key)
      ) {
        const mergeTag = formatEspMergeTag(key, espFormat);
        if (mergeTag) return mergeTag;
      }

      if (!(key in combinedRaw) || combinedRaw[key] === undefined) {
        unresolvedSet.add(key);
        return fullMatch;
      }

      const rawValue = combinedRaw[key];

      if (STYLE_KEYS.has(key) || RAW_HEAD_KEYS.has(key)) {
        return String(rawValue);
      }

      const schema = schemaByKey.get(key);
      const isUrl = (schema && schema.type === 'url') || /(_url|_link)$/i.test(key);
      if (isUrl) {
        return sanitizeUrl(rawValue);
      }

      const isMultiline = schema && schema.type === 'multiline';
      if (isMultiline) {
        return escapeHtml(rawValue).replace(/\r?\n/g, '<br />');
      }

      return escapeHtml(rawValue);
    }
  );

  const html = compiledBaseHtml;

  const resolvedSubject = String(combinedRaw.subject || resolvedBrand.brand_name);
  const audit = auditEmailHtml(compiledBaseHtml, resolvedPalette);
  const plainText = toPlainText(compiledBaseHtml);

  return {
    html,
    plainText,
    subject: resolvedSubject,
    resolvedPalette,
    audit,
    unresolvedTokens: Array.from(unresolvedSet),
  };
}
