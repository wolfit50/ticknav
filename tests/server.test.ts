/**
 * TickNav 服务端核心逻辑与安全防护集成测试
 * 使用 Node 22 内置 node:test 与 node:assert，零额外测试框架依赖
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../server/app.js';
import { getPassword, resetAuthStateForTest } from '../server/auth.js';
import { parseFooterLinks } from '../server/config.js';
import { closeDb, getFaviconDataDir } from '../server/db.js';
import { parseMarkdownBookmarks, seedFromMarkdownIfEmpty } from '../server/import-md.js';
import { escapeHtml, isSafeHttpUrl, isSafeIconUrl } from '../server/validation.js';

let tempDir: string;

before(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ticknav-test-'));
  process.env.DATA_DIR = tempDir;
  process.env.NAV_PASSWORD = 'TestPassword#2026';
  process.env.COOKIE_SECRET = 'test-cookie-secret-key';
  process.env.SITE_TITLE = 'TickNav Demo';
  process.env.FOOTER_LINKS = 'Docs|https://example.com/docs,Bad|javascript:alert(1)';
  resetAuthStateForTest();
});

after(() => {
  closeDb();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('安全校验与配置解析', () => {
  it('仅放行 http/https 网址并拦截危险协议', () => {
    assert.equal(isSafeHttpUrl('https://github.com'), true);
    assert.equal(isSafeHttpUrl('http://192.168.1.1:8080'), true);
    assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
    assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isSafeHttpUrl('not-a-url'), false);
  });

  it('仅放行安全的本地图标路径或 http(s) 图标地址', () => {
    assert.equal(isSafeIconUrl(''), true);
    assert.equal(isSafeIconUrl('/icons/app.webp'), true);
    assert.equal(isSafeIconUrl('/favicons/github.com.png'), true);
    assert.equal(isSafeIconUrl('https://example.com/logo.png'), true);
    assert.equal(isSafeIconUrl('/icons/../../etc/passwd'), false);
    assert.equal(isSafeIconUrl('javascript:alert(1)'), false);
  });

  it('正确转义 HTML 特殊字符', () => {
    assert.equal(escapeHtml('<script>"a"&\'b\'</script>'), '&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;');
  });

  it('解析页脚链接时同时支持简写与 JSON，并自动过滤不安全协议', () => {
    const simple = parseFooterLinks('GitHub|https://github.com,XSS|javascript:alert(1)');
    assert.deepEqual(simple, [{ label: 'GitHub', href: 'https://github.com' }]);

    const json = parseFooterLinks('[{"label":"Blog","href":"https://example.com"},{"label":"Bad","href":"data:text/html,x"}]');
    assert.deepEqual(json, [{ label: 'Blog', href: 'https://example.com' }]);
  });

  it('解析 Markdown 书签时跳过不安全协议与非法图标', () => {
    const parsed = parseMarkdownBookmarks(`
## 分组A
- [安全站点](https://example.com) - 正常描述 {pinned} {public}
- [恶意链接](javascript:alert(1)) - 应当被忽略
- [非法图标](https://example.org) - 描述 {icon:javascript:alert(1)}
`);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].isPinned, true);
    assert.equal(parsed[0].isPublic, true);
    assert.equal(parsed[0].subCategory, '分组A');
    assert.equal(parsed[1].icon, undefined);
  });
});

describe('API 路由、鉴权与安全防护', () => {
  it('支持健康检查与自动导入示例种子', async () => {
    const seeded = seedFromMarkdownIfEmpty(true);
    assert.ok(seeded.categories >= 4);
    assert.ok(seeded.bookmarks >= 15);

    const app = createApp();
    const res = await app.request('/api/health');
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; status: string };
    assert.equal(body.ok, true);
    assert.equal(body.status, 'healthy');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });

  it('未登录仅返回公开书签与站点配置，拦截未授权写操作', async () => {
    const app = createApp();
    const navRes = await app.request('/api/nav');
    assert.equal(navRes.status, 200);
    const nav = (await navRes.json()) as {
      authenticated: boolean;
      site: { title: string; footerLinks: Array<{ label: string; href: string }> };
      bookmarks: Array<{ isPublic: boolean }>;
    };
    assert.equal(nav.authenticated, false);
    assert.equal(nav.site.title, 'TickNav Demo');
    assert.deepEqual(nav.site.footerLinks, [{ label: 'Docs', href: 'https://example.com/docs' }]);
    assert.ok(nav.bookmarks.length > 0);
    assert.ok(nav.bookmarks.every((b) => b.isPublic));

    const writeRes = await app.request('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '未授权分类' }),
    });
    assert.equal(writeRes.status, 401);
  });

  it('支持登录、完整书签/分类 CRUD、URL 协议拦截与跨站 Origin 拦截', async () => {
    const app = createApp();
    const loginRes = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'TestPassword#2026' }),
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie');
    assert.ok(setCookie && setCookie.includes('ticknav_auth_token='));
    const cookieHeader = setCookie.split(';')[0];

    // 跨站 Origin 拦截（CSRF 防护）
    const csrfRes = await app.request('/api/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Host: 'localhost:4322',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ title: 'CSRF Test' }),
    });
    assert.equal(csrfRes.status, 403);

    // 创建分类
    const catRes = await app.request('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ title: '测试分类', icon: 'code' }),
    });
    assert.equal(catRes.status, 201);
    const { category } = (await catRes.json()) as { category: { id: string } };

    // 拦截非法协议书签
    const badBmRes = await app.request('/api/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ title: 'XSS', url: 'javascript:alert(1)', categoryId: category.id }),
    });
    assert.equal(badBmRes.status, 400);

    // 拦截不存在的分类 ID（避免外键约束 500）
    const badCatBmRes = await app.request('/api/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ title: 'Orphan', url: 'https://example.com', categoryId: 'non-existent' }),
    });
    assert.equal(badCatBmRes.status, 400);

    // 正常创建、置顶、删除书签与删除分类
    const bmRes = await app.request('/api/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({
        title: 'Example',
        url: 'https://example.com',
        desc: '测试站点',
        categoryId: category.id,
        isPinned: false,
        isPublic: false,
      }),
    });
    assert.equal(bmRes.status, 201);
    const { bookmark } = (await bmRes.json()) as { bookmark: { id: number } };

    const pinRes = await app.request(`/api/bookmarks/${bookmark.id}/pin`, {
      method: 'PATCH',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(pinRes.status, 200);
    const pinData = (await pinRes.json()) as { bookmark: { isPinned: boolean } };
    assert.equal(pinData.bookmark.isPinned, true);

    const delBmRes = await app.request(`/api/bookmarks/${bookmark.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(delBmRes.status, 200);

    const delCatRes = await app.request(`/api/categories/${category.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(delCatRes.status, 200);
  });

  it('连续登录失败触发 429 速率限制', async () => {
    resetAuthStateForTest();
    const app = createApp();
    for (let i = 0; i < 5; i++) {
      const res = await app.request('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'wrong-password' }),
      });
      assert.equal(res.status, 401);
    }
    const blockedRes = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'TestPassword#2026' }),
    });
    assert.equal(blockedRes.status, 429);
    assert.ok(blockedRes.headers.get('retry-after'));
  });

  it('SVG Favicon 返回沙箱 CSP 安全响应头', async () => {
    const faviconDir = getFaviconDataDir();
    fs.mkdirSync(faviconDir, { recursive: true });
    fs.writeFileSync(path.join(faviconDir, 'demo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');

    const app = createApp();
    const res = await app.request('/favicons/demo.svg');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/svg+xml');
    assert.ok(res.headers.get('content-security-policy')?.includes('sandbox'));
  });

  it('未设置 NAV_PASSWORD 时自动生成随机强密码并持久化', () => {
    const savedEnvPwd = process.env.NAV_PASSWORD;
    delete process.env.NAV_PASSWORD;
    resetAuthStateForTest();
    try {
      const first = getPassword();
      assert.ok(first.length >= 12);
      assert.match(first, /^[A-Za-z0-9_-]+$/);
      resetAuthStateForTest();
      const second = getPassword();
      assert.equal(second, first);
    } finally {
      process.env.NAV_PASSWORD = savedEnvPwd;
      resetAuthStateForTest();
    }
  });
});
