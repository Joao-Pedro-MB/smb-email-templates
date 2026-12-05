export type EmailLanguage = 'en' | 'pt-BR' | 'es';

export type TemplateCategory =
  | 'All'
  | 'Welcome'
  | 'Promotions'
  | 'Newsletters'
  | 'Service & Booking'
  | 'Retention & Growth';

export type TemplateFieldType = 'text' | 'multiline' | 'url';

export type EspFormat = 'static' | 'handlebars' | 'mailchimp' | 'brevo';

export type GmailAnnotationType = 'promotion' | 'reservation' | 'none';

export interface BrandIdentity {
  brand_name: string;
  brand_tagline: string;
  brand_monogram?: string;
  brand_website_url: string;
  brand_reply_email: string;
  brand_address: string;
  unsubscribe_url: string;
  preferences_url: string;
}

export interface BrandPalette {
  color_primary: string;
  color_primary_text?: string;
  color_secondary: string;
  color_background: string;
  color_surface: string;
  color_text: string;
  color_muted: string;
  border_radius: string;
  button_radius: string;
  color_dark_bg: string;
  color_dark_surface: string;
  color_dark_elevated: string;
  color_dark_text: string;
  color_dark_muted: string;
  color_dark_border: string;
  color_dark_accent?: string;
  color_dark_cta_bg?: string;
  color_dark_cta_text?: string;
}

export interface ResolvedBrandPalette extends BrandPalette {
  color_primary_text: string;
  color_dark_accent: string;
  color_dark_cta_bg: string;
  color_dark_cta_text: string;
}

export interface BrandPreset {
  id: string;
  name: string;
  tagline: string;
  defaultFont: string;
  palette: BrandPalette;
}

export interface FontPreset {
  id: string;
  name: string;
  description: string;
  font_heading: string;
  font_body: string;
  googleFontUrl: string;
}

export interface CornerStyle {
  id: string;
  label: string;
  border_radius: string;
  button_radius: string;
}

export interface TemplateFieldSchema {
  key: string;
  label: string;
  type: TemplateFieldType;
  group: string;
  defaultValue: string;
}

export interface TemplateCatalogItem {
  slug: string;
  name: string;
  category: Exclude<TemplateCategory, 'All'>;
  smbVertical: string;
  description: string;
  recommendedPreset: string;
  recommendedFont: string;
  bestPracticeTip: string;
  gmailAnnotationType: GmailAnnotationType;
  sampleBrand: BrandIdentity;
  fields: TemplateFieldSchema[];
}

export interface CompileOptions {
  espFormat?: EspFormat;
  includeWebFonts?: boolean;
  includeGmailAnnotations?: boolean;
  lang?: EmailLanguage;
  espDynamicKeys?: string[];
  templateMeta?: Pick<TemplateCatalogItem, 'slug' | 'gmailAnnotationType'>;
}

export interface CompileEmailInput {
  templateHtml: string;
  brand?: Partial<BrandIdentity>;
  palette?: Partial<BrandPalette>;
  fontPreset?: Partial<FontPreset>;
  message?: Record<string, string>;
  fieldSchemas?: TemplateFieldSchema[];
  options?: CompileOptions;
}

export interface AuditCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface EmailAuditReport {
  score: number;
  maxScore: number;
  byteSize: number;
  kbSize: number;
  gmailSafe: boolean;
  ctaContrast: number;
  bodyContrast: number;
  darkBodyContrast: number;
  darkAccentContrast: number;
  checks: AuditCheck[];
}

export interface CompiledEmailResult {
  html: string;
  plainText: string;
  subject: string;
  resolvedPalette: ResolvedBrandPalette;
  audit: EmailAuditReport;
  unresolvedTokens: string[];
}

export interface W3cTokenLeaf {
  $type: 'color' | 'fontFamily' | 'dimension' | 'string';
  $value: string;
  $description?: string;
}

export interface W3cDesignTokensFile {
  $schema: string;
  $description: string;
  brand: Record<string, W3cTokenLeaf>;
  color: {
    light: Record<string, W3cTokenLeaf>;
    dark: Record<string, W3cTokenLeaf>;
  };
  typography: {
    presetId: W3cTokenLeaf;
    heading: W3cTokenLeaf;
    body: W3cTokenLeaf;
  };
  radius: {
    card: W3cTokenLeaf;
    button: W3cTokenLeaf;
  };
}
