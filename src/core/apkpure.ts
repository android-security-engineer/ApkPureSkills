import { MobileClient } from "../client/mobile-client.js";
import { ScrapingClient } from "../client/scraping-client.js";
import { downloadApk } from "./downloader.js";
import { detectProxy } from "../utils/proxy.js";
import type {
  SdkConfig,
  AppInfo,
  AppDetail,
  AppVersion,
  SearchResult,
  DownloadResult,
  DownloadOptions,
  TrendingApp,
  AppVersionVariant,
} from "../types/index.js";
import { DEFAULT_CONFIG } from "../config.js";
import { recordDrift } from "./contracts.js";
import type { MobileVersionEntry } from "../types/api.js";

type ResolvedMode = "android" | "web" | "auto";

/** Map legacy mode aliases ("api"→"android", "scraping"→"web") to canonical ones. */
function normalizeMode(
  mode: "android" | "web" | "auto" | "api" | "scraping"
): ResolvedMode {
  if (mode === "api") return "android";
  if (mode === "scraping") return "web";
  return mode;
}

type HasMode = { mode: "android" | "web" | "auto" | "api" | "scraping" };

function useWeb(config: HasMode): boolean {
  return config.mode === "web" || config.mode === "scraping";
}

function useFallback(config: HasMode): boolean {
  return config.mode === "auto";
}



/** Pull a package name out of a CMS `open_config.url` (`...?package_name=x`). */
function extractPackageFromOpenConfig(openConfig: unknown): string | undefined {
  const record = asRecord(openConfig);
  if (!record) return undefined;
  const url = typeof record.url === "string" ? record.url : "";
  if (!url) return undefined;
  try {
    const parsed = new URL(url, "https://apkpure.com");
    const pkg = parsed.searchParams.get("package_name");
    return pkg?.trim() || undefined;
  } catch {
    return undefined;
  }
}

function versionType(value: string | undefined): "apk" | "xapk" | "apks" {
  const normalized = value?.toLowerCase();
  return normalized === "xapk" || normalized === "apks" ? normalized : "apk";
}

function mapMobileVariant(entry: MobileVersionEntry): AppVersionVariant | null {
  const downloadUrl = entry.asset?.url?.trim();
  if (!downloadUrl) return null;

  return {
    downloadUrl,
    fileSize:
      entry.asset?.size === undefined ? undefined : String(entry.asset.size),
    type: versionType(entry.asset?.type),
    nativeCode: entry.native_code,
  };
}

/**
 * Prefix a high-level failure with the underlying reason. Without it callers
 * only see `Search failed for "x"` and have no way to tell a DNS/TLS/proxy
 * problem from a real API rejection.
 */
function explainFailure(label: string, err: unknown): Error {
  const reason = err instanceof Error ? err.message : String(err);
  const hint = /proxy|connect|tunnel|socket|ENOTFOUND|ECONN|TLS|SSL/i.test(reason)
    ? " — run `apkpure doctor` to check the proxy and network"
    : "";
  return new Error(reason ? `${label} — ${reason}${hint}` : label);
}

function variantPriority(variant: AppVersionVariant): number {
  const nativeCode = variant.nativeCode?.map((value) => value.toLowerCase()) ?? [];
  return nativeCode.some((value) => value === "universal" || value === "unlimited")
    ? 0
    : 1;
}

/**
 * Detail screenshots come back either as plain URL strings or as
 * `{ thumbnail, original }` objects; flatten to the URL clients can show.
 */
function extractScreenshotUrls(
  screenshots: Array<string | { thumbnail?: { url?: string }; original?: { url?: string } }> | undefined,
): string[] | undefined {
  if (!screenshots?.length) return undefined;
  const urls = screenshots
    .map((item) =>
      typeof item === "string" ? item : item.original?.url ?? item.thumbnail?.url ?? ""
    )
    .filter((url): url is string => Boolean(url));
  return urls.length ? urls : undefined;
}

