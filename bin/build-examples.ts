#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMPLATE_CATALOG } from '../src/data/catalog.ts';
import { getBrandPreset, getFontPreset } from '../src/data/presets.ts';
import { exportW3cDesignTokens } from '../src/engine/designTokens.ts';
import { compileEmail } from '../src/engine/templateEngine.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const RENDERED_DIR = resolve(ROOT_DIR, 'examples', 'rendered');
const SAMPLE_TOKENS_PATH = resolve(ROOT_DIR, 'examples', 'sample-brand.tokens.json');

const isCheckMode = process.argv.includes('--check');

function buildExpectedArtifacts(): Map<string, string> {
  const artifacts = new Map<string, string>();

  for (const meta of TEMPLATE_CATALOG) {
    const templateHtml = readFileSync(resolve(ROOT_DIR, 'templates', `${meta.slug}.html`), 'utf8');
    const preset = getBrandPreset(meta.recommendedPreset);
    const fontPreset = getFontPreset(meta.recommendedFont);

    const message: Record<string, string> = {};
    for (const field of meta.fields) {
      message[field.key] = field.defaultValue;
    }

    const compiled = compileEmail({
      templateHtml,
      brand: meta.sampleBrand,
      palette: preset.palette,
      fontPreset,
      message,
      fieldSchemas: meta.fields,
      options: {
        espFormat: 'static',
        includeWebFonts: true,
        includeGmailAnnotations: meta.gmailAnnotationType !== 'none',
        lang: 'en',
        templateMeta: meta,
      },
    });

    if (compiled.unresolvedTokens.length > 0) {
      throw new Error(
        `Template "${meta.slug}" has unresolved tokens: ${compiled.unresolvedTokens.join(', ')}`
      );
    }

    if (compiled.audit.score !== compiled.audit.maxScore) {
      const failed = compiled.audit.checks
        .filter((c) => !c.passed)
        .map((c) => `${c.id}: ${c.detail}`)
        .join('; ');
      throw new Error(`Template "${meta.slug}" failed readiness audit: ${failed}`);
    }

    artifacts.set(resolve(RENDERED_DIR, `${meta.slug}.html`), compiled.html);
    artifacts.set(resolve(RENDERED_DIR, `${meta.slug}.txt`), compiled.plainText);
  }

  const firstMeta = TEMPLATE_CATALOG[0];
  if (!firstMeta) {
    throw new Error('TEMPLATE_CATALOG cannot be empty.');
  }
  const firstPreset = getBrandPreset(firstMeta.recommendedPreset);
  const firstFont = getFontPreset(firstMeta.recommendedFont);
  const tokensJson = `${JSON.stringify(
    exportW3cDesignTokens({
      brand: firstMeta.sampleBrand,
      palette: firstPreset.palette,
      fontPreset: firstFont,
    }),
    null,
    2
  )}\n`;
  artifacts.set(SAMPLE_TOKENS_PATH, tokensJson);

  return artifacts;
}

function main(): void {
  const artifacts = buildExpectedArtifacts();

  if (isCheckMode) {
    const drifted: string[] = [];
    for (const [filePath, expected] of artifacts.entries()) {
      if (!existsSync(filePath)) {
        drifted.push(`missing: ${filePath}`);
        continue;
      }
      const actual = readFileSync(filePath, 'utf8');
      if (actual !== expected) {
        drifted.push(`out-of-date: ${filePath}`);
      }
    }
    if (drifted.length > 0) {
      console.error('Example artifacts are out of sync. Run `npm run build:examples`:');
      for (const item of drifted) {
        console.error(`  - ${item}`);
      }
      process.exit(1);
    }
    console.log(`All ${artifacts.size} rendered examples & W3C Design Tokens are up to date.`);
    return;
  }

  mkdirSync(RENDERED_DIR, { recursive: true });
  for (const [filePath, content] of artifacts.entries()) {
    writeFileSync(filePath, content, 'utf8');
  }
  console.log(`Generated ${artifacts.size} example artifacts in examples/.`);
}

main();
