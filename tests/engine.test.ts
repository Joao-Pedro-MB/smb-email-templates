import { describe, expect, it } from 'vitest';
import { getTemplateMeta } from '../src/data/catalog.ts';
import { getBrandPreset, getFontPreset } from '../src/data/presets.ts';
import { exportW3cDesignTokens, importW3cDesignTokens } from '../src/engine/designTokens.ts';
import {
  buildResendSnippet,
  buildRfc8058Headers,
  buildSesV2Snippet,
} from '../src/engine/exporters.ts';
import {
  applyForcedDarkModePreview,
  auditEmailHtml,
  buildGmailStructuredDataTag,
  compileEmail,
  computeBrandMonogram,
  contrastRatio,
  extractTokens,
  pickDarkAccentColor,
  pickDarkCtaColors,
  pickReadableTextColor,
  renderEmailPreviewHtml,
  simulateBlockedImages,
  toPlainText,
  upgradeLegacyPlaceholders,
} from '../src/engine/templateEngine.ts';

describe('templateEngine core', () => {
  it('computes WCAG 2.2 contrast ratios, dark-mode accent lifts, and inverted near-black CTAs', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBe(21);
    expect(contrastRatio('#1D4ED8', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(pickReadableTextColor('#1D4ED8')).toBe('#FFFFFF');
    expect(pickReadableTextColor('#FACC15')).toBe('#111827');

    const liftedObsidian = pickDarkAccentColor('#18181B', '#1C1C21');
    expect(contrastRatio(liftedObsidian, '#1C1C21')).toBeGreaterThanOrEqual(4.8);

    const invertedCta = pickDarkCtaColors('#18181B', '#FFFFFF', '#121215');
    expect(invertedCta).toEqual({ bg: '#F8FAFC', text: '#111827' });

    const keptBrandCta = pickDarkCtaColors('#1D4ED8', '#FFFFFF', '#131B2E');
    expect(keptBrandCta).toEqual({ bg: '#1D4ED8', text: '#FFFFFF' });
  });

  it('extracts {{tokens}} cleanly while ignoring single-brace CSS rules', () => {
    const sample = `
      <style>@media (max-width: 620px) { .sm-w-full { width: 100% !important; color: {{color_text}}; } }</style>
      <h1>Hello {{first_name}} from {{brand_name}}</h1>
      <p>{{first_name}}</p>
    `;
    expect(extractTokens(sample)).toEqual(['color_text', 'first_name', 'brand_name']);
  });

  it('upgrades legacy 2020 {placeholder} HTML without corrupting <style> blocks', () => {
    const legacy = `
      <style>.card { padding: 12px; } @media (max-width:600px){ .x { display:block; } }</style>
      <h1>{title}</h1>
      <img src="{image_source}" alt="{image_alt}" />
      <p>{{already_modern}}</p>
    `;
    const upgraded = upgradeLegacyPlaceholders(legacy);
    expect(upgraded).toContain('.card { padding: 12px; }');
    expect(upgraded).toContain('<h1>{{title}}</h1>');
    expect(upgraded).toContain('src="{{image_source}}"');
    expect(upgraded).toContain('{{already_modern}}');
  });

  it('escapes XSS HTML payloads and neutralizes unsafe URL schemes', () => {
    const tpl =
      '<!DOCTYPE html><html lang="{{lang}}"><head><title>{{subject}}</title></head><body><p>{{body_intro}}</p><a href="{{cta_url}}">{{cta_label}}</a></body></html>';
    const compiled = compileEmail({
      templateHtml: tpl,
      message: {
        subject: 'Safe <Subject>',
        body_intro: '<script>alert(1)</script>\nLine 2 & more',
        cta_url: 'javascript:alert(1)',
        cta_label: 'Click <Me>',
      },
      fieldSchemas: [
        { key: 'subject', label: 'Subject', type: 'text', group: 'G', defaultValue: '' },
        { key: 'body_intro', label: 'Intro', type: 'multiline', group: 'G', defaultValue: '' },
        { key: 'cta_url', label: 'URL', type: 'url', group: 'G', defaultValue: '' },
        { key: 'cta_label', label: 'Label', type: 'text', group: 'G', defaultValue: '' },
      ],
    });

    expect(compiled.html).not.toContain('<script>alert(1)</script>');
    expect(compiled.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;<br />Line 2 &amp; more');
    expect(compiled.html).toContain('href="#"');
    expect(compiled.html).toContain('Click &lt;Me&gt;');
  });

  it('emits ESP merge tags while baking in branding & font tokens', () => {
    const tpl =
      '<div style="color:{{color_primary}};font-family:{{font_body}};">Hi {{first_name}} <a href="{{unsubscribe_url}}">Unsub</a></div>';

    const mc = compileEmail({
      templateHtml: tpl,
      palette: getBrandPreset('bold-retail').palette,
      fontPreset: getFontPreset('modern-sans'),
      message: { first_name: 'Sam' },
      options: { espFormat: 'mailchimp' },
    });
    expect(mc.html).toContain('#B91C1C');
    expect(mc.html).toContain('*|FNAME|*');
    expect(mc.html).toContain('*|UNSUB|*');

    const brevo = compileEmail({
      templateHtml: tpl,
      palette: getBrandPreset('modern-saas').palette,
      fontPreset: getFontPreset('modern-sans'),
      message: { first_name: 'Sam' },
      options: { espFormat: 'brevo' },
    });
    expect(brevo.html).toContain('{{ contact.FIRSTNAME }}');
    expect(brevo.html).toContain('{{ unsubscribe }}');
  });

  it('generates safe Gmail JSON-LD annotations and rejects executable scripts in audit', () => {
    const meta = getTemplateMeta('seasonal-promo-sale');
    const jsonLd = buildGmailStructuredDataTag({
      annotationType: 'promotion',
      brand: meta.sampleBrand,
      message: {
        coupon_code: 'SAVE25</script><script>alert(1)',
        discount_badge: 'SAVE 25%',
      },
      enabled: true,
    });
    expect(jsonLd).toContain('application/ld+json');
    expect(jsonLd).toContain('<\\/script');

    const unsafeHtml =
      '<!DOCTYPE html><html lang="en"><head><title>X</title><script>alert(1)</script></head><body></body></html>';
    const audit = auditEmailHtml(unsafeHtml);
    const codeCheck = audit.checks.find((c) => c.id === 'client-safe-code');
    expect(codeCheck?.passed).toBe(false);
  });

  it('renders deterministic Light & Dark email previews without polluting exported HTML', () => {
    const html =
      '<!DOCTYPE html><html><head><meta name="color-scheme" content="light dark" /><title>T</title><style>@media (prefers-color-scheme: dark) { body { background: #000 !important; } }</style></head><body><h1>Hello</h1><img src="https://example.com/a.png" alt="Hero" /><a href="https://example.com/shop">Shop Now</a></body></html>';
    const resolvedPalette = {
      ...getBrandPreset('modern-saas').palette,
      color_primary_text: '#FFFFFF',
      color_dark_accent: '#93C5FD',
      color_dark_cta_bg: '#1D4ED8',
      color_dark_cta_text: '#FFFFFF',
    };

    const lightPreview = renderEmailPreviewHtml(html, resolvedPalette, 'light');
    expect(lightPreview).toContain('data-studio-preview="light"');
    expect(lightPreview).toContain('prefers-color-scheme: __studio_disabled__');
    expect(lightPreview).toContain('content="light"');
    expect(html).toContain('@media (prefers-color-scheme: dark)');

    const darkPreview = applyForcedDarkModePreview(html, resolvedPalette);
    expect(darkPreview).toContain('data-studio-preview="dark"');
    expect(darkPreview).toContain('.dm-accent { color: #93C5FD !important; }');
    expect(darkPreview).toContain('.dm-cta { background-color: #1D4ED8 !important;');

    const blocked = simulateBlockedImages(html);
    expect(blocked).toContain('src="" data-blocked-src="https://example.com/a.png"');

    const text = toPlainText(html);
    expect(text).toContain('Hello');
    expect(text).toContain('Shop Now (https://example.com/shop)');
    expect(computeBrandMonogram('Terra & Grao')).toBe('TG');
  });
});

describe('W3C Design Tokens & 2026/2027 Exporters', () => {
  it('round-trips a brand kit cleanly through W3C DTCG tokens JSON', () => {
    const meta = getTemplateMeta('welcome-onboarding');
    const preset = getBrandPreset('artisan-warmth');
    const font = getFontPreset('editorial-serif');

    const exported = exportW3cDesignTokens({
      brand: meta.sampleBrand,
      palette: preset.palette,
      fontPreset: font,
    });
    expect(exported.$schema).toContain('designtokens.org');
    expect(exported.color.light.primary?.$type).toBe('color');

    const imported = importW3cDesignTokens(JSON.stringify(exported));
    expect(imported.brand.brand_name).toBe(meta.sampleBrand.brand_name);
    expect(imported.palette.color_primary).toBe(preset.palette.color_primary);
    expect(imported.palette.color_dark_surface).toBe(preset.palette.color_dark_surface);
    expect(imported.fontPresetId).toBe('editorial-serif');
  });

  it('rejects malformed W3C Design Token JSON', () => {
    expect(() => importW3cDesignTokens('not-json')).toThrow(/Invalid JSON/);
    expect(() => importW3cDesignTokens('{}')).toThrow(/did not contain recognized/);
  });

  it('generates RFC 8058 One-Click Unsubscribe headers, Resend SDK, and AWS SES v2 snippets', () => {
    const meta = getTemplateMeta('monthly-newsletter');
    const headers = buildRfc8058Headers({
      brand: meta.sampleBrand,
      subject: 'Issue #18',
    });
    expect(headers).toContain('List-Unsubscribe: <https://example.com/unsubscribe>');
    expect(headers).toContain('List-Unsubscribe-Post: List-Unsubscribe=One-Click');

    const resend = buildResendSnippet({
      brand: meta.sampleBrand,
      subject: 'Issue #18',
      slug: meta.slug,
    });
    expect(resend).toContain('resend.emails.send');
    expect(resend).toContain('List-Unsubscribe-Post');

    const ses = buildSesV2Snippet({
      brand: meta.sampleBrand,
      subject: 'Issue #18',
      slug: meta.slug,
    });
    expect(ses).toContain('SendEmailCommand');
    expect(ses).toContain('List-Unsubscribe-Post');
  });
});
