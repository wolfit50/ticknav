<div align="center">
  <img src="public/favicon.svg" alt="TickNav Logo" width="72" height="72" />
  <h1>TickNav</h1>
  <p><strong>基于 Node 24 原生 SQLite、Hono 与 React 的超轻量自托管极简导航站</strong></p>
  <p>
    <a href="https://nav.wilf.cn/"><img src="https://img.shields.io/badge/在线演示-nav.wilf.cn-0284c7.svg" alt="在线演示" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0284c7.svg" alt="MIT License" /></a>
    <img src="https://img.shields.io/badge/node-%3E%3D24.15-339933.svg" alt="Node 24+" />
    <img src="https://img.shields.io/badge/sqlite-built--in-003b57.svg" alt="Built-in SQLite" />
    <img src="https://img.shields.io/badge/memory-~35MB%20RSS-38bdf8.svg" alt="Low Memory" />
  </p>
  <p>
    <a href="README.md">English</a> · <strong>简体中文</strong> · <a href="https://nav.wilf.cn/">在线演示</a>
  </p>
</div>

---

## 界面预览

<table>
  <tr>
    <td align="center"><strong>深色模式（已解锁）</strong></td>
    <td align="center"><strong>浅色模式（公共视图）</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop-dark.png" alt="TickNav 桌面端深色模式" width="460" /></td>
    <td><img src="docs/screenshots/desktop-light.png" alt="TickNav 桌面端浅色模式" width="460" /></td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><strong>偏好设置与导入导出</strong></td>
    <td align="center"><strong>移动端浏览</strong></td>
    <td align="center"><strong>移动端管理模式</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop-settings.png" alt="TickNav 偏好设置与数据导入导出" width="400" /></td>
    <td><img src="docs/screenshots/mobile-dark.png" alt="TickNav 移动端浏览视图" width="180" /></td>
    <td><img src="docs/screenshots/mobile-edit.png" alt="TickNav 移动端管理模式" width="180" /></td>
  </tr>
</table>

---

## 核心特性

- **极致轻量（~35MB 内存、零外部数据库）**：直接使用 Node 24 内置 `node:sqlite`（WAL 模式），后端通过 esbuild 打包为单一 `dist/server.mjs`，生产容器零 `node_modules`。
- **本地快照秒开**：浏览器端缓存导航快照并在后台静默同步最新数据，作为浏览器新标签页毫秒级呈现。
- **公私分级访问**：对外可展示精选 `{public}` 书签，个人常用与家庭内网服务默认锁定在 HttpOnly 鉴权会话之后。
- **纯净桌面级交互**：卡片零多余操作按钮，右键任意书签或分类标题即可置顶、编辑、调序或删除；吸顶分类胶囊带 Scrollspy 滚动跟随与移动端自动居中。
- **自动本地化 Favicon**：新增书签时后台异步拉取图标并落盘至 `DATA_DIR/favicons`，内网或无图标站点自动降级为渐变首字母 SVG。
- **键盘优先体验**：`/` 毫秒级过滤、`L` 解锁、`N` 新建书签、`S` 偏好设置、`Esc` 一键退出。
- **深海黑曜石 & 冰川青设计**：支持深色 / 浅色 / 跟随系统三态切换、隐藏说明紧凑模式以及移动端双列工整网格。
- **纯环境变量配置化**：站点标题、副标题、简介、默认语言、页脚版权与外链全部通过环境变量定制，无需修改任何源码。
- **数据导入与导出（HTML / JSON / Markdown）**：支持从 Chrome / Edge / Firefox / Safari 导出的 HTML 书签文件一键迁移（合并去重 / 覆盖重建），并可随时无损导出 JSON 或 Markdown 备份。
- **管理模式与拖拽排序**：默认浏览视图保持零冗余干扰；解锁后开启「管理模式」，即可使用移动端触控友好按钮或原生拖拽手柄调整书签与分类顺序（支持跨子分组/跨分类）。
- **中英文双语国际化（i18n）**：零依赖类型安全词典，默认跟随浏览器语言自动识别，可在偏好设置中即时切换。

---

## 快速开始（Docker）

### 方式一：一行命令启动

```bash
docker run -d \
  --name ticknav \
  --restart unless-stopped \
  -p 4322:4322 \
  -e NAV_PASSWORD="your-strong-password" \
  -e SITE_TITLE="TickNav" \
  -v $(pwd)/data:/app/data \
  ghcr.io/wolfit50/ticknav:latest
```

### 方式二：Docker Compose（推荐）

下载 [`docker-compose.yml`](docker-compose.yml)（可参考 [`.env.example`](.env.example) 创建 `.env`），然后执行：

```bash
docker compose up -d
```

打开浏览器访问 `http://localhost:4322` 即可使用。

> **首次启动安全提示**：如果未配置 `NAV_PASSWORD`，TickNav 会在首次启动时自动生成随机强密码并持久化到 `DATA_DIR/.generated-password`（权限 `0600`），同时在启动日志中打印一次（可通过 `docker logs ticknav` 查看）。

---

## 环境变量说明

