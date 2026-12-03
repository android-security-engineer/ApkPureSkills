# APKPure Skills — `apkpure`

[English](README.md) · **简体中文**

一个面向 Claude Code 的 **skill/插件 + CLI + TypeScript SDK**，用于从
[APKPure](https://apkpure.com) 搜索、查询信息并下载 Android APK/XAPK。无需登录、
无需代理、无需额外运行时依赖；每次下载都会用接口声明的文件大小和 SHA-256 做端到端校验。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js >=20](https://img.shields.io/node/v/apkpure.svg)](https://nodejs.org/)
[![Live-tested](https://img.shields.io/badge/live--tested-74%20cases%20passing-brightgreen)](#%E5%AE%9E%E6%B5%8B%E9%AA%8C%E8%AF%81)
[![Workflows](https://img.shields.io/badge/workflows-24-blue)](#工作流)

---

## 安装

### 1. Claude Code —— 插件安装（推荐）

在 Claude Code 内（或任何能运行 `claude` CLI 的终端）执行两条命令：

```bash
claude plugin marketplace add android-security-engineer/ApkPureSkills
claude plugin install apkpure@ApkPureSkills
```

安装后重启 Claude Code（或开一个新会话），插件的 `bin/` 目录才会进入 `PATH`。
之后你就有 `/apkpure` 斜杠命令、带 24 个工作流的 `apkpure` skill，以及 `apkpure` CLI。

<details>
<summary>没有 <code>claude</code> CLI？在应用里操作</summary>

在交互式 Claude Code 会话里直接输入 **`/plugin`**，按提示选择
*Marketplace* → `android-security-engineer/ApkPureSkills` → 安装 `apkpure`。
或者把上面两条命令直接粘给 AI 让它执行。
</details>

更新与卸载：

```bash
claude plugin update apkpure@ApkPureSkills   # 重启后生效
claude plugin uninstall apkpure@ApkPureSkills
```

### 2. 其他客户端 —— 用提示词一键安装 skill

给那些不是 Claude Code、但会读取 skills 目录（例如 `~/.claude/skills/`）的客户端
（其他 agent CLI、IDE 内的 agent、网页版 agent、自建助手等）：把下面整段提示词粘给该
agent。它会装上一份**自包含**的 skill 副本（含打包好的 CLI，不需要 `npm install`、
不需要 `node_modules`），并把 `apkpure` 放到 `PATH` 上。

> **复制这段提示词：**
>
> ```text
> 请在这台机器上安装 APKPure agent skill。
>
> 原样执行下面这条命令，然后把输出展示给我：
>
>   curl -fsSL https://raw.githubusercontent.com/android-security-engineer/ApkPureSkills/main/skills/apkpure/scripts/install-skill.sh | bash
>
> 它做什么（执行前先读）：
>   - 从 android-security-engineer/ApkPureSkills 仓库下载 skill 文件。
>   - 在 ~/.claude/skills/apkpure/ 安装一份自包含副本（SKILL.md、references/，以及打包好的
>     dist/cli.cjs，因此不需要 npm install 或 node_modules）。
>   - 把 `apkpure` 链接到 ~/.local/bin/，并创建 ~/.apkpure/downloads/。
>   - 不会读写其他任何东西。需要 Node.js >= 20。
>
> 需要自定义时，在管道后追加参数：
>   | bash -s -- --dest <skills 根目录> --bin-dir <PATH 目录> --ref <分支或 tag> --no-link
>
> 安装完成后：
>   1. 用 `apkpure doctor` 验证。
>   2. 告诉我安装的版本（apkpure --version），以及 PATH 是否需要重新加载。
>   3. 加载 skill：读取 <skills 根目录>/apkpure/SKILL.md，之后遇到 Android APK 搜索/下载
>     需求就用它（执行 `apkpure <命令>`，不要打开浏览器）。
> ```

同一条命令也可以不用 agent、手工直接跑：

```bash
curl -fsSL https://raw.githubusercontent.com/android-security-engineer/ApkPureSkills/main/skills/apkpure/scripts/install-skill.sh | bash
```

安装脚本是幂等的：重复运行会把旧副本移到 `apkpure.bak-<时间戳>` 再替换。如果打包的 CLI
启动不起来，它会拒绝安装。

### 3. 从源码（想直接跑一份 checkout）

`dist/` 已提交进仓库，所以克隆下来就能直接运行，无需构建：

```bash
git clone https://github.com/android-security-engineer/ApkPureSkills.git
cd ApkPureSkills
./bin/apkpure search telegram        # 运行 dist/cli.cjs；通过软链接调用也能找到
./install.sh                         # 可选：把 apkpure 链接进 ~/.local/bin
```

改过源码后重新构建：`npm install && npm run build`。

> **注意：** npm 上的包名 `apkpure` 属于一个**无关项目**。**不要**执行
> `npm install -g apkpure` 或 `npx apkpure`，那会装上另一个包。请使用 marketplace
> 插件、上面的安装脚本、`install.sh` 或 `bin/apkpure`。

### 三种方式各自提供什么

| 方式 | skill | `apkpure` CLI | 斜杠命令 | 自动升级 |
| --- | :---: | :---: | :---: | :---: |
| Claude Code 插件 | ✅ | ✅ `bin/` 进 PATH | ✅ `/apkpure` | `claude plugin update` |
| 提示词 / `install-skill.sh` | ✅ 自包含 | ✅ 链接到 `~/.local/bin` | — | 重跑安装脚本 |
| 克隆 + `install.sh` | ✅（在仓库内） | ✅ 链接 | — | `git pull` |

| 能力 | 实现方式 |
| --- | --- |
| 🔍 搜索 / 详情 / 版本列表 | 移动端 App 同源接口，相关性排序，官方应用优先 |
| ⬇️ 下载 APK/XAPK/APKS | SHA-256 + 大小校验，CDN 失败自动重试 |
| 🔥 热门榜、历史版本 | 移动端首页榜单与版本历史接口 |
| 🧩 24 个工作流 | `download-by-name`、`app-intelligence`、`security-scan`、`batch-download` …… |
| 🧠 面向 Agent | 无界面的 CLI/JSON + 可编程 SDK + 本地 HTTP/SSE 服务 |
| 🛡️ 自诊断 | `doctor`、`contracts` 在协议漂移破坏你之前就能发现 |

---

## 快速开始

在 Claude Code 内（装好插件后）：

```
/apkpure search telegram
```

或直接使用 CLI（任意一种安装方式之后）：

```bash
# 搜索
apkpure search "whatsapp"
apkpure search "微信" --page 2

# 应用详情（含支持的 CPU 架构）
apkpure info com.whatsapp

# 列出所有版本
apkpure versions org.telegram.messenger

# 下载最新 APK/XAPK
apkpure download com.whatsapp

# 下载指定版本到自定义目录
apkpure download org.telegram.messenger -v 10.5.1 -o ~/Downloads

# 输出 JSON（便于脚本处理）
apkpure search telegram --json
```

没做 PATH 链接、直接在 checkout 里跑：`node dist/cli.cjs <命令>`。

---

## CLI 参考

### 全局选项

| 选项 | 说明 | 默认 |
|--------|-------------|---------|
| `-m, --mode <mode>` | 数据源：`android`（默认）、`web`、或 `auto`（Android 优先，web 兜底）。旧别名 `api`/`scraping` 仍然可用 | `android` |
| `-p, --proxy <url>` | HTTP 代理地址 | 自动探测 |
| `-j, --json` | 输出原始 JSON | — |

### 命令

#### `search <query>`

在 APKPure 上搜索应用。

```bash
apkpure search "telegram"
apkpure search "微信" --page 2 --json
```

| 选项 | 说明 | 默认 |
|--------|-------------|---------|
| `--page <num>` | 页码 | `1` |

#### `info <package>`

获取应用详细信息。

```bash
apkpure info com.whatsapp
apkpure info org.telegram.messenger --json
```

#### `download <package>`

下载 APK 或 XAPK 文件。

```bash
apkpure download com.whatsapp
apkpure download org.telegram.messenger -v 10.5.1 -o ~/Downloads
```

| 选项 | 说明 | 默认 |
|--------|-------------|---------|
| `-o, --output <dir>` | 输出目录 | `~/.apkpure/downloads` |
| `-v, --version <ver>` | 要下载的指定版本 | 最新版 |

#### `versions <package>`

列出应用的全部可用版本。

```bash
apkpure versions org.telegram.messenger
```

#### `trending`

列出热门应用。

```bash
apkpure trending
```

#### `doctor`

诊断反爬配置：TLS 指纹模拟后端、代理，以及对 apkpure.com 的实时连通性测试。
搜索/下载失败时先跑它。

```bash
apkpure doctor
```

#### `contracts`

探测移动端接口的响应结构并报告字段漂移。详见[协议漂移检测](#协议漂移检测)。

```bash
apkpure contracts           # 逐路由 OK / drift / error
apkpure contracts --json    # 机器可读；出现漂移时退出码为 1
```

#### `serve`

启动本地 HTTP API + SSE 服务，供 GUI 控制模式使用（默认端口 13456）。

```bash
apkpure serve --port 13456
curl -s http://127.0.0.1:13456/api/status
```

---

## 数据源：Android（默认）· Web · iOS（不可用）

所有命令默认走 **Android 移动端接口**（`hyapi.pureapk.com/v3`，与 APKPure Android
App 同一后端）——无需登录，无需代理：

- `search`、`info`、`download` 开箱即用；`info` 会给出支持的 CPU 架构列表
  （`Architectures: arm64-v8a, armeabi-v7a, …`）。
- `info` 报告最新资产和受支持的 CPU 架构。移动端版本历史接口对某个版本可能返回多个
  ABI/包资产；`versions` 会在 `variants` 下保留它们，并在可用时优先选择通用（universal）
  资产作为主下载项。
- `trending` 在 `android`/`auto` 模式下使用 Android 首页榜单（`get_top`），仅在 `auto`
  模式才回退到网站。网站 `/game-24h` 页面被 Cloudflare 硬拦截，而 `get_market_rank`
  在线上主机返回空列表，所以 `get_top` 是可用的热门数据源。

精确的实现边界、历史兼容证据和未经验证的移动端能力，见
[Android 协议覆盖矩阵](skills/apkpure/references/protocol-coverage.md)。

用 `-m web` 强制走网站通道，或用 `-m auto` 让 Android 优先、失败回退网站。`auto` 模式下
如果移动端版本历史请求失败，`versions` 也会回退到网站。网站（`apkpure.com`）在
Cloudflare 后面——当你的网络访问不了它时，Android 默认命令依然工作，只有 `-m web`
（以及 auto 模式的版本回退）受影响。`apkpure doctor` 会分别测试两条通道，所以网站被拦截
不会看起来像全站故障。想获得最好的网站通道可靠性，执行 `pip install curl_cffi`。

**iOS：** 不可用——APKPure 没有可供实现的 iOS 商店协议（APKPure 的 iOS App 是一个
双安装聚合器，不是自己的商店前端）。无论你借用它的哪些 iOS 标识符，都不存在独立的 iOS
后端结果集可查询。下文移动端接口只用 Android 标识符访问。如果你需要 iOS 专属结果集，
请使用专门的 iOS 商店（例如 Apple 的 App Store API）；本工具刻意不模拟它。

## 在不稳定 CDN 下的可靠性

下载不是"发出去就不管了"。APKPure 的 CDN 偶尔会返回被截断的响应体、带 `200`
的错误页，或过期 token 的 `403`。每次下载都按以下流程处理：

1. **端到端完整性**——接口给出每个资产的精确字节数和 SHA-256，磁盘上的文件必须**同时**
   匹配两者才会被接受。过短/过长的响应体、或长度正确但内容损坏的文件都会被拒绝，而不会
   被悄悄保留。
2. **退避重试**——最多 4 次尝试（0.6 s → 5.4 s）。可重试：`403/404/408/429/5xx`、
   socket 重置、TLS 抖动、大小/SHA 不匹配。不重试：权限/磁盘空间错误（立即暴露）。
3. **刷新签名 URL**——每次重试都会重新向接口索取新的下载地址，因为 CDN 链接是签名且
   短期有效的；反复请求过期链接只会继续失败。
4. **传输层回退**——纯 Node 尝试被 JA3 拦截时，改用浏览器指纹传输重试。
5. **原子落盘**——文件先写入按进程唯一的临时文件，再重命名到位，所以并发会话和中断的
   下载都不会留下半写的 `.apk`。

这一点由故障注入实测验证，而非口头保证：`verify-live.sh` 会把每个下载文件与接口声明的
SHA-256 和大小比对，单元测试则注入截断、内容损坏、`403`、`503`、socket 重置和零字节
响应。

## 环境要求与支持矩阵

| 要求 | 值 |
| --- | --- |
| 运行时 | Node.js **>= 20**（打包好的自包含 `dist/cli.cjs`） |
| 额外依赖 | search/info/versions/trending/download **均不需要** |
| 可选 | python + `curl_cffi`（或 curl-impersonate）——仅网站通道（`-m web`）需要 |
| 操作系统 | Linux、macOS、Windows（路径、软链接、重命名语义均已处理） |
| 网络 | 默认移动端接口无需代理；若存在本地代理会自动探测并使用 |
| 登录 / API Key | 无 |

## 实测验证

`scripts/verify-live.sh` 面向真实接口和 CDN（非 mock）跑约 74 个用例——多个查询词和
包名、两种文件类型、**24 个工作流逐一覆盖**、真实下载按**接口声明的 SHA-256 和大小**
加 zip 结构校验、同目录并发下载、HTTP/SSE 契约、SDK 与 handler 一致性、**无依赖安装**
（PATH 上没有 python），以及错误信息检查——只读用例会重复跑以捕捉偶发问题。单元测试另外
覆盖 CDN 故障注入（截断、损坏、403/503、socket 重置、零字节）。

```bash
npm run verify:live         # 全量（含下载）
npm run verify:live:quick   # 跳过下载
REPEATS=3 npm run verify:live
```

## 协议漂移检测

本工具读取的每一种响应结构都是 APKPure 未公开的契约，所以字段被改名或路由变更时，结果会
悄悄劣化（应用没有版本号、版本列表解析出零行），而不是报错。为了让它可观测：

```bash
apkpure doctor              # 含一行契约摘要
apkpure contracts           # 逐路由报告：OK / drift / error + 后端信号
apkpure contracts --record  # 保存 ~/.apkpure/contract-report.json，下次运行时对比
apkpure contracts --json    # 机器可读；出现漂移时退出码为 1
```

`contracts` 会探测 `search_query_new`、`get_app_detail`、`get_app_his_version` 和
`get_top`，检查解析器真正消费的那些点分字段，并打印后端协议头（`Trpc-Ret`、
`Trpc-Error-Msg`、`Ual-Trace-Id`、`Server`），这样签名/请求头被拒绝就能与结构变更
区分开。SDK 自身的解析器在悄悄劣化时也会调用 `recordDrift()`；下一次 `contracts` 运行
会把这些并入 `runtime` 检查。

需要定时监控时用 `scripts/watch-contracts.sh`（cron/systemd；出现漂移时返回非零退出码）。
细节与"按信号排查"对照表见
[protocol-coverage.md](skills/apkpure/references/protocol-coverage.md#detecting-protocol-drift)。

## 反爬 / Cloudflare 绕过

APKPure 有两个不同防护等级的门面：

- **Android 移动端接口**（`hyapi.pureapk.com`，默认）由 Cloudflare **加上**签名请求头
  协议（`Ual-Access-*`，body + 时间戳 + secret + nonce 的 MD5）双重保护。SDK 两者都
  能通过：请求带真实浏览器 TLS 指纹（`curl_cffi`，Chrome 136），并固定到真实
  Cloudflare IP（通过 Cloudflare DoH 解析，绕开被污染的本地 DNS），同时带完整的 Android
  设备/签名头。无需代理，也无需额外运行时依赖：缺少 python/curl_cffi 时客户端会回退到
  纯 Node 传输（接口校验的是签名头，不是 TLS 指纹）。
- **网站**（`apkpure.com`，供 `-m web` 和兜底使用）在 **Cloudflare** 的
  TLS 指纹（JA3/JA4）门后面——纯 Node/OpenSSL 请求无论带什么 HTTP 头都会被拦截。工具
  分层解决：
  - **搜索与详情**默认走移动端接口（`hyapi.pureapk.com`），SDK 通过浏览器 TLS 模拟 +
    真实 IP 解析访问（见上），零配置即可用。
  - **网页抓取兜底与下载**在装了外部模拟后端时使用真实浏览器 TLS 指纹，否则回退到
    Node（带完整 Chrome 头集合）。如果兜底被 Cloudflare 拦截，你会得到可操作的报错，
    而不是悄悄返回一堆垃圾 HTML。

为了最高可靠性，装**一个**后端即可——它会被自动探测，无需配置：

```bash
pip install curl_cffi          # 推荐，跨平台
# 或 curl-impersonate: https://github.com/lwthiker/curl-impersonate
```

用 `apkpure doctor` 验证。可选覆盖：`APKPURE_IMPERSONATE`
（`auto`|`node`|`curl_cffi`|`curl-impersonate`|`<路径>`）和
`APKPURE_IMPERSONATE_TARGET`（`chrome`、`chrome131` ……）。完整说明见
[skills/apkpure/references/advanced.md](skills/apkpure/references/advanced.md#anti-scraping--cloudflare-bypass)。

---

## 工作流

24 个内置工作流，覆盖常见的多步操作。每个工作流都会把多次 SDK 调用串成一条命令。

### 列出工作流

```bash
apkpure workflows
```

### 运行工作流

```bash
apkpure workflow download-by-name --query "Telegram"
```

### 可用工作流

#### 基于搜索（输入应用名，无需包名）

| 工作流 | 输入 | 说明 |
|----------|-------|-------------|
| `download-by-name` | `-q <name>` | 按名称搜索并下载最佳匹配 |
| `search-and-download` | `-q <query>` | 搜索并下载，返回组合结果 |
| `search-and-info` | `-q <query>` | 一次调用完成搜索 + 详情 |
| `search-and-report` | `-q <query>` | 无需包名的搜索 + 详情 + 版本 |
| `search-intelligence` | `-q <query>` | 搜索 + 深度情报报告 |
| `quick-lookup` | `-q <query>` | 搜索 + 仅返回关键元数据 |
| `explore-category` | `-q <query>` | 关键词搜索 → 结构化列表（不是实时分类浏览） |

#### 基于包名（输入包名）

| 工作流 | 输入 | 说明 |
|----------|-------|-------------|
| `app-report` | `-p <package>` | 完整详情 + 全部可用版本 |
| `download-latest` | `-p <package>` | 下载最新版，结果中带应用元数据 |
| `download-version` | `-p <pkg> -v <ver>` | 下载指定版本 |
| `download-oldest` | `-p <package>` | 下载已列出的最旧版本，用于漏洞研究 |
| `verify-and-download` | `-p <package>` | 先确认应用存在再下载 |
| `download-and-verify` | `-p <package>` | 下载 + 返回 SHA256 供完整性校验 |
| `info-and-versions` | `-p <package>` | 详情 + 全部版本 |
| `validate-package` | `-p <package>` | 检查包名在 APKPure 上是否存在 |

#### 情报与分析

| 工作流 | 输入 | 说明 |
|----------|-------|-------------|
| `app-intelligence` | `-p <package>` | 深度报告：详情 + 版本 + 文件类型 + 版本区间 |
| `version-audit` | `-p <package>` | 供 diff 分析的版本对比表 |
| `compare-versions` | `-p <package>` | 针对 diff 目标的版本跳跃分析 |
| `check-update` | `-p <pkg> --current-version` | 检查是否有可用更新 |
| `security-scan` | `-p <package>` | 下载 + 版本分析，用于漏洞研究 |

#### 批量与发现

| 工作流 | 输入 | 说明 |
|----------|-------|-------------|
| `batch-download` | `--packages <csv>` | 一次下载多个应用 |
| `batch-info` | `--packages <csv>` | 获取多个应用的信息 |
| `batch-validate` | `--packages <csv>` | 校验多个包名 |
| `trending-and-info` | — | 列出热门应用 |

### 程序化调用工作流

```typescript
import { runWorkflow, listWorkflows } from "apkpure";

// 列出可用工作流
const workflows = listWorkflows();

// 运行工作流
const result = await runWorkflow("download-by-name", {
  query: "Telegram",
}, { outputDir: "/tmp/apks" });

if (result.success) {
  const output = result.output as {
    app: string;
    packageName: string;
    version: string;
    filePath: string;
    sha256: string;
  };
  console.log(`Downloaded ${output.app} to ${output.filePath}`);
}
```

> **注意：** 程序化导入（`import from "apkpure"`）需要从源码构建并引用本地包，npm
> registry 上拿不到。

---

## 代理自动探测

在 GFW 后面也能零配置工作。SDK 按以下顺序自动探测代理设置：

1. **环境变量：** `HTTPS_PROXY`、`HTTP_PROXY`、`ALL_PROXY`（大小写不敏感，包含全小写变体）
2. **Clash 配置：** 从 Clash/Mihomo 配置目录读取 `mixed-port`
3. **端口扫描：** 探测 localhost 上常见代理端口（7897、7890、1080、1087、10809 等）

自动探测失败时用 `--proxy` 覆盖：

```bash
apkpure search telegram --proxy http://127.0.0.1:7890
```

---

## 程序化 SDK

作为 Node.js 库使用（需要从源码构建）：

```typescript
import { ApkPure } from "apkpure";

const sdk = new ApkPure({ mode: "android" }); // 或 "web"，或 "auto"（Android 优先，web 兜底）

// 搜索
const { apps } = await sdk.search("telegram");

// 应用详情
const detail = await sdk.getInfo("org.telegram.messenger");

// 下载
const result = await sdk.download("com.whatsapp", {
  outputDir: "/path/to/downloads",
  version: "2.24.5",  // 可选，默认最新版
  onProgress: (downloaded, total) => {
    console.log(`${(downloaded / total * 100).toFixed(1)}%`);
  },
});
console.log(`Downloaded: ${result.filePath}`);
console.log(`SHA-256: ${result.sha256}`);

// 列出所有版本
const versions = await sdk.getVersions("org.telegram.messenger");
```

> **注意：** 程序化导入需要从源码构建并引用本地包。npm 上的 `apkpure` 是另一个无关的包。

---

## AI Agent 集成

内置供 AI agent（Claude、GPT 等）使用的 skill handler：

```typescript
import { handleSkillRequest } from "apkpure";

const result = await handleSkillRequest({
  action: "download",
  package: "com.whatsapp",
  outputDir: "/tmp/apks",  // 可选，默认 ~/.apkpure/downloads
});
```

支持的动作：`search`、`info`、`download`、`versions`、`trending`、`workflow`、
`list-workflows`。

### SDK 类型

```typescript
interface AppInfo {
  packageName: string;
  name: string;
  version: string;
  versionCode?: number;
  size?: number;
  iconUrl?: string;
  description?: string;
  developer?: string;
  rating?: string;
  category?: string;
}

interface AppDetail extends AppInfo {
  downloadUrl: string;
  fileType: "apk" | "xapk" | "apks";
  screenshots?: string[];
  updateDate?: string;
  requiresAndroid?: string;
  olderVersions?: AppVersion[];
  /** 文件支持的 CPU ABI（通用 APK 覆盖全部；XAPK 内打包多个） */
  nativeCode?: string[];
}

interface AppVersion {
  version: string;
  versionCode: number;
  downloadUrl: string;
  fileSize?: string;
  type: "apk" | "xapk" | "apks";
  nativeCode?: string[];
  updateDate?: string;
  whatsNew?: string;
  variants?: AppVersionVariant[];
}

interface AppVersionVariant {
  downloadUrl: string;
  fileSize?: string;
  type: "apk" | "xapk" | "apks";
  nativeCode?: string[];
}

interface DownloadOptions {
  outputDir: string;
  version?: string;
  fileName?: string;
  onProgress?: (downloaded: number, total: number) => void;
}

interface DownloadResult {
  filePath: string;
  packageName: string;
  version: string;
  fileType: string;
  fileSize: number;
  sha256: string;
}
```

---

## 常见问题

**需要代理或 VPN 吗？** 不需要。默认的 Android 移动端接口可直接访问；若本机存在代理
（Clash 等）会自动探测并使用。

**需要 python / curl_cffi 吗？** 不需要。除了网站通道（`-m web`），其余全部功能在纯 Node
上都能跑。只有你需要网页抓取时才装 `curl_cffi`。

**该选哪种安装方式？** Claude Code → marketplace 插件（两条命令，可自动升级）。其他 agent
客户端 → [安装](#安装) 章节里的提示词（会执行 `install-skill.sh`）。自定义环境 → 克隆 +
`install.sh`。

**装完插件后 `apkpure` 在 PATH 上吗？** 在，通过插件的 `bin/` 目录——安装后重启一次
Claude Code 即可。如果还是找不到，直接用
`bash "$(ls -d ~/.claude/plugins/cache/*/apkpure/*/bin/apkpure | head -1)"` 调用。

**为什么 `-m web` 会失败？** apkpure.com 网站位于 Cloudflare 的 JA3/JA4 指纹门后面，会
拦截非浏览器的 TLS。默认通道不碰它。

**下载的文件安全 / 完整吗？** 每次下载都会按接口声明的字节数和 SHA-256 校验；被截断或
损坏的文件会被拒绝并重试。结果里带 SHA-256，你可以独立复核。

**为什么热门榜不是网站上的"24h"列表？** 那个页面被 Cloudflare 拦截；工具改用移动端首页
榜单。

**会不会违反 APKPure 的条款？** 本工具使用的是与 APKPure Android App 相同的公开接口。
请遵守 APKPure 的条款以及所下载应用的许可证；你对自己下载什么、怎么使用负责。

**某个字段/路由变了，结果看起来是空的。** 运行 `apkpure contracts`——它会准确报告哪个
预期字段不见了。

## 发布到 Skill Hub

本仓库已打包成可直接放进任意 Agent Skill hub 的形态：一个 `skills/apkpure/SKILL.md`、
一个自包含的 `dist/cli.cjs`、一行式 `install-skill.sh`、一个 hub 清单
（`skill-manifest.json`），以及 Claude Code 插件/marketplace 清单。检查清单、frontmatter
规则、版本一致性列表和 npm 包名注意事项见 [docs/PUBLISHING.md](docs/PUBLISHING.md)。

## 参与开发

```bash
npm install
npm run build        # tsup → 自包含 dist/cli.cjs
npm test             # 277 个单元测试（含 CDN 故障注入）
npm run verify:live  # 约 74 个面向真实接口/CDN 的实测用例
```

`dist/` 已提交，所以插件从克隆下来即可直接工作，无需构建步骤。skill 位于
`skills/apkpure/SKILL.md`；协议说明与漂移诊断在 `skills/apkpure/references/`。

---

## 许可证

MIT
