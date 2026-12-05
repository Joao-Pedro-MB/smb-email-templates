import { getTemplateMeta, TEMPLATE_CATALOG, TEMPLATE_CATEGORIES } from '../data/catalog.ts';
import {
  BRAND_PRESETS,
  CORNER_STYLES,
  FONT_PRESETS,
  getBrandPreset,
  getFontPreset,
  SUPPORTED_LANGUAGES,
} from '../data/presets.ts';
import { getBundledTemplateHtml } from '../data/templatesBundle.ts';
import { exportW3cDesignTokens, importW3cDesignTokens } from '../engine/designTokens.ts';
import { buildResendSnippet, buildRfc8058Headers, buildSesV2Snippet } from '../engine/exporters.ts';
import {
  compileEmail,
  computeBrandMonogram,
  extractTokens,
  renderEmailPreviewHtml,
  simulateBlockedImages,
  upgradeLegacyPlaceholders,
} from '../engine/templateEngine.ts';
import type {
  BrandIdentity,
  BrandPalette,
  CompiledEmailResult,
  EmailLanguage,
  EspFormat,
  TemplateCatalogItem,
  TemplateCategory,
} from '../types.ts';
import type { HtmlCodeEditorHandle } from './codeEditor.ts';

type StudioTab = 'gallery' | 'brand' | 'message' | 'code';
type CodeViewMode = 'source' | 'compiled' | 'plaintext' | 'headers' | 'resend' | 'ses';

const STORAGE_KEY = 'smb-email-studio-brand-kit-v2';
const UI_THEME_STORAGE_KEY = 'smb-email-studio-ui-theme';

const RESERVED_SYSTEM_TOKENS = new Set([
  'lang',
  'font_heading',
  'font_body',
  'font_import_tag',
  'structured_data_tag',
  'brand_name',
  'brand_tagline',
  'brand_monogram',
  'brand_website_url',
  'brand_reply_email',
  'brand_address',
  'unsubscribe_url',
  'preferences_url',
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

interface StudioState {
  studioTheme: 'light' | 'dark';
  activeTab: StudioTab;
  activeCategory: TemplateCategory;
  activeSlug: string;
  customSourceHtml: string;
  lockBrandAcrossTemplates: boolean;
  brand: BrandIdentity;
  palette: BrandPalette;
  activePresetId: string;
  activeFontId: string;
  includeWebFonts: boolean;
  includeGmailAnnotations: boolean;
  lang: EmailLanguage;
  message: Record<string, string>;
  viewport: 'desktop' | 'mobile';
  emailDarkMode: boolean;
  blockImages: boolean;
  espFormat: EspFormat;
  codeView: CodeViewMode;
}

function defaultMessageForMeta(meta: TemplateCatalogItem): Record<string, string> {
  const result: Record<string, string> = {};
  for (const field of meta.fields) {
    result[field.key] = field.defaultValue;
  }
  return result;
}

function parseHashParams(): URLSearchParams {
  const raw = window.location.hash.replace(/^#/, '');
  return new URLSearchParams(raw);
}

function loadSavedBrandKit(): {
  brand?: Partial<BrandIdentity>;
  palette?: Partial<BrandPalette>;
  fontId?: string;
  lockBrand?: boolean;
} {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      brand: (parsed.brand as Partial<BrandIdentity> | undefined) ?? undefined,
      palette: (parsed.palette as Partial<BrandPalette> | undefined) ?? undefined,
      fontId: typeof parsed.fontId === 'string' ? parsed.fontId : undefined,
      lockBrand: typeof parsed.lockBrand === 'boolean' ? parsed.lockBrand : undefined,
    };
  } catch {
    return {};
  }
}

function saveBrandKit(state: StudioState): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        brand: state.brand,
        palette: state.palette,
        fontId: state.activeFontId,
        lockBrand: state.lockBrandAcrossTemplates,
      })
    );
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  }
}

function requireEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required Studio element #${id}`);
  }
  return el as T;
}

