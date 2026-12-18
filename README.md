# X-Vault — X 书签一键导出 & 本地隐私知识库（Chrome MV3 插件 + Web 演示工作台）

**X-Vault** 是一款面向 X（Twitter）重度用户的 **Local-First（本地隐私优先）** 书签知识库与导出工具，专门解决「书签收藏即吃灰、无法毫秒级全文搜索、无法一键导入 Obsidian / Notion」三大痛点。

- **0 服务器成本**：数据全部存于浏览器本地（插件模式用 `chrome.storage.local`，Web 演示模式用 `localStorage`）。
- **0 后端 AI 费用**：采用 **BYOK（Bring Your Own Key）** 架构，用户填入自己的 OpenAI / DeepSeek / OpenRouter API Key，由浏览器直连模型接口生成知识周报与自动标签。
- **双重运行模式**：既可通过 `npm run dev` 在普通浏览器零门槛完整体验产品，也可 `npm run build` 直接作为 Manifest V3 Chrome 扩展加载并在 `x.com/i/bookmarks` 抓取真实书签。

---

## 一、核心功能亮点

1. **真实可用的 Chrome Manifest V3 扩展**
   - 配置了 `action`（Popup 弹窗）、`side_panel`（Chrome 侧边栏伴随工作台）、`storage`、`activeTab`、`content_scripts` 以及 `background.js`（自动更新扩展角标计数）。
   - `public/content-script.js` 真实解析 `https://x.com/i/bookmarks*` 与 `https://twitter.com/i/bookmarks*` 页面中的 `article[data-testid="tweet"]` DOM 卡片，提取作者名、`@handle`、头像、正文、时间戳、原推链接、点赞/转发/回复/书签数及配图，去重合并写入本地库（保留你已写的私人笔记与标签）。
2. **Linear / Raycast 风格本地知识库工作台**
   - 左侧导航：All Bookmarks、5 个自动分类文件夹（AI & Agents / Indie Hacking / Design & UI / Growth & X / Uncategorized）、高频标签云、同步状态卡、Pro 升级入口。
   - 顶部栏：支持 `/` 或 `Ctrl+K` / `Cmd+K` 聚焦的毫秒级全文搜索（搜正文/作者/Handle/标签/笔记）、排序切换（Newest / Top Engaged）、同步按钮、导出下拉菜单、`AI Digest (BYOK)` 与设置入口。
   - 卡片操作：添加/删除自定义标签、修改所属文件夹、内联编辑私人笔记（Personal Note，失焦自动保存）、一键复制 Markdown 引用、跳转原推、单条删除、多选批量操作。
3. **一键多格式导出（核心付费转化钩子）**
   - 支持 **Markdown (`.md`)**、**Obsidian Vault Pack (`.md` with YAML frontmatter & `[[wikilinks]]`)**、**Notion-ready CSV (`.csv` UTF-8 BOM)**、**JSON (`.json`)**。
   - **免费版限制**：演示版限制单次导出前 **5 条**（便于快速体验付费墙；生产环境可在 `src/lib/exporter.ts` 中调整 `FREE_EXPORT_LIMIT` 为 **25 条**）；Obsidian / Notion 高级格式与无限条数导出由 **Pro 买断版（$15 One-Time）** 解锁。
4. **BYOK AI 知识周报与自动归类**
   - 支持 OpenAI / DeepSeek / OpenRouter 及任意 OpenAI 兼容接口（含本地 Ollama）。
   - 内置 **Mock AI Preview（无需 API Key）** 一键预览模式，未填 Key 也能实时基于当前书签生成结构化周报与自动标签建议。
5. **Creem 买断制商业化闭环**
   - 点击侧边栏或导出菜单中的 **`Unlock Pro ($15)`**，输入内置测试激活码 **`DEMO-PRO-2026`**（弹窗内支持一键填入）即可解锁全部 Pro 能力；在 Settings 中可随时点击 `Reset to Free` 重新体验付费墙。

---

## 二、快速启动（Web 演示模式，默认端口 `5174`）

在当前目录执行（Windows PowerShell）：

```powershell
npm install
npm run dev
```

打开浏览器访问 `http://localhost:5174`：
- 首次启动自动加载 **18 条高仿真英文科技/AI/创业/设计/增长 X 书签**。
- 点击右上角 **`Simulate Sync from X`** 按钮，可模拟从 X Bookmarks 增量抓取新书签并自动去重入库。
- 点击 **`Export`** 测试免费版 5 条限制与 Pro 付费墙，或输入测试激活码 **`DEMO-PRO-2026`** 解锁无限导出 + Obsidian YAML + Notion CSV + BYOK AI Digest。
- 点击 **`AI Digest (BYOK)`** → **`Mock AI Preview (No Key Needed)`**，无需配置 API Key 即可预览 AI 知识周报效果。

