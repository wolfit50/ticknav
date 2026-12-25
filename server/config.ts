/**
 * 运行时配置模块
 * 统一从环境变量读取站点品牌、页脚链接与服务参数，实现零改代码自托管部署
 */
import path from 'node:path';
import { isSafeHttpUrl } from './validation.js';

export interface FooterLink {
  label: string;
  href: string;
}

export type LocaleSetting = 'auto' | 'zh-CN' | 'en';

export interface SiteConfig {
  title: string;
  subtitle: string;
  publicSubtitle: string;
  description: string;
  defaultLocale: LocaleSetting;
  footerCopyright: string;
  footerCopyrightUrl: string;
  footerLinks: FooterLink[];
}

const DEFAULT_FOOTER_LINKS: FooterLink[] = [
  { label: 'GitHub', href: 'https://github.com/wolfit50/ticknav' },
];

/**
 * 解析页脚链接环境变量
 * 同时支持 JSON 数组（[{"label":"GitHub","href":"https://..."}]）
 * 与简写格式（GitHub|https://github.com,Blog|https://example.com）
 */
export function parseFooterLinks(raw?: string): FooterLink[] {
  if (raw === undefined) return DEFAULT_FOOTER_LINKS;
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (item): item is FooterLink =>
              Boolean(item) &&
              typeof item.label === 'string' &&
              typeof item.href === 'string' &&
              item.label.trim().length > 0 &&
              isSafeHttpUrl(item.href)
          )
          .map((item) => ({
            label: item.label.trim(),
            href: item.href.trim(),
          }));
      }
    } catch {
      return [];
    }
  }

  return trimmed
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const sepIdx = entry.indexOf('|');
      if (sepIdx <= 0) return null;
      const label = entry.slice(0, sepIdx).trim();
      const href = entry.slice(sepIdx + 1).trim();
      if (!label || !isSafeHttpUrl(href)) return null;
      return { label, href };
    })
    .filter((item): item is FooterLink => item !== null);
}

export function parseDefaultLocale(raw?: string): LocaleSetting {
  const value = raw?.trim().toLowerCase();
  if (value === 'zh-cn' || value === 'zh') return 'zh-CN';
  if (value === 'en' || value === 'en-us' || value === 'en-gb') return 'en';
  return 'auto';
}

/**
 * 读取面向前端展示的站点配置（不含任何密钥信息）
 * subtitle / publicSubtitle / description 未通过环境变量显式指定时返回空串，由前端按语言回退默认值
 */
export function getSiteConfig(): SiteConfig {
  const title = process.env.SITE_TITLE?.trim() || 'TickNav';
  const subtitle = process.env.SITE_SUBTITLE?.trim() || '';
  const publicSubtitle = process.env.SITE_PUBLIC_SUBTITLE?.trim() || '';
  const description = process.env.SITE_DESCRIPTION?.trim() || '';
  const defaultLocale = parseDefaultLocale(process.env.DEFAULT_LOCALE);
  const footerCopyright = process.env.FOOTER_COPYRIGHT?.trim() || '';
  const rawCopyrightUrl = process.env.FOOTER_COPYRIGHT_URL?.trim() || '';
  const footerCopyrightUrl = isSafeHttpUrl(rawCopyrightUrl) ? rawCopyrightUrl : '';
  const footerLinks = parseFooterLinks(process.env.FOOTER_LINKS);

  return {
    title,
    subtitle,
    publicSubtitle,
    description,
    defaultLocale,
    footerCopyright,
    footerCopyrightUrl,
    footerLinks,
  };
}

export function getDataDir(): string {
  return path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
}

export function getServerPort(): number {
  const parsed = Number(process.env.PORT);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : 4322;
}

export function getServerHost(): string {
  return process.env.HOST?.trim() || '0.0.0.0';
}

export function shouldTrustProxy(): boolean {
  return process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1';
}

export function shouldSeedOnEmpty(): boolean {
  return process.env.SEED_ON_EMPTY !== 'false' && process.env.SEED_ON_EMPTY !== '0';
}