function bootstrapStudio(): void {
  const hash = parseHashParams();
  const saved = loadSavedBrandKit();

  const initialMeta = getTemplateMeta(hash.get('template') ?? TEMPLATE_CATALOG[0]?.slug);
  const initialPreset = getBrandPreset(hash.get('preset') ?? initialMeta.recommendedPreset);
  const initialFont = getFontPreset(
    hash.get('font') ?? (saved.lockBrand ? saved.fontId : undefined) ?? initialMeta.recommendedFont
  );
  const hashLang = hash.get('lang');
  const initialLang: EmailLanguage =
    hashLang === 'pt-BR' || hashLang === 'es' || hashLang === 'en' ? hashLang : 'en';

  const initialStudioTheme: 'light' | 'dark' =
    document.documentElement.dataset.studioTheme === 'dark' ? 'dark' : 'light';

  const state: StudioState = {
    studioTheme: initialStudioTheme,
    activeTab: 'gallery',
    activeCategory: 'All',
    activeSlug: initialMeta.slug,
    customSourceHtml: getBundledTemplateHtml(initialMeta.slug),
    lockBrandAcrossTemplates: saved.lockBrand ?? false,
    brand:
      saved.lockBrand && saved.brand
        ? { ...initialMeta.sampleBrand, ...saved.brand }
        : { ...initialMeta.sampleBrand },
    palette:
      saved.lockBrand && saved.palette
        ? { ...initialPreset.palette, ...saved.palette }
        : { ...initialPreset.palette },
    activePresetId: initialPreset.id,
    activeFontId: initialFont.id,
    includeWebFonts: true,
    includeGmailAnnotations: initialMeta.gmailAnnotationType !== 'none',
    lang: initialLang,
    message: defaultMessageForMeta(initialMeta),
    viewport: hash.get('viewport') === 'mobile' ? 'mobile' : 'desktop',
    emailDarkMode: hash.get('dark') === '1',
    blockImages: false,
    espFormat: 'static',
    codeView: 'source',
  };

  let latestCompiled: CompiledEmailResult | null = null;
  let toastTimer: number | undefined;

  const toastEl = requireEl<HTMLDivElement>('studio-toast');
  const healthPill = requireEl<HTMLSpanElement>('health-pill');
  const btnStudioTheme = requireEl<HTMLButtonElement>('btn-studio-theme');
  const categoryFiltersEl = requireEl<HTMLDivElement>('category-filters');
  const templateGalleryEl = requireEl<HTMLDivElement>('template-gallery');
  const toggleLockBrand = requireEl<HTMLInputElement>('toggle-lock-brand');
  const brandPresetsGrid = requireEl<HTMLDivElement>('brand-presets-grid');
  const colorControlsEl = requireEl<HTMLDivElement>('color-controls');
  const darkColorControlsEl = requireEl<HTMLDivElement>('dark-color-controls');
  const contrastBadgesEl = requireEl<HTMLDivElement>('contrast-badges');
  const cornerSegmentedEl = requireEl<HTMLDivElement>('corner-style-segmented');
  const fontPresetsGrid = requireEl<HTMLDivElement>('font-presets-grid');
  const toggleWebFonts = requireEl<HTMLInputElement>('toggle-webfonts');
  const toggleGmailSchema = requireEl<HTMLInputElement>('toggle-gmail-schema');
  const emailLangSelect = requireEl<HTMLSelectElement>('email-lang');
  const tipBannerEl = requireEl<HTMLDivElement>('template-tip-banner');
  const messageFieldsContainer = requireEl<HTMLDivElement>('message-fields-container');
  const codeMirrorHost = requireEl<HTMLDivElement>('codemirror-host');
  const codeReadonlyOutput = requireEl<HTMLPreElement>('code-readonly-output');
  const auditChecklistEl = requireEl<HTMLUListElement>('audit-checklist');
  const auditSummaryLabel = requireEl<HTMLSpanElement>('audit-summary-label');
  const previewPane = requireEl<HTMLElement>('preview-pane');
  const inboxEnvelope = requireEl<HTMLDivElement>('inbox-envelope');
  const envelopeAvatar = requireEl<HTMLDivElement>('envelope-avatar');
  const envelopeFrom = requireEl<HTMLDivElement>('envelope-from');
  const envelopeSubjectText = requireEl<HTMLSpanElement>('envelope-subject-text');
  const gmailDealBadge = requireEl<HTMLSpanElement>('gmail-deal-badge');
  const envelopePreheader = requireEl<HTMLDivElement>('envelope-preheader');
  const iframeShell = requireEl<HTMLDivElement>('iframe-shell');
  const emailIframe = requireEl<HTMLIFrameElement>('email-preview');
  const espSelect = requireEl<HTMLSelectElement>('esp-format-select');

  const brandNameInput = requireEl<HTMLInputElement>('brand-name');
  const brandTaglineInput = requireEl<HTMLInputElement>('brand-tagline');
  const brandWebsiteInput = requireEl<HTMLInputElement>('brand-website');
  const brandEmailInput = requireEl<HTMLInputElement>('brand-email');
  const brandAddressInput = requireEl<HTMLInputElement>('brand-address');

  function showToast(messageText: string): void {
    toastEl.textContent = messageText;
    toastEl.dataset.visible = 'true';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.dataset.visible = 'false';
    }, 2400);
  }

  let codeEditor: HtmlCodeEditorHandle | null = null;
  let editorInitPromise: Promise<void> | null = null;

  function applyStudioTheme(theme: 'light' | 'dark', persist = true): void {
    state.studioTheme = theme;
    document.documentElement.dataset.studioTheme = theme;
    document.documentElement.style.colorScheme = theme;
    btnStudioTheme.textContent = theme === 'dark' ? '☀ Light UI' : '☾ Dark UI';
    btnStudioTheme.setAttribute('aria-pressed', String(theme === 'dark'));
    codeEditor?.setDarkTheme(theme === 'dark');
    if (persist) {
      try {
        window.localStorage.setItem(UI_THEME_STORAGE_KEY, theme);
      } catch {
        // Ignore storage errors
      }
    }
  }

  function ensureCodeEditorLoaded(): void {
    if (codeEditor || editorInitPromise) return;
    editorInitPromise = import('./codeEditor.ts').then(({ createHtmlCodeEditor }) => {
      codeEditor = createHtmlCodeEditor(
        codeMirrorHost,
        state.customSourceHtml,
        (nextDoc) => {
          if (state.codeView === 'source') {
            state.customSourceHtml = nextDoc;
            syncDiscoveredCustomTokens();
            renderPreviewAndAudit();
          }
        },
        state.studioTheme === 'dark'
      );
    });
  }

  function getActiveMeta(): TemplateCatalogItem {
    return getTemplateMeta(state.activeSlug);
  }

  function syncDiscoveredCustomTokens(): void {
    const meta = getActiveMeta();
    const knownKeys = new Set(meta.fields.map((f) => f.key));
    const discovered = extractTokens(state.customSourceHtml).filter(
      (token) => !RESERVED_SYSTEM_TOKENS.has(token) && !knownKeys.has(token)
    );
    let added = false;
    for (const token of discovered) {
      if (!(token in state.message)) {
        state.message[token] = '';
        added = true;
      }
    }
    if (added) {
      renderMessageEditor();
    }
  }

  function getCodeSnippetForView(view: CodeViewMode): string {
    if (!latestCompiled) return '';
    if (view === 'source') return state.customSourceHtml;
    if (view === 'compiled') return latestCompiled.html;
    if (view === 'plaintext') return latestCompiled.plainText;
    if (view === 'headers') {
      return buildRfc8058Headers({
        brand: state.brand,
        subject: latestCompiled.subject,
      });
    }
    if (view === 'resend') {
      return buildResendSnippet({
        brand: state.brand,
        subject: latestCompiled.subject,
        slug: state.activeSlug,
      });
    }
    return buildSesV2Snippet({
      brand: state.brand,
      subject: latestCompiled.subject,
      slug: state.activeSlug,
    });
  }

  function updateCodeViewDisplay(): void {
    const isSource = state.codeView === 'source';
    codeMirrorHost.hidden = !isSource;
    codeReadonlyOutput.hidden = isSource;
    if (isSource) {
      ensureCodeEditorLoaded();
      codeEditor?.setValue(state.customSourceHtml);
    } else {
      codeReadonlyOutput.textContent = getCodeSnippetForView(state.codeView);
    }
  }

  function renderPreviewAndAudit(): void {
    const meta = getActiveMeta();
    const fontPreset = getFontPreset(state.activeFontId);

    const compiled = compileEmail({
      templateHtml: state.customSourceHtml,
      brand: state.brand,
      palette: state.palette,
      fontPreset,
      message: state.message,
      fieldSchemas: meta.fields,
      options: {
        espFormat: state.espFormat,
        includeWebFonts: state.includeWebFonts,
        includeGmailAnnotations: state.includeGmailAnnotations,
        lang: state.lang,
        templateMeta: meta,
      },
    });

    latestCompiled = compiled;

    const themedPreview = renderEmailPreviewHtml(
      compiled.html,
      compiled.resolvedPalette,
      state.emailDarkMode ? 'dark' : 'light'
    );
    const previewHtml = state.blockImages ? simulateBlockedImages(themedPreview) : themedPreview;

    emailIframe.srcdoc = previewHtml;
    previewPane.dataset.previewTheme = state.emailDarkMode ? 'dark' : 'light';
    inboxEnvelope.dataset.viewport = state.viewport;
    iframeShell.dataset.viewport = state.viewport;

    envelopeAvatar.textContent = computeBrandMonogram(state.brand.brand_name);
    envelopeAvatar.style.backgroundColor = compiled.resolvedPalette.color_primary;
    envelopeAvatar.style.color = compiled.resolvedPalette.color_primary_text;
    envelopeFrom.textContent = `${state.brand.brand_name} <${state.brand.brand_reply_email}>`;
    envelopeSubjectText.textContent = compiled.subject;
    envelopePreheader.textContent = state.message.preheader ?? state.brand.brand_tagline;

    const showDealBadge = state.includeGmailAnnotations && meta.gmailAnnotationType !== 'none';
    gmailDealBadge.hidden = !showDealBadge;
    if (showDealBadge) {
      gmailDealBadge.textContent =
        meta.gmailAnnotationType === 'promotion'
          ? 'Gmail Deal Card (JSON-LD)'
          : 'Gmail Event Schema (JSON-LD)';
    }

    const { audit } = compiled;
    const allPass = audit.score === audit.maxScore && compiled.unresolvedTokens.length === 0;
    healthPill.textContent = `${audit.score}/${audit.maxScore} Ready · ${audit.kbSize} KB`;
    healthPill.dataset.status = allPass ? 'ok' : 'warn';

    contrastBadgesEl.innerHTML = '';
    const ctaBadge = document.createElement('span');
    ctaBadge.className = 'contrast-badge';
    ctaBadge.dataset.pass = String(audit.ctaContrast >= 4.5);
    ctaBadge.textContent = `CTA ${audit.ctaContrast}:1`;
    const bodyBadge = document.createElement('span');
    bodyBadge.className = 'contrast-badge';
    bodyBadge.dataset.pass = String(audit.bodyContrast >= 4.5);
    bodyBadge.textContent = `Body ${audit.bodyContrast}:1`;
    const darkBadge = document.createElement('span');
    darkBadge.className = 'contrast-badge';
    darkBadge.dataset.pass = String(
      audit.darkBodyContrast >= 4.5 && audit.darkAccentContrast >= 4.5
    );
    darkBadge.textContent = `Dark ${audit.darkBodyContrast}:1 / ${audit.darkAccentContrast}:1`;
    contrastBadgesEl.append(ctaBadge, bodyBadge, darkBadge);

    auditSummaryLabel.textContent = `${audit.score}/${audit.maxScore} passing (${audit.kbSize} KB)`;
    auditChecklistEl.innerHTML = '';
    for (const check of audit.checks) {
      const li = document.createElement('li');
      li.dataset.passed = String(check.passed);
      const info = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = check.label;
      const detail = document.createElement('span');
      detail.className = 'audit-detail';
      detail.textContent = check.detail;
      info.append(title, detail);
      const status = document.createElement('span');
      status.className = 'audit-status';
      status.textContent = check.passed ? 'PASS' : 'CHECK';
      li.append(info, status);
      auditChecklistEl.appendChild(li);
    }

    if (state.codeView !== 'source') {
      codeReadonlyOutput.textContent = getCodeSnippetForView(state.codeView);
    }
  }

  function renderCategoryFilters(): void {
    categoryFiltersEl.innerHTML = '';
    for (const category of TEMPLATE_CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = category;
      btn.dataset.active = String(state.activeCategory === category);
      btn.addEventListener('click', () => {
        state.activeCategory = category;
        renderCategoryFilters();
        renderTemplateGallery();
      });
      categoryFiltersEl.appendChild(btn);
    }
  }

  function selectTemplate(slug: string): void {
    const meta = getTemplateMeta(slug);
    state.activeSlug = meta.slug;
    state.customSourceHtml = getBundledTemplateHtml(meta.slug);
    state.message = defaultMessageForMeta(meta);
    state.includeGmailAnnotations = meta.gmailAnnotationType !== 'none';
    toggleGmailSchema.checked = state.includeGmailAnnotations;

    if (!state.lockBrandAcrossTemplates) {
      const preset = getBrandPreset(meta.recommendedPreset);
      state.brand = { ...meta.sampleBrand };
      state.palette = { ...preset.palette };
      state.activePresetId = preset.id;
      state.activeFontId = meta.recommendedFont;
      syncBrandInputs();
      renderBrandPresets();
      renderColorControls();
      renderCornerStyles();
      renderFontPresets();
    }

    codeEditor?.setValue(state.customSourceHtml);
    renderTemplateGallery();
    renderMessageEditor();
    renderPreviewAndAudit();
  }

  function renderTemplateGallery(): void {
    templateGalleryEl.innerHTML = '';
    const filtered =
      state.activeCategory === 'All'
        ? TEMPLATE_CATALOG
        : TEMPLATE_CATALOG.filter((item) => item.category === state.activeCategory);

    for (const item of filtered) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'template-card';
      card.dataset.selected = String(item.slug === state.activeSlug);

      const top = document.createElement('div');
      top.className = 'card-top';
      const title = document.createElement('span');
      title.className = 'card-title';
      title.textContent = item.name;
      const badge = document.createElement('span');
      badge.className = 'card-badge';
      badge.textContent = item.category;
      top.append(title, badge);

      const vertical = document.createElement('span');
      vertical.className = 'card-vertical';
      vertical.textContent = item.smbVertical;

      const desc = document.createElement('p');
      desc.className = 'card-desc';
      desc.textContent = item.description;

      card.append(top, vertical, desc);
      card.addEventListener('click', () => selectTemplate(item.slug));
      templateGalleryEl.appendChild(card);
    }
  }

  function syncBrandInputs(): void {
    brandNameInput.value = state.brand.brand_name;
    brandTaglineInput.value = state.brand.brand_tagline;
    brandWebsiteInput.value = state.brand.brand_website_url;
    brandEmailInput.value = state.brand.brand_reply_email;
    brandAddressInput.value = state.brand.brand_address;
    emailLangSelect.value = state.lang;
    toggleLockBrand.checked = state.lockBrandAcrossTemplates;
    toggleWebFonts.checked = state.includeWebFonts;
    toggleGmailSchema.checked = state.includeGmailAnnotations;
  }

  function renderBrandPresets(): void {
    brandPresetsGrid.innerHTML = '';
    for (const preset of BRAND_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-card';
      btn.dataset.selected = String(preset.id === state.activePresetId);

      const swatches = document.createElement('div');
      swatches.className = 'swatch-row';
      for (const hex of [
        preset.palette.color_primary,
        preset.palette.color_secondary,
        preset.palette.color_background,
        preset.palette.color_dark_surface,
      ]) {
        const dot = document.createElement('span');
        dot.className = 'swatch';
        dot.style.backgroundColor = hex;
        swatches.appendChild(dot);
      }

      const name = document.createElement('span');
      name.className = 'preset-name';
      name.textContent = preset.name;
      const sub = document.createElement('span');
      sub.className = 'preset-sub';
      sub.textContent = preset.tagline;

      btn.append(swatches, name, sub);
      btn.addEventListener('click', () => {
        state.activePresetId = preset.id;
        state.palette = { ...preset.palette };
        state.activeFontId = preset.defaultFont;
        state.lockBrandAcrossTemplates = true;
        toggleLockBrand.checked = true;
        saveBrandKit(state);
        renderBrandPresets();
        renderColorControls();
        renderCornerStyles();
        renderFontPresets();
        renderPreviewAndAudit();
      });
      brandPresetsGrid.appendChild(btn);
    }
  }

  function renderColorPickerGroup(
    container: HTMLElement,
    colorDefs: { key: keyof BrandPalette; label: string }[],
    isDarkGroup: boolean
  ): void {
    container.innerHTML = '';
    for (const def of colorDefs) {
      const wrap = document.createElement('div');
      wrap.className = 'field';
      const label = document.createElement('label');
      label.textContent = def.label;
      const row = document.createElement('div');
      row.className = 'color-input-row';

      const currentHex = String(state.palette[def.key] ?? (isDarkGroup ? '#141B26' : '#1D4ED8'));
      const picker = document.createElement('input');
      picker.type = 'color';
      picker.value = currentHex;
      picker.setAttribute('aria-label', `${def.label} color picker`);

      const hexInput = document.createElement('input');
      hexInput.type = 'text';
      hexInput.value = currentHex;
      hexInput.maxLength = 7;

      const applyHex = (val: string) => {
        if (/^#[0-9a-fA-F]{6}$/.test(val)) {
          state.palette[def.key] = val.toUpperCase();
          if (def.key === 'color_primary') {
            delete state.palette.color_dark_accent;
            delete state.palette.color_dark_cta_bg;
            delete state.palette.color_dark_cta_text;
          }
          state.activePresetId = 'custom';
          state.lockBrandAcrossTemplates = true;
          toggleLockBrand.checked = true;
          if (isDarkGroup && !state.emailDarkMode) {
            state.emailDarkMode = true;
            syncPreviewButtons();
          }
          picker.value = val;
          hexInput.value = val.toUpperCase();
          saveBrandKit(state);
          renderBrandPresets();
          renderPreviewAndAudit();
        }
      };

      picker.addEventListener('input', () => applyHex(picker.value));
      hexInput.addEventListener('change', () => applyHex(hexInput.value.trim()));

      row.append(picker, hexInput);
      wrap.append(label, row);
      container.appendChild(wrap);
    }
  }

  function renderColorControls(): void {
    renderColorPickerGroup(
      colorControlsEl,
      [
        { key: 'color_primary', label: 'Primary / CTA' },
        { key: 'color_secondary', label: 'Accent Tint' },
        { key: 'color_background', label: 'Canvas Background' },
        { key: 'color_surface', label: 'Card Surface' },
        { key: 'color_text', label: 'Heading & Body Text' },
        { key: 'color_muted', label: 'Muted Secondary Text' },
      ],
      false
    );

    renderColorPickerGroup(
      darkColorControlsEl,
      [
        { key: 'color_dark_bg', label: 'Dark Canvas' },
        { key: 'color_dark_surface', label: 'Dark Card Surface' },
        { key: 'color_dark_elevated', label: 'Dark Callout Box' },
        { key: 'color_dark_text', label: 'Dark Body Text' },
      ],
      true
    );
  }

  function renderCornerStyles(): void {
    cornerSegmentedEl.innerHTML = '';
    for (const style of CORNER_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = style.label;
      const isSelected =
        state.palette.border_radius === style.border_radius &&
        state.palette.button_radius === style.button_radius;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.addEventListener('click', () => {
        state.palette.border_radius = style.border_radius;
        state.palette.button_radius = style.button_radius;
        saveBrandKit(state);
        renderCornerStyles();
        renderPreviewAndAudit();
      });
      cornerSegmentedEl.appendChild(btn);
    }
  }

  function renderFontPresets(): void {
    fontPresetsGrid.innerHTML = '';
    for (const font of FONT_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'font-card';
      btn.dataset.selected = String(font.id === state.activeFontId);

      const sample = document.createElement('div');
      sample.className = 'font-sample';
      sample.style.fontFamily = font.font_heading;
      sample.textContent = `${font.name} — Aa Bb Cc`;

      const meta = document.createElement('div');
      meta.className = 'font-meta';
      meta.textContent = font.description;

      btn.append(sample, meta);
      btn.addEventListener('click', () => {
        state.activeFontId = font.id;
        state.lockBrandAcrossTemplates = true;
        toggleLockBrand.checked = true;
        saveBrandKit(state);
        renderFontPresets();
        renderPreviewAndAudit();
      });
      fontPresetsGrid.appendChild(btn);
    }
  }

  function renderMessageEditor(): void {
    const meta = getActiveMeta();
    tipBannerEl.textContent = `SMB Best Practice: ${meta.bestPracticeTip}`;
    messageFieldsContainer.innerHTML = '';

    const groups = new Map<string, typeof meta.fields>();
    for (const field of meta.fields) {
      const list = groups.get(field.group) ?? [];
      list.push(field);
      groups.set(field.group, list);
    }

    // Add any custom {{tokens}} discovered from CodeMirror edits or uploaded HTML
    const knownKeys = new Set(meta.fields.map((f) => f.key));
    const customKeys = extractTokens(state.customSourceHtml).filter(
      (token) => !RESERVED_SYSTEM_TOKENS.has(token) && !knownKeys.has(token)
    );
    if (customKeys.length > 0) {
      groups.set(
        'Custom Tokens',
        customKeys.map((key) => ({
          key,
          label: `{{${key}}}`,
          type: /(_url|_link)$/i.test(key) ? 'url' : 'text',
          group: 'Custom Tokens',
          defaultValue: state.message[key] ?? '',
        }))
      );
    }

    for (const [groupName, fields] of groups.entries()) {
      const groupWrap = document.createElement('div');
      groupWrap.className = 'field-group';
      const title = document.createElement('h3');
      title.className = 'section-title';
      title.textContent = groupName;
      groupWrap.appendChild(title);

      for (const field of fields) {
        const fieldWrap = document.createElement('div');
        fieldWrap.className = 'field';
        const label = document.createElement('label');
        label.textContent = field.label;

        const input =
          field.type === 'multiline'
            ? document.createElement('textarea')
            : document.createElement('input');
        if (input instanceof HTMLInputElement) {
          input.type = field.type === 'url' ? 'url' : 'text';
        }
        input.value = state.message[field.key] ?? field.defaultValue;
        input.addEventListener('input', () => {
          state.message[field.key] = input.value;
          renderPreviewAndAudit();
        });

        fieldWrap.append(label, input);
        groupWrap.appendChild(fieldWrap);
      }

      messageFieldsContainer.appendChild(groupWrap);
    }
  }

  // Populate language dropdown
  for (const langOpt of SUPPORTED_LANGUAGES) {
    const option = document.createElement('option');
    option.value = langOpt.code;
    option.textContent = langOpt.label;
    emailLangSelect.appendChild(option);
  }

  // Wire Studio tabs
  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab as StudioTab;
      state.activeTab = target;
      document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) => {
        b.setAttribute('aria-selected', String(b.dataset.tab === target));
      });
      document.querySelectorAll<HTMLElement>('.tab-panel').forEach((panel) => {
        panel.dataset.active = String(panel.id === `panel-${target}`);
      });
      if (target === 'code') {
        updateCodeViewDisplay();
      }
    });
  });

  // Wire Brand inputs
  const bindBrandField = (input: HTMLInputElement, key: keyof BrandIdentity) => {
    input.addEventListener('input', () => {
      state.brand[key] = input.value;
      state.lockBrandAcrossTemplates = true;
      toggleLockBrand.checked = true;
      saveBrandKit(state);
      renderPreviewAndAudit();
    });
  };
  bindBrandField(brandNameInput, 'brand_name');
  bindBrandField(brandTaglineInput, 'brand_tagline');
  bindBrandField(brandWebsiteInput, 'brand_website_url');
  bindBrandField(brandEmailInput, 'brand_reply_email');
  bindBrandField(brandAddressInput, 'brand_address');

  emailLangSelect.addEventListener('change', () => {
    state.lang = emailLangSelect.value as EmailLanguage;
    renderPreviewAndAudit();
  });

  toggleLockBrand.addEventListener('change', () => {
    state.lockBrandAcrossTemplates = toggleLockBrand.checked;
    saveBrandKit(state);
  });

  toggleWebFonts.addEventListener('change', () => {
    state.includeWebFonts = toggleWebFonts.checked;
    renderPreviewAndAudit();
  });

  toggleGmailSchema.addEventListener('change', () => {
    state.includeGmailAnnotations = toggleGmailSchema.checked;
    renderPreviewAndAudit();
  });

  // Wire Reset Copy
  requireEl<HTMLButtonElement>('btn-reset-copy').addEventListener('click', () => {
    state.message = defaultMessageForMeta(getActiveMeta());
    renderMessageEditor();
    renderPreviewAndAudit();
    showToast('Message copy reset to template default.');
  });

  // Wire Code View Switcher
  document.querySelectorAll<HTMLButtonElement>('#code-view-switcher .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.codeView = chip.dataset.codeView as CodeViewMode;
      document.querySelectorAll<HTMLButtonElement>('#code-view-switcher .chip').forEach((c) => {
        c.dataset.active = String(c.dataset.codeView === state.codeView);
      });
      updateCodeViewDisplay();
    });
  });

  requireEl<HTMLButtonElement>('btn-copy-active-code').addEventListener('click', async () => {
    const content = getCodeSnippetForView(state.codeView);
    const ok = await copyToClipboard(content);
    showToast(ok ? 'Copied current code view to clipboard.' : 'Clipboard copy failed.');
  });

  // Wire Studio UI Light/Dark toggle
  btnStudioTheme.addEventListener('click', () => {
    applyStudioTheme(state.studioTheme === 'dark' ? 'light' : 'dark', true);
  });

  if (typeof window.matchMedia === 'function') {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', (event) => {
      try {
        if (!window.localStorage.getItem(UI_THEME_STORAGE_KEY)) {
          applyStudioTheme(event.matches ? 'dark' : 'light', false);
        }
      } catch {
        applyStudioTheme(event.matches ? 'dark' : 'light', false);
      }
    });
  }

  // Wire Preview Toolbar controls
  const btnDesktop = requireEl<HTMLButtonElement>('btn-view-desktop');
  const btnMobile = requireEl<HTMLButtonElement>('btn-view-mobile');
  const btnEmailLight = requireEl<HTMLButtonElement>('btn-email-light');
  const btnEmailDark = requireEl<HTMLButtonElement>('btn-email-dark');
  const btnBlockImages = requireEl<HTMLButtonElement>('btn-block-images');

  const syncPreviewButtons = () => {
    btnDesktop.setAttribute('aria-pressed', String(state.viewport === 'desktop'));
    btnMobile.setAttribute('aria-pressed', String(state.viewport === 'mobile'));
    btnEmailLight.setAttribute('aria-pressed', String(!state.emailDarkMode));
    btnEmailDark.setAttribute('aria-pressed', String(state.emailDarkMode));
    btnBlockImages.setAttribute('aria-pressed', String(state.blockImages));
  };

  btnDesktop.addEventListener('click', () => {
    state.viewport = 'desktop';
    syncPreviewButtons();
    renderPreviewAndAudit();
  });
  btnMobile.addEventListener('click', () => {
    state.viewport = 'mobile';
    syncPreviewButtons();
    renderPreviewAndAudit();
  });
  btnEmailLight.addEventListener('click', () => {
    state.emailDarkMode = false;
    syncPreviewButtons();
    renderPreviewAndAudit();
  });
  btnEmailDark.addEventListener('click', () => {
    state.emailDarkMode = true;
    syncPreviewButtons();
    renderPreviewAndAudit();
  });
  btnBlockImages.addEventListener('click', () => {
    state.blockImages = !state.blockImages;
    syncPreviewButtons();
    renderPreviewAndAudit();
  });

  espSelect.addEventListener('change', () => {
    state.espFormat = espSelect.value as EspFormat;
    renderPreviewAndAudit();
  });

  // Export & Download buttons
  requireEl<HTMLButtonElement>('btn-copy-html-top').addEventListener('click', async () => {
    if (!latestCompiled) return;
    const ok = await copyToClipboard(latestCompiled.html);
    showToast(ok ? 'Compiled HTML copied to clipboard.' : 'Clipboard copy failed.');
  });

  requireEl<HTMLButtonElement>('btn-download-html').addEventListener('click', () => {
    if (!latestCompiled) return;
    downloadFile(`${state.activeSlug}-${state.espFormat}.html`, latestCompiled.html, 'text/html');
    showToast(`Downloaded ${state.activeSlug}-${state.espFormat}.html`);
  });

  requireEl<HTMLButtonElement>('btn-download-txt').addEventListener('click', () => {
    if (!latestCompiled) return;
    downloadFile(`${state.activeSlug}.txt`, latestCompiled.plainText, 'text/plain');
    showToast(`Downloaded ${state.activeSlug}.txt`);
  });

  // W3C Design Tokens Export / Import
  requireEl<HTMLButtonElement>('btn-export-tokens').addEventListener('click', () => {
    const tokens = exportW3cDesignTokens({
      brand: state.brand,
      palette: state.palette,
      fontPreset: getFontPreset(state.activeFontId),
    });
    const slug = state.brand.brand_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadFile(
      `${slug || 'brand-kit'}.tokens.json`,
      `${JSON.stringify(tokens, null, 2)}\n`,
      'application/json'
    );
    showToast('Exported W3C Design Tokens (.tokens.json).');
  });

  requireEl<HTMLInputElement>('input-import-tokens').addEventListener('change', async (event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const imported = importW3cDesignTokens(await file.text());
      state.brand = { ...state.brand, ...imported.brand };
      state.palette = { ...state.palette, ...imported.palette };
      if (imported.fontPresetId) {
        state.activeFontId = imported.fontPresetId;
      }
      state.activePresetId = 'custom';
      state.lockBrandAcrossTemplates = true;
      saveBrandKit(state);
      syncBrandInputs();
      renderBrandPresets();
      renderColorControls();
      renderCornerStyles();
      renderFontPresets();
      renderPreviewAndAudit();
      showToast(`Imported W3C Design Tokens from ${file.name}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to import tokens JSON.');
    } finally {
      input.value = '';
    }
  });

  // Upload custom HTML template (auto-upgrading 2020 single-brace {tokens})
  requireEl<HTMLInputElement>('input-upload-html').addEventListener('change', async (event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      state.customSourceHtml = upgradeLegacyPlaceholders(raw);
      codeEditor?.setValue(state.customSourceHtml);
      syncDiscoveredCustomTokens();
      renderMessageEditor();
      renderPreviewAndAudit();
      showToast(
        `Loaded custom template "${file.name}" (${extractTokens(state.customSourceHtml).length} tokens)`
      );
    } finally {
      input.value = '';
    }
  });

  // Shareable URL hash link
  requireEl<HTMLButtonElement>('btn-share-link').addEventListener('click', async () => {
    const params = new URLSearchParams();
    params.set('template', state.activeSlug);
    if (state.activePresetId !== 'custom') params.set('preset', state.activePresetId);
    params.set('font', state.activeFontId);
    if (state.lang !== 'en') params.set('lang', state.lang);
    params.set('ui', state.studioTheme);
    if (state.emailDarkMode) params.set('dark', '1');
    if (state.viewport === 'mobile') params.set('viewport', 'mobile');
    window.location.hash = params.toString();
    const ok = await copyToClipboard(window.location.href);
    showToast(ok ? 'Shareable preset link copied!' : 'Updated URL hash.');
  });

  // Initial render pass
  applyStudioTheme(state.studioTheme, false);
  syncBrandInputs();
  syncPreviewButtons();
  renderCategoryFilters();
  renderTemplateGallery();
  renderBrandPresets();
  renderColorControls();
  renderCornerStyles();
  renderFontPresets();
  renderMessageEditor();
  renderPreviewAndAudit();
}

bootstrapStudio();