---

## 三、构建并加载到 Chrome 浏览器实测真实抓取 X 书签

### 1. 构建扩展包

```powershell
npm run build
```

构建脚本会自动运行 `scripts/generate-icons.mjs` 生成合法 PNG 图标，并输出完整可加载的扩展目录 `dist/`（包含 `manifest.json`、`background.js`、`content-script.js`、`icons/*.png` 以及编译后的前端页面）。

### 2. 加载进 Chrome

1. 在 Chrome 地址栏输入 `chrome://extensions` 并回车。
2. 打开右上角的 **Developer mode（开发者模式）** 开关。
3. 点击左上角 **Load unpacked（加载已解压的扩展程序）**，选择本项目的 `dist/` 目录。
4. 建议将 **X-Vault** 固定（Pin）到浏览器工具栏。

### 3. 在真实 X 书签页测试抓取

1. 打开并登录 `https://x.com/i/bookmarks`，向下滚动加载你想同步的书签。
2. 点击工具栏中的 **X-Vault** 图标（或点击插件内 `Side Panel` / `Full Tab` 打开更宽敞的工作台）。
3. 点击 **`Sync from X`**，插件会向当前 `x.com/i/bookmarks` 标签页发送抓取指令，将可见书签写入 `chrome.storage.local`，并在页面右下角弹出同步提示。

---

## 四、上架 Chrome Web Store 与接入 Creem 收款指南

### 1. 上架 Chrome Web Store（一次性 $5 注册费）

1. 访问 [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)，支付一次性 **$5** 开发者注册费。
2. 将 `dist/` 目录压缩为 `.zip` 上传。
3. **隐私与权限说明（极易过审要点）**：
   - 仅申请了 `storage`、`activeTab`、`sidePanel` 最小权限，以及 `x.com` / `twitter.com` 主机权限。
   - 在 Privacy Practices 中声明：**不收集、不上传任何用户数据到自有服务器**，书签与 BYOK API Key 100% 存储于用户本地浏览器。
4. 准备 1280×800 演示截图（可直接截取本工作台的深色界面 + AI Digest + Obsidian 导出效果）与简短英文卖点文案提交审核。

### 2. 接入 Creem（$15 买断制 + License Key 自动发放）

本项目已在 `src/lib/license.ts` 中预留完整的 Creem License Validation API 对接代码：

1. 注册并登录 [Creem.io](https://www.creem.io/)（Merchant of Record，自动代扣全球 VAT/税费，适合独立开发者出海收款）。
2. 新建一个 One-Time 产品：**`X-Vault Pro (Lifetime)`**，定价 `$15`，并在商品设置中开启 **License Key Generation**。
3. 将生成的 Checkout URL 配置到 `.env` 的 `VITE_CREEM_CHECKOUT_URL`。
4. **安全校验建议**：由于 Chrome 扩展前端代码对用户可见，生产环境建议部署一个 20 行代码的 Cloudflare Worker 代理 `POST https://api.creem.io/v1/licenses/validate`（将 `CREEM_API_KEY` 放在 Worker 环境变量中），再把 Worker URL 填入 `VITE_CREEM_VALIDATE_ENDPOINT`。
5. 调整 `src/lib/exporter.ts` 中的 `FREE_EXPORT_LIMIT` 为 `25`，重新运行 `npm run build` 即可发布正式版。

---

## 五、项目结构

```text
mvp-x-bookmark-vault/
├── public/
│   ├── manifest.json          # Chrome Extension Manifest V3 清单
│   ├── background.js          # MV3 Service Worker（角标计数、侧边栏/全屏页拉起）
│   ├── content-script.js      # X Bookmarks 真实 DOM 解析与本地增量同步脚本
│   └── icons/                 # 自动生成的 16/32/48/128 PNG 图标
├── scripts/
│   └── generate-icons.mjs     # 零依赖 PNG 图标生成脚本
├── src/
│   ├── components/            # Sidebar, TopBar, BookmarkCard, ExportMenu, Modals, Toast
│   ├── data/mockBookmarks.ts  # 18 条仿真英文科技/AI/创业书签 + 模拟同步增量池
│   ├── lib/                   # storage, chromeBridge, exporter, aiDigest, license
│   └── types/bookmark.ts      # TypeScript 核心类型与分类定义
└── vite.config.ts             # 默认端口 5174，相对路径 base: './' 适配扩展加载
```
