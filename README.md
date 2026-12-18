# X-Vault v1.0 — Local-First X Bookmarks Knowledge Base & Exporter

**X-Vault** 是一款 100% 本地隐私优先（零服务器成本）的 Chrome / Microsoft Edge 浏览器扩展，专为解决 X（原 Twitter）书签“收藏即吃灰、无法全文搜索、无法导出到 Obsidian/Notion”的痛点而打造。

---

## 核心特性（v1.0 商业化发布版）

1. **双模式采集引擎（`public/content-script.js`）**
   - **Quick Sync**：单屏快速抓取当前可见 X 书签。
   - **Auto-Scroll Sync（全量自动滚动采集）**：针对 X 虚拟滚动时间线设计，人性化随机间隔平滑下拉，自动展开长推文 `Show more`，实时增量去重写入 `chrome.storage.local`（断点续抓、随时点击 `Stop` 暂停，网页右下角与工作台顶部双端显示实时进度）。
   - **富媒体深度解析**：自动提取正文、高清原图链接、视频标志、外链胶囊以及 **Quoted Tweet（引用推文）**。
2. **毫秒级本地知识库工作台**
   - 快捷键 `/` 或 `Ctrl+K` 瞬时全文搜索（正文、作者、Handle、标签、私人笔记）。
   - 自动归类 5 大文件夹、自定义标签、失焦自动保存的私人笔记。
   - 支持 **JSON 备份一键导出与导入恢复**（`Import JSON`）。
3. **多格式一键导出（核心付费转化点）**
   - **Obsidian Vault Pack (`.md`)**：含 YAML frontmatter、`[[wikilinks]]`、Dataview 友好标签与引用块。
   - **Notion-ready CSV (`.csv`)**：UTF-8 BOM 编码，直接导入 Notion Database 不乱码。
   - **标准 Markdown (`.md`)** 与 **完整 JSON 备份 (`.json`)**。
4. **BYOK AI 周报生成器（$0 后端 AI 成本）**
   - 支持用户填入自己的 OpenAI / DeepSeek / OpenRouter / 自定义 Base URL API Key（仅存本地），一键生成周报与智能分类标签；同时内置零 Key 可体验的 **Mock AI Preview**。
5. **Creem 一次性买断商业化闭环（$15 Lifetime）**
   - 演示解锁测试码：**`DEMO-PRO-2026`**（界面弹窗内一键可测试，持久化至本地，可随时切回 Free 版对比）。
   - 上线前在 `src/lib/license.ts` 填入真实 Creem Product Checkout 链接与 License Validation API 即可开始收美金。

---

## 快速启动与实测

### 1. Web 浏览器演示模式（无需加载扩展即可体验全功能）
```powershell
Set-Location 'C:\Users\Administrator\orca\projects\x-vault'
npm install
npm run dev
```
打开 `http://localhost:5174`：
- 预置 18 条真实感英文书签；
- 点击右上角 **`Auto-Scroll Sync`** 可体验完整自动采集进度条与暂停；
- 点击 **`Unlock Pro ($15)`** 输入 **`DEMO-PRO-2026`** 解锁无限导出与 BYOK AI。

### 2. Chrome / Edge 扩展本地实测抓取真实 X 书签
1. 运行构建：
   ```powershell
   npm run build
   ```
2. 打开 `chrome://extensions`（或 `edge://extensions`）→ 开启**开发者模式** → **加载已解压的扩展程序** → 选择本项目的 `dist/` 目录。
3. 登录并打开 `https://x.com/i/bookmarks`，点击浏览器右上角 X-Vault 图标（推荐点左侧栏切换到 **Side Panel** 侧边栏模式），点击 **`Auto-Scroll Sync`** 即可实测全量滚动采集你的真实书签！

---

## 双商店一键打包与上架流程

### 第一步：一键生成双商店发布包
```powershell
npm run package
```
执行后自动完成 TypeScript 严格校验、构建、生成商店宣传图，并在 `release/` 目录产出两个可直接上传的发布包：
- `release/x-vault-chrome-v1.0.0.zip`（上传至 **Chrome Web Store**）
- `release/x-vault-edge-v1.0.0.zip`（上传至 **Microsoft Edge Add-ons**）

### 第二步：免费上线英文官网与隐私政策页（Chrome 审核必填）
本项目已在 `docs/` 目录内置单文件英文官网与隐私政策页：
- `docs/index.html`（产品英文 Landing Page）
- `docs/privacy.html`（Chrome & Edge 审核合规 Privacy Policy）

将本仓库推送至 GitHub 后，在仓库 **Settings → Pages** 中将 Source 设为 `Deploy from a branch` → `main` 分支 `/docs` 目录，即可免费获得：
- 官网地址：`https://<你的用户名>.github.io/x-vault/`
- 隐私政策地址：`https://<你的用户名>.github.io/x-vault/privacy.html`

### 第三步：提交 Chrome & Edge 商店审核
1. **Chrome Web Store**（一次性开发者注册费 $5）：上传 `release/x-vault-chrome-v1.0.0.zip`。
2. **Microsoft Edge Add-ons**（免费 $0 注册）：上传 `release/x-vault-edge-v1.0.0.zip`。
3. 商店标题、SEO 描述、关键词以及**逐条权限申请理由（Permission Justifications）** 均已写好英文模板，直接复制 `store-assets/LISTING.md` 填入即可！
4. 商店基础宣传图已自动生成至 `store-assets/promo-small-440x280.png` 与 `store-assets/promo-marquee-1400x560.png`（建议再截 2~3 张真实运行界面 `1280×800` 高清图一并上传，转化率最高）。

### 第四步：上线前必改的 2 处生产配置
1. `src/lib/exporter.ts`：将 `FREE_EXPORT_LIMIT` 从演示值 `5` 调为正式运营值 `25`。
2. `src/lib/license.ts`：替换为你在 **Creem** 创建的 $15 商品 Checkout 链接与真实 License Validation 接口（并移除演示码或仅限开发模式启用）。