function mapMobileVersions(entries: MobileVersionEntry[]): AppVersion[] {
  const grouped = new Map<
    string,
    {
      version: string;
      versionCode: number;
      primary: AppVersionVariant;
      variants: AppVersionVariant[];
      updateDate?: string;
      whatsNew?: string;
    }
  >();

  for (const entry of entries) {
    const version = entry.version_name?.trim();
    const versionCode = Number(entry.version_code);
    const variant = mapMobileVariant(entry);
    if (!version || !Number.isFinite(versionCode) || !variant) continue;

    // The history endpoint can return one row per ABI/package variant. Group
    // those rows by release while retaining every usable asset for callers
    // that need to make an architecture-aware choice.
    const key = `${version}:${versionCode}`;
    const current = grouped.get(key);
    if (!current) {
      grouped.set(key, {
        version,
        versionCode,
        primary: variant,
        variants: [variant],
        updateDate: entry.update_date,
        whatsNew: entry.whatsnew,
      });
      continue;
    }

    const duplicate = current.variants.some(
      (candidate) =>
        candidate.downloadUrl === variant.downloadUrl &&
        candidate.type === variant.type &&
        JSON.stringify(candidate.nativeCode ?? []) ===
          JSON.stringify(variant.nativeCode ?? [])
    );
    if (!duplicate) current.variants.push(variant);
    if (variantPriority(variant) < variantPriority(current.primary)) {
      current.primary = variant;
    }
    current.updateDate ??= entry.update_date;
    current.whatsNew ??= entry.whatsnew;
  }

  return [...grouped.values()].map((release) => ({
    version: release.version,
    versionCode: release.versionCode,
    downloadUrl: release.primary.downloadUrl,
    fileSize: release.primary.fileSize,
    type: release.primary.type,
    nativeCode: release.primary.nativeCode,
    updateDate: release.updateDate,
    whatsNew: release.whatsNew,
    ...(release.variants.length > 1 ? { variants: release.variants } : {}),
  }));
}

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

