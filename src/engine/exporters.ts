import type { BrandIdentity } from '../types.ts';
import { sanitizeUrl } from './templateEngine.ts';

/**
 * Generate RFC 8058 One-Click List-Unsubscribe + 2024-2027 Google/Yahoo/Microsoft bulk-sender MIME headers.
 */
export function buildRfc8058Headers(params: {
  brand: BrandIdentity;
  subject: string;
  unsubscribeUrl?: string;
}): string {
  const { brand, subject } = params;
  const unsubUrl = sanitizeUrl(params.unsubscribeUrl ?? brand.unsubscribe_url);
  const fromLine = `"${brand.brand_name.replace(/"/g, '')}" <${brand.brand_reply_email}>`;

  return [
    `From: ${fromLine}`,
    `Reply-To: ${brand.brand_reply_email}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: multipart/alternative; boundary="smb-email-boundary"',
    `List-Unsubscribe: <${unsubUrl}>, <mailto:${brand.brand_reply_email}?subject=unsubscribe>`,
    'List-Unsubscribe-Post: List-Unsubscribe=One-Click',
    'Precedence: bulk',
  ].join('\n');
}

/**
 * Generate a ready-to-paste Resend TypeScript SDK send snippet with multipart HTML + text + RFC 8058 headers.
 */
export function buildResendSnippet(params: {
  brand: BrandIdentity;
  subject: string;
  slug: string;
  unsubscribeUrl?: string;
}): string {
  const { brand, subject, slug } = params;
  const unsubUrl = sanitizeUrl(params.unsubscribeUrl ?? brand.unsubscribe_url);

  return `import { readFileSync } from 'node:fs';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

const html = readFileSync('./examples/rendered/${slug}.html', 'utf8');
const text = readFileSync('./examples/rendered/${slug}.txt', 'utf8');

await resend.emails.send({
  from: '${brand.brand_name.replace(/'/g, "\\'")} <${brand.brand_reply_email}>',
  to: ['customer@example.com'],
  subject: ${JSON.stringify(subject)},
  html,
  text,
  headers: {
    'List-Unsubscribe': '<${unsubUrl}>',
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  },
});
`;
}

/**
 * Generate a ready-to-paste AWS SES v2 TypeScript SDK snippet with multipart HTML + text + RFC 8058 headers.
 */
export function buildSesV2Snippet(params: {
  brand: BrandIdentity;
  subject: string;
  slug: string;
  unsubscribeUrl?: string;
}): string {
  const { brand, subject, slug } = params;
  const unsubUrl = sanitizeUrl(params.unsubscribeUrl ?? brand.unsubscribe_url);

  return `import { readFileSync } from 'node:fs';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';

const ses = new SESv2Client({ region: process.env.AWS_REGION ?? 'us-east-1' });

const html = readFileSync('./examples/rendered/${slug}.html', 'utf8');
const text = readFileSync('./examples/rendered/${slug}.txt', 'utf8');

await ses.send(
  new SendEmailCommand({
    FromEmailAddress: '${brand.brand_name.replace(/'/g, "\\'")} <${brand.brand_reply_email}>',
    Destination: { ToAddresses: ['customer@example.com'] },
    Content: {
      Simple: {
        Subject: { Data: ${JSON.stringify(subject)}, Charset: 'UTF-8' },
        Body: {
          Html: { Data: html, Charset: 'UTF-8' },
          Text: { Data: text, Charset: 'UTF-8' },
        },
        Headers: [
          { Name: 'List-Unsubscribe', Value: '<${unsubUrl}>' },
          { Name: 'List-Unsubscribe-Post', Value: 'List-Unsubscribe=One-Click' },
        ],
      },
    },
  })
);
`;
}
