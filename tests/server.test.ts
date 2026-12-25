/**
 * TickNav 服务端核心逻辑与安全防护集成测试
 * 使用 Node 24 内置 node:test 与 node:assert，零额外测试框架依赖
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../server/app.js';
import { getPassword, resetAuthStateForTest } from '../server/auth.js';
import { parseDefaultLocale, parseFooterLinks } from '../server/config.js';
import { closeDb, getFaviconDataDir } from '../server/db.js';
import { parseMarkdownBookmarks, seedFromMarkdownIfEmpty } from '../server/import-md.js';
import { parseJsonBackup, parseMarkdownBackup, parseNetscapeHtml } from '../server/transfer.js';
import { escapeHtml, isSafeHttpUrl, isSafeIconUrl, normalizeUrlForDedup } from '../server/validation.js';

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

  it('正确解析 DEFAULT_LOCALE 与归一化去重 URL', () => {
    assert.equal(parseDefaultLocale('en-US'), 'en');
    assert.equal(parseDefaultLocale('zh-CN'), 'zh-CN');
    assert.equal(parseDefaultLocale('unknown'), 'auto');
    assert.equal(
      normalizeUrlForDedup('HTTPS://Example.COM:443/path/?a=1'),
      normalizeUrlForDedup('https://example.com/path?a=1')
    );
  });

  it('解析 Chrome/Firefox 导出的 Netscape HTML 书签并过滤危险协议', () => {
    const sampleHtml = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<DL><p>
  <DT><H3>Bookmarks Bar</H3>
  <DL><p>
    <DT><H3>Dev</H3>
    <DL><p>
      <DT><H3>Docs</H3>
      <DL><p>
        <DT><A HREF="https://hono.dev">Hono &amp; Friends</A>
        <DT><A HREF="javascript:alert(1)">Evil</A>
      </DL><p>
      <DT><A HREF="https://github.com/">GitHub</A>
    </DL><p>
    <DT><A HREF="https://example.com">Root Link</A>
  </DL><p>
</DL><p>`;
    const parsed = parseNetscapeHtml(sampleHtml, false);
    assert.equal(parsed.skippedInvalid, 1);
    assert.equal(parsed.bookmarks.length, 3);
    assert.deepEqual(parsed.categories.map((c) => c.title), ['Dev', 'Imported']);
    assert.equal(parsed.bookmarks[0].title, 'Hono & Friends');
    assert.equal(parsed.bookmarks[0].categoryTitle, 'Dev');
    assert.equal(parsed.bookmarks[0].subCategory, 'Docs');
    assert.equal(parsed.bookmarks[0].isPublic, false);
    assert.equal(parsed.bookmarks[1].subCategory, '');
    assert.equal(parsed.bookmarks[2].categoryTitle, 'Imported');
  });

  it('解析 JSON 与多分类 Markdown 备份时拦截非法协议', () => {
    const jsonParsed = parseJsonBackup(JSON.stringify({
      categories: [{ id: 'c1', title: 'Tools', icon: 'grid', sortOrder: 1 }],
      bookmarks: [
        { title: 'OK', url: 'https://example.com', categoryId: 'c1', icon: '/icons/ok.webp', isPublic: true },
        { title: 'Bad', url: 'javascript:alert(1)', categoryId: 'c1' },
      ],
    }));
    assert.equal(jsonParsed.bookmarks.length, 1);
    assert.equal(jsonParsed.skippedInvalid, 1);

    const mdParsed = parseMarkdownBackup(`
<!-- ticknav-category: {"id":"dev","title":"开发","icon":"code"} -->
# 开发
## 框架
- [React](https://react.dev) - UI 库 {pinned} {public}
- [Bad](javascript:alert(1)) - 忽略
`);
    assert.equal(mdParsed.categories.length, 1);
    assert.equal(mdParsed.bookmarks.length, 1);
    assert.equal(mdParsed.bookmarks[0].isPinned, true);
    assert.equal(mdParsed.bookmarks[0].isPublic, true);
    assert.equal(mdParsed.bookmarks[0].subCategory, '框架');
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

  it('支持导入导出闭环（JSON / Markdown / HTML 合并去重与覆盖重建）与权限校验', async () => {
    resetAuthStateForTest();
    const app = createApp();

    // 未登录访问导出/导入/排序必须返回 401 + 错误码
    const unauthExport = await app.request('/api/transfer/export?format=json');
    assert.equal(unauthExport.status, 401);
    assert.equal(((await unauthExport.json()) as { code: string }).code, 'UNAUTHORIZED');

    const unauthReorder = await app.request('/api/bookmarks/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [] }),
    });
    assert.equal(unauthReorder.status, 401);

    // 登录
    const loginRes = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'TestPassword#2026' }),
    });
    const cookieHeader = loginRes.headers.get('set-cookie')!.split(';')[0];

    // 先导出 JSON 与 Markdown
    const jsonExp = await app.request('/api/transfer/export?format=json', { headers: { Cookie: cookieHeader } });
    assert.equal(jsonExp.status, 200);
    assert.ok(jsonExp.headers.get('content-disposition')?.includes('.json'));
    const jsonText = await jsonExp.text();

    const mdExp = await app.request('/api/transfer/export?format=markdown', { headers: { Cookie: cookieHeader } });
    assert.equal(mdExp.status, 200);
    assert.ok(mdExp.headers.get('content-disposition')?.includes('.md'));
    const mdText = await mdExp.text();
    assert.ok(mdText.includes('ticknav-category'));

    // 畸形 JSON 导入应返回 400 + INVALID_FORMAT
    const badImport = await app.request('/api/transfer/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ format: 'json', content: '{not json', mode: 'merge' }),
    });
    assert.equal(badImport.status, 400);
    assert.equal(((await badImport.json()) as { code: string }).code, 'INVALID_FORMAT');

    // 合并模式重复导入 JSON 应全部去重跳过
    const dupImport = await app.request('/api/transfer/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ format: 'json', content: jsonText, mode: 'merge' }),
    });
    assert.equal(dupImport.status, 200);
    const dupStats = ((await dupImport.json()) as { stats: { bookmarksAdded: number; skippedDuplicates: number } }).stats;
    assert.equal(dupStats.bookmarksAdded, 0);
    assert.ok(dupStats.skippedDuplicates > 0);

    // 合并导入 HTML（默认私密）
    const htmlImport = await app.request('/api/transfer/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({
        format: 'html',
        mode: 'merge',
        defaultPublic: false,
        content: '<DL><DT><H3>ImportedFolder</H3><DL><DT><A HREF="https://unique-import.example">Unique</A></DL></DL>',
      }),
    });
    assert.equal(htmlImport.status, 200);
    const htmlStats = ((await htmlImport.json()) as { stats: { categoriesAdded: number; bookmarksAdded: number } }).stats;
    assert.equal(htmlStats.categoriesAdded, 1);
    assert.equal(htmlStats.bookmarksAdded, 1);

    // 验证覆盖重建 Markdown
    const replaceRes = await app.request('/api/transfer/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ format: 'markdown', content: mdText, mode: 'replace' }),
    });
    assert.equal(replaceRes.status, 200);
    const navAfter = (await (await app.request('/api/nav', { headers: { Cookie: cookieHeader } })).json()) as {
      bookmarks: Array<{ id: number; categoryId: string; subCategory: string; sortOrder: number; url: string }>;
    };
    assert.ok(!navAfter.bookmarks.some((b) => b.url === 'https://unique-import.example'));

    // 测试书签排序持久化与非法分类拦截
    const badReorder = await app.request('/api/bookmarks/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ items: [{ id: navAfter.bookmarks[0].id, categoryId: 'no-such-cat', sortOrder: 1 }] }),
    });
    assert.equal(badReorder.status, 400);
    assert.equal(((await badReorder.json()) as { code: string }).code, 'INVALID_CATEGORY');

    const [firstBm, secondBm] = navAfter.bookmarks;
    const reorderRes = await app.request('/api/bookmarks/reorder', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({
        items: [
          { id: secondBm.id, categoryId: firstBm.categoryId, subCategory: firstBm.subCategory, sortOrder: 1 },
          { id: firstBm.id, categoryId: firstBm.categoryId, subCategory: firstBm.subCategory, sortOrder: 2 },
        ],
      }),
    });
    assert.equal(reorderRes.status, 200);

    const navSorted = (await (await app.request('/api/nav', { headers: { Cookie: cookieHeader } })).json()) as {
      bookmarks: Array<{ id: number; categoryId: string; sortOrder: number }>;
    };
    const sameCat = navSorted.bookmarks.filter((b) => b.categoryId === firstBm.categoryId);
    assert.equal(sameCat[0].id, secondBm.id);
    assert.equal(sameCat[0].sortOrder, 1);
  });
});
