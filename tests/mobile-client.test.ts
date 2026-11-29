import { describe, test, expect, vi, beforeEach } from "vitest";
import {
  MOBILE_ANDROID_ROUTES,
  MOBILE_LEGACY_ROUTES,
  MobileClient,
  encodeMultipart,
} from "../src/client/mobile-client.js";
import { mobileRequest, resolveEntries } from "../src/client/mobile-transport.js";
import { resolveViaDoh } from "../src/utils/resolve.js";
import type {
  MobileSearchResponse,
  MobileDetailResponse,
  MobileVersionHistoryResponse,
} from "../src/types/api.js";

vi.mock("../src/client/mobile-transport.js", () => ({
  mobileRequest: vi.fn(),
  resolveEntries: vi.fn((host, ips) => ips.map((ip) => `${host}:443:${ip}`)),
}));
vi.mock("../src/utils/resolve.js", () => ({
  resolveViaDoh: vi.fn().mockResolvedValue([]),
}));

const mockedMobileRequest = vi.mocked(mobileRequest);
const mockedResolveViaDoh = vi.mocked(resolveViaDoh);

function mockBody(obj: unknown): void {
  mockedMobileRequest.mockResolvedValueOnce({
    status: 200,
    headers: {},
    body: Buffer.from(JSON.stringify(obj)),
  });
}

