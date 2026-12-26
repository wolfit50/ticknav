/**
 * 轻量零依赖国际化工具
 * 支持跟随浏览器语言自动识别，并提供类型安全的插值翻译函数与后端错误码映射
 */
import { en } from './en';
import { zhCN, type MessageKey } from './zh-CN';

export type LocaleSetting = 'auto' | 'zh-CN' | 'en';
export type ResolvedLocale = 'zh-CN' | 'en';

export type TranslateFn = (key: MessageKey, params?: Record<string, string | number>) => string;

const CATALOGS: Record<ResolvedLocale, Record<MessageKey, string>> = {
  'zh-CN': zhCN,
  en,
};

export function resolveLocale(
  setting: LocaleSetting,
  serverDefault: LocaleSetting = 'auto',
  fallbackLocale: ResolvedLocale = 'zh-CN'
): ResolvedLocale {
  const effective = setting === 'auto' ? serverDefault : setting;
  if (effective === 'zh-CN' || effective === 'en') return effective;

  if (typeof navigator !== 'undefined') {
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('zh')) return 'zh-CN';
    if (lang) return 'en';
  }
  return fallbackLocale;
}

export function createTranslator(locale: ResolvedLocale): TranslateFn {
  const dict = CATALOGS[locale];
  return (key, params) => {
    let text: string = dict[key] ?? zhCN[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  };
}

/**
 * 优先根据后端返回的语义错误码进行多语言提示翻译
 */
export function translateApiError(err: unknown, t: TranslateFn, fallbackKey: MessageKey): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string') {
      const msgKey = `error.${code}` as MessageKey;
      if (msgKey in zhCN) {
        return t(msgKey);
      }
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return t(fallbackKey);
}

export type { MessageKey };
