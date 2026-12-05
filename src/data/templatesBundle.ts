const rawModules = import.meta.glob<string>('../../templates/*.html', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export const BUNDLED_TEMPLATES: Record<string, string> = {};

for (const [modulePath, html] of Object.entries(rawModules)) {
  const filename = modulePath.split('/').pop() ?? '';
  const slug = filename.replace(/\.html$/i, '');
  if (slug) {
    BUNDLED_TEMPLATES[slug] = html;
  }
}

export function getBundledTemplateHtml(slug: string): string {
  return BUNDLED_TEMPLATES[slug] ?? Object.values(BUNDLED_TEMPLATES)[0] ?? '';
}