describe("MobileClient", () => {
  let client: MobileClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new MobileClient();
  });

  test("exposes every command extracted from the Android ClientChannel", () => {
    const apkCommands = new Set([
      "acommunity_boost", "acommunity_game_boost_heart_beat", "acommunity_get_boost_game_list",
      "add_installed_apk", "aigc_create_task", "aigc_del_my_work", "aigc_del_role",
      "aigc_report_popup", "aigc_template_list", "aigc_update_role", "app_manage_recommend",
      "batch_get_app_detail", "batch_get_game_info", "bind_game_account", "cancel_receive_kol",
      "chat_robot_chat", "del_installed_apk", "dislike_queue_game", "event_upload", "event_upload_v2",
      "exit_popup_recommend", "game_video", "get_all_module_data", "get_all_tabs", "get_apk_auto_open_cfg",
      "get_app_category", "get_app_detail", "get_app_developer", "get_app_events", "get_app_his_version",
      "get_app_list_about_tag", "get_app_recommend", "get_app_relate", "get_app_similar", "get_banner",
      "get_banner_slot_country", "get_boost_game_list", "get_cfg", "get_clean_ad", "get_clean_limit",
      "get_country_info", "get_exp_info", "get_game_popup", "get_homepage_custom_new", "get_market_ad_icon",
      "get_market_category", "get_market_custom_new", "get_market_rank", "get_me_rcm", "get_mod_card",
      "get_open_window", "get_page_ad_popup", "get_recommend_install_apps", "get_reddot_config",
      "get_search_hot_words", "get_search_noresult_recommend_app", "get_smart_card", "get_task_list",
      "get_telegram_enter_card", "get_third_tab", "get_tool_display_config", "get_top", "get_top_developer_list",
      "get_topic_list", "get_topics", "get_upcoming_card", "get_update_page_ad", "get_user_exp_info", "get_vl_page",
      "get_welfare_enter_info", "hot_search_24_hour_new", "ius_get_update", "ius_report_update",
      "multi_add_installed_apk", "online_installed_page", "open_screen", "other_also_search", "projecta_pendant",
      "pull_queue_all_labels", "pull_queue_entrance", "pull_queue_games", "pull_upgrade_config",
      "pull_upgrade_config_v2", "pull_upgrade_style", "push_svr_pull_info", "push_svr_token_qimei_sub",
      "receive_kol", "report", "report_clean", "search_hint", "search_query_new", "search_user",
      "select_queue_labels", "send_email_2_developer", "suggestion", "sync_download_history", "topic_video",
      "trigger", "trigger_crawler_task", "user_guidance", "you_may_also_like",
      "check_need_report", "chat_robot_pendant", "get_app_update", "get_game_booster_tip",
      "get_rainbow_config", "get_third_active_tab", "get_topic_app_banner_list",
    ]);
    const routes = new Map(MOBILE_ANDROID_ROUTES.map((route) => [route.command, route]));
    expect([...apkCommands].filter((command) => !routes.has(command))).toEqual([]);
    expect([...routes.values()].filter((route) => typeof (client as any)[route.methodName] !== "function")).toEqual([]);
  });

  test("exposes every statically discovered legacy ServerProtoBuf route", () => {
    const routes = new Map(MOBILE_LEGACY_ROUTES.map((route) => [route.path, route]));
    expect(routes.size).toBe(MOBILE_LEGACY_ROUTES.length);
    expect([...routes.values()].filter((route) => typeof (client as any)[route.methodName] !== "function")).toEqual([]);
  });

  test("uses the legacy X-* headers and GET protocol", async () => {
    mockBody({ data: [] });
    await client.legacyUserInfo({ user_id: "u" });

    const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
    expect(url).toContain("https://api.pureapk.com/m/v3/user/info");
    expect(url).toContain("hl=en-US");
    expect(url).toContain("user_id=u");
    expect(options.method).toBe("GET");
    expect(options.headers["X-Auth-Key"]).toBeTruthy();
    expect(options.headers["X-Abis"]).toEqual([
      "x86_64", "arm64-v8a", "x86", "armeabi-v7a", "armeabi",
    ]);
    expect(options.headers["Ual-Access-Signature"]).toBeUndefined();
    expect(options.headers["Content-Type"]).toBeUndefined();
  });

  test("preserves legacy JSON POST bodies", async () => {
    mockBody({ ok: true });
    await client.legacyAppEditTag({ tag_id: 1 });

    const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
    expect(url).toContain("/m/v3/app/edit_app_tag");
    expect(options.method).toBe("POST");
    expect(options.headers["Content-Type"]).toContain("application/json");
    expect(String(options.body)).toContain('"tag_id":1');
  });

  test("legacyRaw preserves binary responses and comment-specific headers", async () => {
    mockedMobileRequest.mockResolvedValueOnce({
      status: 200,
      headers: {},
      body: Buffer.from([1, 2, 3]),
    });

    const result = await client.legacyRaw("comment/detail", {
      query: { comment_id: "c" },
    });

    expect([...result]).toEqual([1, 2, 3]);
    const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
    expect(url).toContain("/m/v3/comment/detail");
    expect(options.headers["X-Imei"]).toBeDefined();
  });

  test("encodes the APK multipart upload envelope", async () => {
    const encoded = encodeMultipart([
      { name: "req_obj", data: '{"avatar":"x"}' },
      { name: "file", filename: "avatar.png", contentType: "image/*", data: Buffer.from([1, 2, 3]) },
    ]);
    expect(encoded.contentType).toMatch(/^multipart\/form-data; boundary=----APKPureSDK/);
    const text = encoded.body.toString("utf8");
    expect(text).toContain('name="req_obj"');
    expect(text).toContain('name="file"; filename="avatar.png"');
    expect(text).toContain("Content-Type: image/*");
    expect(encoded.body.slice(-4).toString("utf8")).toBe("--\r\n");
  });

  test("sends legacy avatar uploads as multipart POST", async () => {
    mockBody({ ok: true });
    await client.legacyUserEditUserAvatarMultipart([
      { name: "file", filename: "avatar.jpg", contentType: "image/*", data: Buffer.from([9, 8, 7]) },
    ]);

    const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
    expect(url).toContain("/m/v3/user/edit_user_avatar");
    expect(options.method).toBe("POST");
    expect(Buffer.isBuffer(options.body)).toBe(true);
    expect(options.headers["Content-Type"]).toMatch(/^multipart\/form-data; boundary=/);
    expect(options.body.toString("utf8")).toContain('filename="avatar.jpg"');
  });

  test("encodes the typed pull_upgrade_config Nano request", async () => {
    mockBody({ ok: true });
    await client.pullUpgradeConfig(2, "deadbeef");

    const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
    expect(url).toContain("/v3/pull_upgrade_config");
    expect(options.method).toBe("POST");
    expect([...options.body]).toEqual([0x08, 0x02, 0x12, 0x08, ...Buffer.from("deadbeef")]);
    expect(options.headers["Content-Type"]).toBe("application/octet-stream");
  });

  test("uses the old Android auto-update GET contract", async () => {
    mockBody({ version: "3.20.7902" });
    await client.autoUpdateConfig({ project: "aegon", beta: true, query: { patch: "1" } });

    const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe("https://api.pureapk.com/pure-api/config/auto_update");
    expect(parsed.searchParams.get("project")).toBe("aegon_beta");
    expect(parsed.searchParams.get("isBeta")).toBe("true");
    expect(parsed.searchParams.get("patch")).toBe("1");
    expect(options.method).toBe("GET");
    expect(options.headers["Ual-Access-Signature"]).toBeUndefined();
    expect(options.headers["X-Auth-Key"]).toBeUndefined();
  });

  test("builds TrackingReportApi2 event query and uses plain GET", async () => {
    mockBody({ requestId: "r1" });
    await client.reportDownloadEvent("download_start", {
      apk_download_id: "d1",
      package_name: "com.example.app",
      recommend_id: "rec/1",
      gaid: "gaid",
      oaid: "oaid",
      android_id: "android",
      is_install_gms: false,
      is_update_task: true,
      model_type: "phone",
      position: 2,
    });

    const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe("https://t.apkpure.net/api/tracking");
    expect(parsed.searchParams.get("type")).toBe("android");
    expect(parsed.searchParams.get("event_code")).toBe("download_start");
    expect(parsed.searchParams.get("download_id")).toBe("d1");
    expect(parsed.searchParams.get("pkgname")).toBe("com.example.app");
    expect(parsed.searchParams.get("recommend_id")).toBe("rec/1");
    expect(parsed.searchParams.get("is_install_gms")).toBe("0");
    expect(parsed.searchParams.get("is_update_task")).toBe("1");
    expect(JSON.parse(parsed.searchParams.get("ext_info") ?? "{}"))
      .toEqual({ model_type: "phone", position: 2 });
    expect(options.method).toBe("GET");
    expect(options.headers["Accept-Language"]).toBe("en-US;q=0.9");
    expect(options.headers["Ual-Access-Signature"]).toBeUndefined();
  });

  test("supports dynamic binary upload URLs", async () => {
    mockedMobileRequest.mockResolvedValueOnce({ status: 200, headers: {}, body: Buffer.from([4, 5]) });
    const result = await client.legacyRawUrl("https://hyapi.upload.app/upload/complete", {
      method: "POST",
      body: Buffer.from([1, 2, 3]),
    });

    expect([...result]).toEqual([4, 5]);
    const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
    expect(url).toBe("https://hyapi.upload.app/upload/complete");
    expect(options.method).toBe("POST");
    expect(options.headers["X-Auth-Key"]).toBeTruthy();
    expect(options.headers["Content-Type"]).toBe("application/octet-stream");
  });

  describe("search()", () => {
    test("builds correct URL and parses search response", async () => {
      const mockResponse: MobileSearchResponse = {
        data: {
          data: [
            {
              data: [
                {
                  app_info: {
                    package_name: "org.telegram.messenger",
                    title: "Telegram",
                    icon_url: "https://icon.png",
                    version_name: "10.5.2",
                    description_short: "Fast messaging app",
                    category: "Communication",
                    developer: "Telegram LLC",
                    rating: "4.8",
                  },
                },
              ],
            },
          ],
        },
      };
      mockBody(mockResponse);

      const result = await client.search("telegram");

      expect(mockedMobileRequest).toHaveBeenCalledTimes(1);
      const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(url).toContain("hyapi.pureapk.com/v3/search_query_new");
      expect(url).toContain("key=telegram");
      expect(url).toContain("page=1");
      expect(url).toContain("hl=en-US");
      expect(url).toContain("searchType=active_search");
      expect(options.headers).toBeDefined();
      expect(options.headers["Ual-Access-Signature"]).toBe("");

      expect(result.data.data).toHaveLength(1);
      expect(result.data.data[0].data[0].app_info.package_name).toBe(
        "org.telegram.messenger"
      );
      expect(result.data.data[0].data[0].app_info.title).toBe("Telegram");
    });

    test("uses custom page number", async () => {
      mockBody({ data: { data: [] } });
      await client.search("whatsapp", 3);
      const [url] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(url).toContain("page=3");
    });

    test("handles empty search results", async () => {
      mockBody({ data: { data: [] } });
      const result = await client.search("nonexistent");
      expect(result.data.data).toHaveLength(0);
    });

    test("handles multiple data blocks in search response", async () => {
      const mockResponse: MobileSearchResponse = {
        data: {
          data: [
            { data: [{ app_info: { package_name: "org.telegram.messenger", title: "Telegram" } }] },
            { data: [{ app_info: { package_name: "com.whatsapp", title: "WhatsApp" } }] },
          ],
        },
      };
      mockBody(mockResponse);
      const result = await client.search("messenger");
      expect(result.data.data).toHaveLength(2);
    });
  });

  describe("getDetail()", () => {
    test("uses the JSON route by default (live host rejects Nano/Proto with 555)", async () => {
      const mockResponse: MobileDetailResponse = {
        app_detail: {
          title: "Telegram",
          package_name: "org.telegram.messenger",
          version_name: "10.5.2",
          version_code: "10520",
          description_short: "Fast messaging",
          icon_url: "https://icon.png",
          category: "Communication",
          developer: "Telegram LLC",
          review_stars: 4.8,
          asset: { url: "https://download.example.com/telegram.apk", type: "apk" },
          screenshots: [
            { original: { url: "https://screenshot1.png" }, thumbnail: { url: "t1" } },
          ],
          update_date: "2024-01-01",
        },
      };
      mockBody(mockResponse);

      const result = await client.getDetail("org.telegram.messenger");

      expect(mockedMobileRequest).toHaveBeenCalledTimes(1);
      const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(url).toContain("hyapi.pureapk.com/v3/get_app_detail");
      expect(url).toContain("package_name=org.telegram.messenger");
      expect(options.method).toBe("GET");
      expect(options.body).toBeUndefined();
      expect(options.headers["Ual-Access-Signature"]).toBe("");

      expect(result.app_detail.package_name).toBe("org.telegram.messenger");
      expect(result.app_detail.title).toBe("Telegram");
      expect(result.app_detail.asset?.url).toBe(
        "https://download.example.com/telegram.apk"
      );
    });

    test("getDetail({ binary: true }) sends the Nano/Proto POST", async () => {
      const mockResponse: MobileDetailResponse = {
        app_detail: {
          title: "Telegram",
          package_name: "org.telegram.messenger",
          version_name: "10.5.2",
          asset: { url: "https://download.example.com/telegram.apk", type: "apk" },
        },
      };
      mockBody(mockResponse);

      const result = await client.getDetail("org.telegram.messenger", { binary: true });

      const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(url).toContain("hyapi.pureapk.com/v3/get_app_detail");
      expect(url).not.toContain("package_name=");
      expect(options.method).toBe("POST");
      expect(Buffer.isBuffer(options.body)).toBe(true);
      expect(options.body[0]).toBe(0x0a);
      expect(options.headers["Content-Type"]).toBe("application/octet-stream");
      expect(options.headers["Ual-Access-Signature"]).toBeTruthy();
      expect(options.headers["Ual-Access-Nonce"]).toBeTruthy();
      expect(options.headers["Ual-Access-Timestamp"]).toBeTruthy();

      expect(result.app_detail.package_name).toBe("org.telegram.messenger");
      expect(result.app_detail.asset?.url).toBe(
        "https://download.example.com/telegram.apk"
      );
    });

    test("handles detail response with minimal fields", async () => {
      mockBody({ app_detail: { title: "TestApp", package_name: "com.test.app", version_name: "1.0" } });
      const result = await client.getDetail("com.test.app");
      expect(result.app_detail.package_name).toBe("com.test.app");
      expect(result.app_detail.version_name).toBe("1.0");
      expect(result.app_detail.asset).toBeUndefined();
    });
  });

  describe("getVersionHistory()", () => {
    test("requests version history and preserves version variants", async () => {
      const mockResponse: MobileVersionHistoryResponse = {
        version_list: [
          {
            package_name: "org.telegram.messenger",
            version_name: "10.5.2",
            version_code: 10520,
            native_code: ["arm64-v8a"],
            asset: {
              url: "https://download.example.com/telegram.apk",
              type: "APK",
              size: 1234,
            },
          },
        ],
      };
      mockBody(mockResponse);

      const result = await client.getVersionHistory("org.telegram.messenger");

      const [url, options] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(url).toContain("hyapi.pureapk.com/v3/get_app_his_version");
      expect(url).toContain("package_name=org.telegram.messenger");
      expect(url).toContain("hl=en-US");
      expect(options.headers["Ual-Access-Signature"]).toBe("");
      expect(result.version_list[0].asset?.url).toBe(
        "https://download.example.com/telegram.apk"
      );
    });
  });

  describe("URL construction", () => {
    test("encodes query parameters", async () => {
      mockBody({ data: { data: [] } });
      await client.search("test query");
      const [url] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(url).toContain("key=test+query");
    });

    test("uses configured timeout", async () => {
      const customClient = new MobileClient({ timeout: 5000 });
      mockBody({ data: { data: [] } });
      await customClient.search("test");
      const [, options] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(options.timeout).toBe(5000);
    });

    test("uses configured locale in mobile API query", async () => {
      const customClient = new MobileClient({ locale: "zh-CN" });
      mockBody({ data: { data: [] } });
      await customClient.search("test");
      const [url] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(url).toContain("hl=zh-CN");
    });

    test("uses configured proxy", async () => {
      const customClient = new MobileClient({ proxy: "http://127.0.0.1:7890" });
      mockBody({ data: { data: [] } });
      await customClient.search("test");
      const [, options] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(options.proxy).toBe("http://127.0.0.1:7890");
    });

    test("constructs URL without leading slash duplication", async () => {
      mockBody({ app_detail: { title: "T", package_name: "c.t", version_name: "1" } });
      await client.getDetail("com.test");
      const [url] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(url).not.toMatch(/\/\/get_app_detail/);
      expect(url).toContain("/v3/get_app_detail");
    });
  });

  describe("resolve()", () => {
    test("uses env APKPURE_MOBILE_RESOLVE when set", async () => {
      const prev = process.env.APKPURE_MOBILE_RESOLVE;
      process.env.APKPURE_MOBILE_RESOLVE = "104.20.24.85,172.66.150.6";
      mockBody({ app_detail: { title: "T", package_name: "c.t", version_name: "1" } });
      try {
        await client.getDetail("com.test");
      } finally {
        if (prev === undefined) delete process.env.APKPURE_MOBILE_RESOLVE;
        else process.env.APKPURE_MOBILE_RESOLVE = prev;
      }
      const [, options] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(options.resolve).toContain("hyapi.pureapk.com:443:104.20.24.85");
      expect(options.resolve).toContain("hyapi.pureapk.com:443:172.66.150.6");
      expect(mockedResolveViaDoh).not.toHaveBeenCalled();
    });

    test("falls back to DoH when env not set", async () => {
      mockedResolveViaDoh.mockResolvedValueOnce(["104.20.24.85"]);
      mockBody({ app_detail: { title: "T", package_name: "c.t", version_name: "1" } });
      await client.getDetail("com.test");
      const [, options] = mockedMobileRequest.mock.calls[0] as [string, any];
      expect(mockedResolveViaDoh).toHaveBeenCalledWith("hyapi.pureapk.com");
      expect(options.resolve).toContain("hyapi.pureapk.com:443:104.20.24.85");
    });
  });

  describe("status handling", () => {
    test("throws on non-2xx response", async () => {
      mockedMobileRequest.mockResolvedValueOnce({
        status: 403,
        headers: {},
        body: Buffer.from("Forbidden"),
      });
      await expect(client.getDetail("com.test")).rejects.toThrow(/403/);
    });
  });

  describe("resolveEntries", () => {
    test("maps host+ips to resolve entries", () => {
      const entries = resolveEntries("hyapi.pureapk.com", ["1.2.3.4", "5.6.7.8"]);
      expect(entries).toEqual(["hyapi.pureapk.com:443:1.2.3.4", "hyapi.pureapk.com:443:5.6.7.8"]);
    });
  });
});