function firstString(record: JsonRecord, ...keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

/**
 * Rank/CMS responses use the same card envelope as search, but the envelope
 * differs between app versions. Walk the JSON rather than tying the public
 * trending API to one response nesting level.
 */
function collectTrendingApps(
  value: unknown,
  apps: TrendingApp[],
  seen: Set<string>,
): void {
  if (Array.isArray(value)) {
    for (const item of value) collectTrendingApps(item, apps, seen);
    return;
  }
  const record = asRecord(value);
  if (!record) return;

  const nestedInfo = asRecord(record.app_info) ?? asRecord(record.appInfo);
  const info = nestedInfo ?? record;
  const packageName = firstString(info, "package_name", "packageName", "pkg_name", "pkgName");
  if (packageName && !seen.has(packageName)) {
    seen.add(packageName);
    const title = firstString(info, "title", "name", "app_name", "appName") || packageName;
    const iconUrl =
      firstString(info, "icon_url", "iconUrl", "icon") ||
      firstString(asRecord(asRecord(info.icon)?.thumbnail) ?? {}, "url") ||
      firstString(asRecord(asRecord(info.icon)?.original) ?? {}, "url");
    const detail = firstString(
      info,
      "detail_url",
      "detailUrl",
      "url",
    ) || firstString(asRecord(record.open_config) ?? {}, "url");
    apps.push({
      title,
      iconUrl,
      detailUrl: detail || `https://apkpure.com/${packageName}`,
    });
  }

  for (const [key, child] of Object.entries(record)) {
    if (key === "app_info" || key === "appInfo") continue;
    collectTrendingApps(child, apps, seen);
  }
}

/**
 * Normalize a package name the user/agent typed. Package names are
 * case-sensitive on the API, so we only trim and strip stray whitespace
 * (common when an agent pastes a name with a space or newline) — we do not
 * change case, because `com.whatsapp` and `COM.WHATSAPP` are not interchangeable
 * for every app and lowercasing could silently target a different package.
 */
function normalizePackageName(packageName: string): string {
  return packageName.replace(/\s+/g, "").trim();
}

export class ApkPure {
  private config: Required<SdkConfig>;
  private mobile: MobileClient;
  private scraper: ScrapingClient;
  private _initPromise: Promise<void>;

  constructor(config?: Partial<SdkConfig>) {
    // Normalize legacy aliases: "api" (mobile API) -> "android",
    // "scraping" (website) -> "web". "auto" keeps the old behavior of
    // trying Android first and falling back to web.
    const mode = normalizeMode(config?.mode ?? DEFAULT_CONFIG.mode);
    this.config = { ...DEFAULT_CONFIG, ...config, mode };
    this._initPromise = this._init(config);
    this.mobile = new MobileClient({ ...config, proxy: this.config.proxy });
    this.scraper = new ScrapingClient(this.config.timeout, this.config.proxy);
  }

  private async _init(config?: Partial<SdkConfig>) {
    if (!this.config.proxy) {
      const detected = await detectProxy();
      if (detected) {
        this.config.proxy = detected.url;
        this.mobile = new MobileClient({ ...config, proxy: detected.url });
        this.scraper = new ScrapingClient(this.config.timeout, detected.url);
      }
    }
  }

  private async ensureReady() {
    await this._initPromise;
  }

  async search(query: string, page = 1): Promise<SearchResult> {
    query = query.trim();
    // An empty query is treated by the API as "match everything" and returns a
    // 27-app default list. Returning that as search hits is misleading, so an
    // empty query yields no results instead.
    if (!query) return { apps: [], page };
    await this.ensureReady();
    if (useWeb(this.config)) {
      return this.scraper.search(query);
    }
    try {
      const resp = await this.mobile.search(query, page);
      const apps: AppInfo[] = [];
      const seen = new Set<string>();
      // The live search feed usually carries `app_info`, but for some
      // recommendations it only carries the package name inside an
      // `open_config.url`. Fall back to a targeted detail lookup so a result
      // never comes back without a name/version.
      const missing: Array<{ packageName: string; openUrl?: string }> = [];
      for (const block of resp.data?.data ?? []) {
        for (const item of block.data ?? []) {
          const info = item.app_info;
          if (!info) {
            const candidate = extractPackageFromOpenConfig(item.open_config);
            if (candidate) missing.push({ packageName: candidate, openUrl: item.open_config?.url });
            continue;
          }
          if (!info.package_name || seen.has(info.package_name)) continue;
          seen.add(info.package_name);
          apps.push({
            packageName: info.package_name,
            name: info.title,
            version: info.version_name ?? "",
            iconUrl: info.icon_url,
            description: info.description_short,
            category: info.category,
            developer: info.developer,
            rating: info.rating,
          });
        }
      }
      // Fill gaps concurrently but bounded; failures are skipped, never thrown.
      const candidates = missing
        .filter((m) => !seen.has(m.packageName))
        .slice(0, 8);
      if (candidates.length) {
        const details = await Promise.all(
          candidates.map(async ({ packageName }) => {
            try {
              const detail = await this.mobile.getDetail(packageName);
              return detail.app_detail
                ? {
                  packageName: detail.app_detail.package_name || packageName,
                  name: detail.app_detail.title || packageName,
                  version: detail.app_detail.version_name ?? "",
                  iconUrl: detail.app_detail.icon_url,
                  description: detail.app_detail.description_short,
                  developer: detail.app_detail.developer,
                  category: detail.app_detail.category ?? detail.app_detail.category_name,
                  rating: detail.app_detail.review_stars === undefined
                    ? undefined
                    : String(detail.app_detail.review_stars),
                }
                : null;
            } catch {
              return null;
            }
          })
        );
        for (const app of details) {
          if (!app || seen.has(app.packageName)) continue;
          seen.add(app.packageName);
          apps.push(app);
        }
      }
      if (!apps.length) recordDrift("search", "GET /v3/search_query_new", "data.data.0.data");
      return { apps, page };
    } catch (err) {
      if (useFallback(this.config)) {
        return this.scraper.search(query);
      }
      throw explainFailure(`Search failed for "${query}"`, err);
    }
  }

  async getInfo(packageName: string): Promise<AppDetail | null> {
    packageName = normalizePackageName(packageName);
    if (!packageName) return null;
    await this.ensureReady();
    if (useWeb(this.config)) {
      return this.scraper.getInfo(packageName);
    }
    try {
      const resp = await this.mobile.getDetail(packageName);
      const d = resp.app_detail;
      if (!d) {
        // An empty app_detail for an unknown package is a normal "not found",
        // not protocol drift — flagging it would let any typo'd package name
        // raise a false drift alert. Only a *present* but incomplete detail
        // signals a renamed field.
        return null;
      }
      // Silent degradation guard: the parsers below tolerate absent fields by
      // filling defaults, so a renamed field would otherwise yield an app with
      // no version/URL instead of an error. Report those gaps instead.
      const gaps: string[] = [];
      if (!d.version_name) gaps.push("app_detail.version_name");
      if (!d.asset?.url) gaps.push("app_detail.asset.url");
      if (!d.title) gaps.push("app_detail.title");
      if (gaps.length) recordDrift("info", "GET /v3/get_app_detail", ...gaps);
      const rating = d.review_stars ?? d.comment_score_stars ?? d.rating;
      return {
        packageName: d.package_name,
        name: d.title,
        version: d.version_name ?? "",
        versionCode: Number(d.version_code) || 0,
        iconUrl: d.icon_url,
        description: d.description_short || d.description,
        developer: d.developer,
        rating: rating === undefined || rating === null ? undefined : String(rating),
        category: d.category ?? d.category_name,
        updateDate: d.update_date,
        requiresAndroid: d.requires_android,
        downloadUrl: d.asset?.url ?? "",
        fileType:
          (d.asset?.type?.toLowerCase() as "apk" | "xapk" | "apks") ?? "apk",
        screenshots: extractScreenshotUrls(d.screenshots),
        nativeCode: d.native_code,
      };
    } catch (err) {
      if (useFallback(this.config)) {
        return this.scraper.getInfo(packageName);
      }
      throw explainFailure(`Get info failed for "${packageName}"`, err);
    }
  }

  async getVersions(packageName: string): Promise<AppVersion[]> {
    packageName = normalizePackageName(packageName);
    if (!packageName) return [];
    await this.ensureReady();
    if (useWeb(this.config)) {
      return this.scraper.getVersions(packageName);
    }
    try {
      const response = await this.mobile.getVersionHistory(packageName);
      if (!Array.isArray(response.version_list)) {
        recordDrift("versions", "GET /v3/get_app_his_version", "version_list");
        return [];
      }
      const versions = mapMobileVersions(response.version_list);
      if (response.version_list.length && !versions.length) {
        // Rows came back but none survived parsing — the row shape changed.
        recordDrift(
          "versions",
          "GET /v3/get_app_his_version",
          "version_list.asset.url",
        );
      }
      return versions;
    } catch (err) {
      if (useFallback(this.config)) {
        return this.scraper.getVersions(packageName);
      }
      throw explainFailure(`Get versions failed for "${packageName}"`, err);
    }
  }

  async download(
    packageName: string,
    options: DownloadOptions
  ): Promise<DownloadResult> {
    packageName = normalizePackageName(packageName);
    if (!packageName) throw new Error("package name is empty");
    await this.ensureReady();
    const detail = await this.getInfo(packageName);
    if (!detail?.downloadUrl) {
      throw new Error(`No download URL found for "${packageName}"`);
    }

    const version = options.version ?? detail.version;

    let downloadUrl = detail.downloadUrl;
    let fileType = detail.fileType;

    if (options.version && options.version !== detail.version) {
      const versions = await this.getVersions(packageName);
      const target = versions.find((v) => v.version === options.version);
      if (!target) {
        throw new Error(
          `Version "${options.version}" not found for "${packageName}"`
        );
      }
      if (!useWeb(this.config) && target.downloadUrl) {
        downloadUrl = target.downloadUrl;
      } else {
        const directUrl = await this.scraper.getDownloadUrl(
          packageName,
          target.versionCode
        );
        if (directUrl) downloadUrl = directUrl;
      }
      fileType = target.type;
    }

    return downloadApk(downloadUrl, packageName, version, fileType, options, this.config.proxy);
  }

  async trending(): Promise<TrendingApp[]> {
    await this.ensureReady();
    if (useWeb(this.config)) return this.scraper.trending();
    try {
      // `get_top` is the Android home-rank feed. `get_market_rank` returns an
      // empty list on the live host, and the website `/game-24h` page is
      // hard-blocked by Cloudflare, so this is the working trending source.
      const response = await this.mobile.getTrending(1, 10);
      const apps: TrendingApp[] = [];
      collectTrendingApps(response, apps, new Set<string>());
      if (apps.length > 0) return apps;
      recordDrift("trending", "GET /v3/get_top", "data.0.data");
    } catch {
      // fall through to the web channel below
    }
    if (useFallback(this.config)) {
      try {
        return await this.scraper.trending();
      } catch {
        return [];
      }
    }
    return [];
  }
}