| 环境变量 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `NAV_PASSWORD` | *（首次启动自动生成）* | 解锁私密书签与在线编辑密码。 |
| `COOKIE_SECRET` | *（自动生成持久化）* | 会话 Cookie 的 HMAC-SHA256 签名密钥，未设置时持久化在 `DATA_DIR/.cookie-secret`。 |
| `PORT` | `4322` | HTTP 监听端口。 |
| `HOST` | `0.0.0.0` | HTTP 绑定地址。 |
| `DATA_DIR` | `./data`（Docker 内为 `/app/data`） | SQLite 数据库、缓存图标与持久化密钥存放目录。 |
| `TRUST_PROXY` | `false` | 位于 Nginx / Caddy / Cloudflare 等反代后建议设为 `true`，以正确识别 HTTPS、来源 Host 与真实客户端 IP。 |
| `SEED_ON_EMPTY` | `true` | 数据库为空时自动从 `seed/nav/*.md` 导入示例书签；设为 `false` 可空白启动。 |
| `DEFAULT_LOCALE` | `auto` | 默认界面语言：`auto`（跟随浏览器）、`zh-CN` 或 `en`。 |
| `SITE_TITLE` | `TickNav` | 站点名称（页头、浏览器标题栏、页脚与关于弹窗）。 |
| `SITE_SUBTITLE` | *（按语言自动回退）* | 解锁后显示的页头副标题；留空时默认 `轻量 · 极速` / `Fast · Minimal`。 |
| `SITE_PUBLIC_SUBTITLE` | *（按语言自动回退）* | 访客未解锁状态显示的页头副标题；留空时默认 `公共精选` / `Public Picks`。 |
| `SITE_DESCRIPTION` | *（按语言自动回退）* | 页面 Meta 描述与「关于」弹窗介绍。 |
| `FOOTER_COPYRIGHT` | `© 当前年份 站点名称` | 页脚左侧自定义版权文案。 |
| `FOOTER_COPYRIGHT_URL` | *（留空）* | 可选：为页脚版权文字绑定跳转链接。 |
| `FOOTER_LINKS` | `GitHub\|https://github.com/wolfit50/ticknav` | 页脚右侧外链，支持 `名称\|URL,名称2\|URL2` 或 JSON 数组 `[{"label":"...","href":"..."}]`，留空则仅显示「关于」。 |

---

## 快捷键一览

| 快捷键 | 功能 |
| :--- | :--- |
| `/` | 聚焦实时过滤框 |
| `L` | 打开私密解锁弹窗（未解锁时） |
| `N` | 新建书签（已解锁时） |
| `S` | 打开偏好设置面板 |
| `Esc` | 关闭当前弹窗/菜单或清空搜索词 |

---

## Markdown 初始种子语法

当 SQLite 数据库为空且 `SEED_ON_EMPTY=true` 时，服务会自动按文件名顺序导入 `seed/nav/*.md`：

```markdown
---
title: "开发编程"
icon: "code"
order: 1
---

## 技术栈
- [Hono](https://hono.dev) - 超轻量现代 Web 框架 {pinned} {public}
- [Vite](https://vite.dev) - 下一代前端构建工具 {public}
- [家庭路由](http://192.168.1.1) - 局域网管理后台 {icon:/icons/router.svg}
```

- `{pinned}` / `{pin}`：加入首页顶部置顶区。
- `{public}` / `{pub}`：允许未解锁访客查看（不加则默认仅解锁后可见）。
- `{icon:...}`：手动指定本地或远程图标路径。

本地开发如需强制重建示例库，可执行：

```bash
npm run seed -- --force
```

---

## 本地开发与验证

**环境要求**：Node.js `>= 24.15.0`（内置 `node:sqlite`，无实验性警告）。

```bash
git clone https://github.com/wolfit50/ticknav.git
cd ticknav
npm install
cp .env.example .env
npm run dev
```

- 前端开发服务（Vite）：`http://localhost:4321`
- 后端 API 服务（Hono）：`http://localhost:4322`

### 测试与构建

```bash
npm run typecheck   # TypeScript 严格类型检查
npm test            # Node 原生零依赖集成与安全测试
npm run build       # 构建前端资源与单文件服务端产物
npm start           # 运行生产构建产物
```

---

## 安全设计

- **常量时间密码与签名校验**：使用 `crypto.timingSafeEqual` 防止时序侧信道攻击。
- **防暴力破解限流**：单 IP 连续 5 次密码错误自动触发 15 分钟冷却期（`429 Too Many Requests`）。
- **严格协议白名单**：书签 URL、自定义图标与页脚外链均拦截 `javascript:` / `data:` 等危险协议。
- **SVG 图标沙箱隔离**：返回的 `.svg` Favicon 自动附带 `Content-Security-Policy: sandbox` 与 `X-Content-Type-Options: nosniff`。
- **同源 CSRF 防护 & 非 root 容器**：对写接口执行 Origin 校验，Docker 默认以 `node` 非特权用户运行并内置健康检查。

---

## 参与贡献与开源协议

欢迎提交 Issue、建议与 Pull Request！参与前请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [SECURITY.md](SECURITY.md)。

本项目基于 [MIT License](LICENSE) 开源。
