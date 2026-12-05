#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getTemplateMeta, TEMPLATE_CATALOG } from '../src/data/catalog.ts';
import { BRAND_PRESETS, FONT_PRESETS, getBrandPreset, getFontPreset } from '../src/data/presets.ts';
import { exportW3cDesignTokens, importW3cDesignTokens } from '../src/engine/designTokens.ts';
import { buildRfc8058Headers } from '../src/engine/exporters.ts';
import { compileEmail, upgradeLegacyPlaceholders } from '../src/engine/templateEngine.ts';
import type { BrandIdentity, BrandPalette, EmailLanguage, EspFormat } from '../src/types.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');

interface CliOptions {
  list: boolean;
  help: boolean;
  template: string;
  file?: string;
  preset?: string;
  font?: string;
  lang: EmailLanguage;
  esp: EspFormat;
  gmailSchema: boolean;
  noWebFonts: boolean;
  audit: boolean;
  out?: string;
  textOut?: string;
  headersOut?: string;
  tokensIn?: string;
  tokensOut?: string;
  overrides: Record<string, string>;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    list: false,
    help: false,
    template: 'welcome-onboarding',
    lang: 'en',
    esp: 'static',
    gmailSchema: false,
    noWebFonts: false,
    audit: false,
    overrides: {},
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      i += 1;
      return argv[i];
    };

    if (arg === '--list' || arg === '-l') {
      opts.list = true;
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--template' || arg === '-t') {
      opts.template = next() ?? opts.template;
    } else if (arg === '--file' || arg === '-f') {
      opts.file = next();
    } else if (arg === '--preset' || arg === '-p') {
      opts.preset = next();
    } else if (arg === '--font') {
      opts.font = next();
    } else if (arg === '--lang') {
      const value = next();
      if (value === 'en' || value === 'pt-BR' || value === 'es') {
        opts.lang = value;
      }
    } else if (arg === '--esp') {
      const value = next();
      if (
        value === 'static' ||
        value === 'handlebars' ||
        value === 'mailchimp' ||
        value === 'brevo'
      ) {
        opts.esp = value;
      }
    } else if (arg === '--gmail-schema') {
      opts.gmailSchema = true;
    } else if (arg === '--no-webfonts') {
      opts.noWebFonts = true;
    } else if (arg === '--audit') {
      opts.audit = true;
    } else if (arg === '--out' || arg === '-o') {
      opts.out = next();
    } else if (arg === '--text-out') {
      opts.textOut = next();
    } else if (arg === '--headers-out') {
      opts.headersOut = next();
    } else if (arg === '--tokens-in') {
      opts.tokensIn = next();
    } else if (arg === '--tokens-out') {
      opts.tokensOut = next();
    } else if (arg === '--set' || arg === '-s') {
      const pair = next() ?? '';
      const eqIndex = pair.indexOf('=');
      if (eqIndex > 0) {
        const key = pair.slice(0, eqIndex).trim();
        const val = pair.slice(eqIndex + 1);
        opts.overrides[key] = val;
      }
    }
  }
  return opts;
}

function printHelp(): void {
  console.log(`SMB Email Marketing Templates CLI (Node native TypeScript)

Usage:
  node bin/render-email.ts [options]

Options:
  --list                      List all 8 SMB templates, 6 brand presets, and 6 font pairings
  --template <slug>           Built-in template slug (default: welcome-onboarding)
  --file <path.html>          Render a custom local HTML template (supports {{token}} & legacy {token})
  --preset <id>               Apply a curated SMB brand preset
  --font <id>                 Apply an email-safe font pairing preset
  --lang <en|pt-BR|es>        Set HTML lang/xml:lang attribute (default: en)
  --esp <mode>                Output mode: static | handlebars | mailchimp | brevo
  --gmail-schema              Include Gmail Promotions / Event JSON-LD structured data
  --no-webfonts               Omit progressive Google Fonts <link> import
  --tokens-in <tokens.json>   Import a W3C Design Tokens (DTCG) brand kit JSON file
  --tokens-out <tokens.json>  Export the active brand kit as W3C DTCG JSON
  --set key=value             Override any brand, palette, or message token (repeatable)
  --audit                     Print 12-point 2026/2027 deliverability audit (exits 1 if any fail)
  --out <path.html>           Write compiled HTML to file (prints to stdout if omitted)
  --text-out <path.txt>       Write multipart/alternative plain-text fallback to file
  --headers-out <headers.txt> Write RFC 8058 One-Click Unsubscribe SMTP headers to file
`);
}

