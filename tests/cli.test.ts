import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');

describe('Node native TypeScript CLI & Example Builder', () => {
  it('lists all templates, presets, and font pairings via bin/render-email.ts --list', () => {
    const out = execFileSync(process.execPath, ['bin/render-email.ts', '--list'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    });
    expect(out).toContain('welcome-onboarding');
    expect(out).toContain('seasonal-promo-sale');
    expect(out).toContain('artisan-warmth');
    expect(out).toContain('editorial-serif');
  });

  it('renders custom branded HTML, plain text, RFC 8058 headers, and W3C tokens with --audit', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'smb-email-cli-'));
    try {
      const htmlPath = join(tmp, 'out.html');
      const txtPath = join(tmp, 'out.txt');
      const headersPath = join(tmp, 'headers.txt');
      const tokensPath = join(tmp, 'brand.tokens.json');

      const stdout = execFileSync(
        process.execPath,
        [
          'bin/render-email.ts',
          '--template',
          'seasonal-promo-sale',
          '--preset',
          'bold-retail',
          '--font',
          'modern-sans',
          '--lang',
          'pt-BR',
          '--gmail-schema',
          '--set',
          'brand_name=Padaria Sol',
          '--out',
          htmlPath,
          '--text-out',
          txtPath,
          '--headers-out',
          headersPath,
          '--tokens-out',
          tokensPath,
          '--audit',
        ],
        { cwd: ROOT_DIR, encoding: 'utf8' }
      );

      expect(stdout).toContain('12/12 checks');
      const html = readFileSync(htmlPath, 'utf8');
      expect(html).toContain('lang="pt-BR"');
      expect(html).toContain('Padaria Sol');
      expect(html).toContain('application/ld+json');

      const txt = readFileSync(txtPath, 'utf8');
      expect(txt).toContain('Padaria Sol');

      const headers = readFileSync(headersPath, 'utf8');
      expect(headers).toContain('List-Unsubscribe-Post: List-Unsubscribe=One-Click');

      const tokens = JSON.parse(readFileSync(tokensPath, 'utf8')) as {
        brand: { name: { $value: string } };
      };
      expect(tokens.brand.name.$value).toBe('Padaria Sol');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('passes bin/build-examples.ts --check with zero drift', () => {
    const out = execFileSync(process.execPath, ['bin/build-examples.ts', '--check'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    });
    expect(out).toContain('up to date');
  });
});
