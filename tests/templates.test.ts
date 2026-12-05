import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TEMPLATE_CATALOG } from '../src/data/catalog.ts';
import { BRAND_PRESETS, FONT_PRESETS } from '../src/data/presets.ts';
import { compileEmail } from '../src/engine/templateEngine.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = resolve(__dirname, '..', 'templates');

describe('SMB Email Templates Matrix (8 templates x 6 brand presets x 6 font pairings = 288 combinations)', () => {
  it('ships 8 distinct SMB lifecycle templates', () => {
    expect(TEMPLATE_CATALOG).toHaveLength(8);
    const slugs = new Set(TEMPLATE_CATALOG.map((item) => item.slug));
    expect(slugs.size).toBe(8);
  });

  for (const meta of TEMPLATE_CATALOG) {
    it(`passes 12/12 deliverability, dark-mode, MSO & WCAG 2.2 checks for "${meta.slug}" across all 36 preset/font pairs`, () => {
      const templateHtml = readFileSync(resolve(TEMPLATES_DIR, `${meta.slug}.html`), 'utf8');
      const defaultMessage: Record<string, string> = {};
      for (const field of meta.fields) {
        defaultMessage[field.key] = field.defaultValue;
      }

      let combinationsTested = 0;

      for (const preset of BRAND_PRESETS) {
        for (const fontPreset of FONT_PRESETS) {
          const compiled = compileEmail({
            templateHtml,
            brand: meta.sampleBrand,
            palette: preset.palette,
            fontPreset,
            message: defaultMessage,
            fieldSchemas: meta.fields,
            options: {
              espFormat: 'static',
              includeWebFonts: true,
              includeGmailAnnotations: meta.gmailAnnotationType !== 'none',
              lang: 'en',
              templateMeta: meta,
            },
          });

          expect(
            compiled.unresolvedTokens,
            `${meta.slug} (${preset.id}/${fontPreset.id}) unresolved tokens`
          ).toEqual([]);
          expect(compiled.audit.gmailSafe).toBe(true);
          expect(compiled.audit.ctaContrast).toBeGreaterThanOrEqual(4.5);
          expect(compiled.audit.bodyContrast).toBeGreaterThanOrEqual(4.5);
          expect(compiled.audit.darkBodyContrast).toBeGreaterThanOrEqual(4.5);
          expect(compiled.audit.darkAccentContrast).toBeGreaterThanOrEqual(4.5);
          expect(compiled.html).not.toContain('data-studio-preview');

          const failedChecks = compiled.audit.checks.filter((c) => !c.passed);
          expect(
            failedChecks,
            `${meta.slug} (${preset.id}/${fontPreset.id}) failed audit checks`
          ).toEqual([]);
          expect(compiled.audit.score).toBe(12);
          expect(compiled.plainText.length).toBeGreaterThan(80);
          combinationsTested += 1;
        }
      }

      expect(combinationsTested).toBe(36);
    });
  }
});