function printList(): void {
  console.log('Templates (8 SMB Lifecycle Campaigns):');
  for (const tpl of TEMPLATE_CATALOG) {
    console.log(`  - ${tpl.slug.padEnd(30)} [${tpl.category}] ${tpl.name} (${tpl.smbVertical})`);
  }
  console.log('\nBrand Presets (6 WCAG-Verified Palettes):');
  for (const preset of BRAND_PRESETS) {
    console.log(
      `  - ${preset.id.padEnd(22)} ${preset.name} (${preset.palette.color_primary}) — ${preset.tagline}`
    );
  }
  console.log('\nFont Pairings (6 Email-Safe Stacks):');
  for (const font of FONT_PRESETS) {
    console.log(`  - ${font.id.padEnd(22)} ${font.name} — ${font.description}`);
  }
}

function writeFileEnsureDir(filePath: string, content: string): void {
  const abs = resolve(filePath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content, 'utf8');
}

function main(): void {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.help) {
    printHelp();
    return;
  }

  if (opts.list) {
    printList();
    return;
  }

  const meta = getTemplateMeta(opts.template);
  const rawHtml = opts.file
    ? upgradeLegacyPlaceholders(readFileSync(resolve(opts.file), 'utf8'))
    : readFileSync(resolve(ROOT_DIR, 'templates', `${meta.slug}.html`), 'utf8');

  const preset = getBrandPreset(opts.preset ?? meta.recommendedPreset);
  let fontPreset = getFontPreset(opts.font ?? meta.recommendedFont ?? preset.defaultFont);

  let brand: BrandIdentity = { ...meta.sampleBrand };
  let palette: BrandPalette = { ...preset.palette };

  if (opts.tokensIn) {
    const imported = importW3cDesignTokens(readFileSync(resolve(opts.tokensIn), 'utf8'));
    brand = { ...brand, ...imported.brand };
    palette = { ...palette, ...imported.palette };
    if (imported.fontPresetId && !opts.font) {
      fontPreset = getFontPreset(imported.fontPresetId);
    }
  }

  const message: Record<string, string> = {};
  for (const field of meta.fields) {
    message[field.key] = field.defaultValue;
  }

  for (const [key, value] of Object.entries(opts.overrides)) {
    if (key in brand) {
      (brand as unknown as Record<string, string>)[key] = value;
    } else if (key in palette) {
      (palette as unknown as Record<string, string>)[key] = value;
    } else {
      message[key] = value;
    }
  }

  const compiled = compileEmail({
    templateHtml: rawHtml,
    brand,
    palette,
    fontPreset,
    message,
    fieldSchemas: meta.fields,
    options: {
      espFormat: opts.esp,
      includeWebFonts: !opts.noWebFonts,
      includeGmailAnnotations: opts.gmailSchema,
      lang: opts.lang,
      templateMeta: meta,
    },
  });

  if (opts.tokensOut) {
    const tokensJson = JSON.stringify(
      exportW3cDesignTokens({ brand, palette, fontPreset }),
      null,
      2
    );
    writeFileEnsureDir(opts.tokensOut, `${tokensJson}\n`);
  }

  if (opts.headersOut) {
    const headers = buildRfc8058Headers({ brand, subject: compiled.subject });
    writeFileEnsureDir(opts.headersOut, `${headers}\n`);
  }

  if (opts.textOut) {
    writeFileEnsureDir(opts.textOut, compiled.plainText);
  }

  if (opts.out) {
    writeFileEnsureDir(opts.out, compiled.html);
  } else if (!opts.audit) {
    process.stdout.write(compiled.html);
  }

  if (opts.audit) {
    console.log(
      `Audit Report for "${meta.slug}" (${compiled.audit.score}/${compiled.audit.maxScore} checks, ${compiled.audit.kbSize} KB):`
    );
    for (const check of compiled.audit.checks) {
      const icon = check.passed ? 'PASS' : 'FAIL';
      console.log(`  [${icon}] ${check.label} — ${check.detail}`);
    }
    if (compiled.unresolvedTokens.length > 0) {
      console.error(`Unresolved tokens: ${compiled.unresolvedTokens.join(', ')}`);
      process.exitCode = 1;
    }
    if (compiled.audit.score !== compiled.audit.maxScore) {
      process.exitCode = 1;
    }
  }
}

main();
