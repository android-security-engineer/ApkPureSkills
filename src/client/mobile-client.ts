import { randomUUID } from "node:crypto";
import { makeLegacyMobileHeaders, makeMobileHeaders, signBody } from "../utils/headers.js";
import { MOBILE_CONFIG, DEFAULT_CONFIG } from "../config.js";
import type {
  MobileSearchResponse,
  MobileDetailResponse,
  MobileVersionHistoryResponse,
} from "../types/api.js";
import type { SdkConfig } from "../types/index.js";
import { mobileRequest, resolveEntries } from "./mobile-transport.js";
import { resolveViaDoh } from "../utils/resolve.js";
import {
  decodeGetAppDetailResponse,
  encodeBatchGetAppDetailRequest,
  encodeGetAppDetailRequest,
  encodePullUpgradeConfigRequest,
} from "../utils/protobuf.js";

export const MOBILE_ACCOUNT_BASE = "https://api.pureapk.com/m/v3";

/** Round-robin cursor for pinned Cloudflare edge IPs (see resolveFor). */
let pinnedIpCursor = 0;

export const MOBILE_UPDATE_CONFIG_URL =
  "https://api.pureapk.com/pure-api/config/auto_update";
export const MOBILE_TRACKING_URL =
  "https://t.apkpure.net/api/tracking?type=android";

export type MobileQuery = Record<string, string | number | boolean | undefined | null>;
export type MobileBody = unknown;
export type MobileProtocol = "client-channel" | "server-protobuf" | "plain";

export interface MobileMultipartPart {
  name: string;
  data: string | Buffer | Uint8Array;
  filename?: string;
  contentType?: string;
}

export interface MobileTrackingParams {
  apk_download_id?: string | number;
  package_name?: string;
  recommend_id?: string;
  is_update_task?: boolean | number | string;
  gaid?: string;
  oaid?: string;
  android_id?: string;
  is_install_vending?: boolean | number | string;
  is_install_gms?: boolean | number | string;
  is_install_gsf?: boolean | number | string;
  use_vpn?: boolean | number | string;
  version_code?: string | number;
  [key: string]: unknown;
}

export interface MobileAutoUpdateOptions {
  project?: string;
  beta?: boolean;
  query?: MobileQuery;
  headers?: Record<string, string | string[]>;
  responseType?: "json" | "buffer";
}

export interface MobileAndroidRoute {
  command: string;
  method: "GET" | "POST";
  methodName: string;
}

/**
 * Commands found in ClientChannel4 of the Android 3.20.7901 APK.
 *
 * The Android client defaults ClientChannel requests to POST; the GET entries
 * below are the calls whose request builder explicitly selects GET.  Keeping
 * this table public makes the coverage auditable and gives callers a stable
 * route catalogue even when a command has no strongly typed response model.
 */
export const MOBILE_ANDROID_ROUTES: readonly MobileAndroidRoute[] = ([
  ["acommunity_boost", "POST", "acommunityBoost"],
  ["acommunity_game_boost_heart_beat", "POST", "acommunityGameBoostHeartBeat"],
  ["acommunity_get_boost_game_list", "POST", "acommunityGetBoostGameList"],
  ["add_installed_apk", "POST", "addInstalledApk"],
  ["aigc_create_task", "POST", "aigcCreateTask"],
  ["aigc_del_my_work", "POST", "aigcDelMyWork"],
  ["aigc_del_role", "POST", "aigcDelRole"],
  ["aigc_report_popup", "POST", "aigcReportPopup"],
  ["aigc_template_list", "POST", "aigcTemplateList"],
  ["aigc_update_role", "POST", "aigcUpdateRole"],
  ["app_manage_recommend", "POST", "appManageRecommend"],
  ["batch_get_app_detail", "POST", "batchGetAppDetail"],
  ["batch_get_game_info", "GET", "batchGetGameInfo"],
  ["bind_game_account", "POST", "bindGameAccount"],
  ["cancel_receive_kol", "POST", "cancelReceiveKol"],
  ["chat_robot_chat", "POST", "chatRobotChat"],
  ["del_installed_apk", "POST", "delInstalledApk"],
  ["dislike_queue_game", "GET", "dislikeQueueGame"],
  ["event_upload", "POST", "eventUpload"],
  ["event_upload_v2", "POST", "eventUploadV2"],
  ["exit_popup_recommend", "POST", "exitPopupRecommend"],
  ["game_video", "GET", "gameVideo"],
  ["get_all_module_data", "POST", "getAllModuleData"],
  ["get_all_tabs", "POST", "getAllTabs"],
  ["get_apk_auto_open_cfg", "GET", "getApkAutoOpenCfg"],
  ["get_app_category", "GET", "getAppCategory"],
  ["get_app_detail", "POST", "getAppDetail"],
  ["get_app_developer", "GET", "getAppDeveloper"],
  ["get_app_events", "POST", "getAppEvents"],
  ["get_app_his_version", "GET", "getAppHisVersion"],
  ["get_app_list_about_tag", "GET", "getAppListAboutTag"],
  ["get_app_recommend", "GET", "getAppRecommend"],
  ["get_app_relate", "POST", "getAppRelate"],
  ["get_app_similar", "GET", "getAppSimilar"],
  ["get_banner", "POST", "getBanner"],
  ["get_banner_slot_country", "GET", "getBannerSlotCountry"],
  ["get_boost_game_list", "POST", "getBoostGameList"],
  ["get_cfg", "POST", "getCfg"],
  ["get_clean_ad", "POST", "getCleanAd"],
  ["get_clean_limit", "POST", "getCleanLimit"],
  ["get_country_info", "POST", "getCountryInfo"],
  ["get_exp_info", "POST", "getExpInfo"],
  ["get_game_popup", "POST", "getGamePopup"],
  ["get_homepage_custom_new", "GET", "getHomepageCustomNew"],
  ["get_market_ad_icon", "POST", "getMarketAdIcon"],
  ["get_market_category", "GET", "getMarketCategory"],
  ["get_market_custom_new", "POST", "getMarketCustomNew"],
  ["get_market_rank", "GET", "getMarketRank"],
  ["get_me_rcm", "POST", "getMeRcm"],
  ["get_mod_card", "GET", "getModCard"],
  ["get_open_window", "POST", "getOpenWindow"],
  ["get_page_ad_popup", "POST", "getPageAdPopup"],
  ["get_recommend_install_apps", "POST", "getRecommendInstallApps"],
  ["get_reddot_config", "POST", "getReddotConfig"],
  ["get_search_hot_words", "POST", "getSearchHotWords"],
  ["get_search_noresult_recommend_app", "POST", "getSearchNoresultRecommendApp"],
  ["get_smart_card", "GET", "getSmartCard"],
  ["get_task_list", "POST", "getTaskList"],
  ["get_telegram_enter_card", "POST", "getTelegramEnterCard"],
  ["get_third_tab", "POST", "getThirdTab"],
  ["get_tool_display_config", "POST", "getToolDisplayConfig"],
  ["get_top", "GET", "getTop"],
  ["get_top_developer_list", "GET", "getTopDeveloperList"],
  ["get_topic_list", "GET", "getTopicList"],
  ["get_topics", "GET", "getTopics"],
  ["get_upcoming_card", "POST", "getUpcomingCard"],
  ["get_update_page_ad", "POST", "getUpdatePageAd"],
  ["get_user_exp_info", "POST", "getUserExpInfo"],
  ["get_vl_page", "POST", "getVlPage"],
  ["get_welfare_enter_info", "POST", "getWelfareEnterInfo"],
  ["hot_search_24_hour_new", "POST", "hotSearch24HourNew"],
  ["ius_get_update", "POST", "iusGetUpdate"],
  ["ius_report_update", "POST", "iusReportUpdate"],
  ["multi_add_installed_apk", "POST", "multiAddInstalledApk"],
  ["online_installed_page", "POST", "onlineInstalledPage"],
  ["open_screen", "POST", "openScreen"],
  ["other_also_search", "GET", "otherAlsoSearch"],
  ["projecta_pendant", "POST", "projectaPendant"],
  ["pull_queue_all_labels", "POST", "pullQueueAllLabels"],
  ["pull_queue_entrance", "POST", "pullQueueEntrance"],
  ["pull_queue_games", "GET", "pullQueueGames"],
  ["pull_upgrade_config", "POST", "pullUpgradeConfig"],
  ["pull_upgrade_config_v2", "POST", "pullUpgradeConfigV2"],
  ["pull_upgrade_style", "POST", "pullUpgradeStyle"],
  ["push_svr_pull_info", "POST", "pushSvrPullInfo"],
  ["push_svr_token_qimei_sub", "POST", "pushSvrTokenQimeiSub"],
  ["receive_kol", "POST", "receiveKol"],
  ["report", "POST", "report"],
  ["report_clean", "POST", "reportClean"],
  ["search_hint", "POST", "searchHint"],
  ["search_query_new", "GET", "searchQueryNew"],
  ["search_user", "GET", "searchUser"],
  ["select_queue_labels", "POST", "selectQueueLabels"],
  ["send_email_2_developer", "POST", "sendEmail2Developer"],
  ["suggestion", "POST", "suggestion"],
  ["sync_download_history", "POST", "syncDownloadHistory"],
  ["topic_video", "GET", "topicVideo"],
  ["trigger", "POST", "trigger"],
  ["trigger_crawler_task", "POST", "triggerCrawlerTask"],
  ["user_guidance", "POST", "userGuidance"],
  ["you_may_also_like", "POST", "youMayAlsoLike"],
  // These are present in the same APK but are assembled through a different
  // request helper, so they do not appear in the f42993d command field scan.
  ["check_need_report", "POST", "checkNeedReport"],
  ["chat_robot_pendant", "POST", "chatRobotPendant"],
  ["get_app_update", "POST", "getAppUpdate"],
  ["get_game_booster_tip", "POST", "getGameBoosterTip"],
  ["get_rainbow_config", "POST", "getRainbowConfig"],
  ["get_third_active_tab", "POST", "getThirdActiveTab"],
  ["get_topic_app_banner_list", "GET", "getTopicAppBannerList"],
] as const).map(([command, method, methodName]) => ({ command, method, methodName }));

export interface MobileLegacyRoute {
  path: string;
  method: "GET" | "POST";
  methodName: string;
}

/**
 * Routes assembled by ServerProtoBufV33/UrlParamV3 in the Android APK.
 *
 * This is a separate protocol from ClientChannel4: it targets api.pureapk.com,
 * uses X-* device headers, and selects GET or POST from the presence of a
 * request object/byte array.  The catalogue includes the literal CMS paths
 * present in the APK as well as the paths passed directly to ServerProtoBufV33.
 */
export const MOBILE_LEGACY_ROUTES: readonly MobileLegacyRoute[] = ([
  ["app/app_manager_source_config", "POST", "legacyAppManagerSourceConfig"],
  ["app/detail", "GET", "legacyAppDetail"],
  ["app/edit_app_tag", "POST", "legacyAppEditTag"],
  ["app/get_followed", "GET", "legacyAppGetFollowed"],
  ["app/get_my_tag", "GET", "legacyAppGetMyTag"],
  ["app/multiple_pre_register", "POST", "legacyAppMultiplePreRegister"],
  ["app/pre_register", "POST", "legacyAppPreRegister"],
  ["app/pre_register_history", "GET", "legacyAppPreRegisterHistory"],
  ["app/release_app_dialog", "GET", "legacyAppReleaseAppDialog"],
  ["app/request_update", "POST", "legacyAppRequestUpdate"],
  ["app/tag_auto_complete", "GET", "legacyAppTagAutoComplete"],
  ["app/update", "POST", "legacyAppUpdate"],
  ["captcha", "GET", "legacyCaptcha"],
  ["check_update", "GET", "legacyCheckUpdate"],
  ["cms/ai_headline", "GET", "legacyCmsAiHeadline"],
  ["cms/hot_hashtags", "GET", "legacyCmsHotHashtags"],
  ["cms/init", "GET", "legacyCmsInit"],
  ["cms/notify", "GET", "legacyCmsNotify"],
  ["cms/open_config", "GET", "legacyCmsOpenConfig"],
  ["cms/search_hashtag", "GET", "legacyCmsSearchHashtag"],
  ["cms/search_user", "GET", "legacyCmsSearchUser"],
  ["cms/get_third_tab", "GET", "legacyCmsGetThirdTab"],
  ["cms/topic", "GET", "legacyCmsTopic"],
  ["comment/cancel_collect_app", "POST", "legacyCommentCancelCollectApp"],
  ["comment/cancel_collect_comment", "POST", "legacyCommentCancelCollectComment"],
  ["comment/cancel_follow_app", "POST", "legacyCommentCancelFollowApp"],
  ["comment/children", "GET", "legacyCommentChildren"],
  ["comment/collect_app", "POST", "legacyCommentCollectApp"],
  ["comment/collect_comment", "POST", "legacyCommentCollectComment"],
  ["comment/collected_app", "GET", "legacyCommentCollectedApp"],
  ["comment/collected_comment", "GET", "legacyCommentCollectedComment"],
  ["comment/collected_hashtag", "GET", "legacyCommentCollectedHashtag"],
  ["comment/comment_cancel", "POST", "legacyCommentCancel"],
  ["comment/comment_list", "GET", "legacyCommentList"],
  ["comment/comment_sup", "POST", "legacyCommentSup"],
  ["comment/detail", "GET", "legacyCommentDetail"],
  ["comment/follow_app", "POST", "legacyCommentFollowApp"],
  ["comment/follow_hashtag", "POST", "legacyCommentFollowHashtag"],
  ["comment/get_s3_config", "GET", "legacyCommentGetS3Config"],
  ["comment/hashtag_detail", "GET", "legacyCommentHashtagDetail"],
  ["comment/notify_comment", "GET", "legacyCommentNotifyComment"],
  ["comment/refered", "GET", "legacyCommentRefered"],
  ["comment/submit", "POST", "legacyCommentSubmit"],
  ["comment/edit_comment", "POST", "legacyCommentEditComment"],
  ["comment/update_headline_comment", "POST", "legacyCommentUpdateHeadlineComment"],
  ["comment/upload_tube", "POST", "legacyCommentUploadTube"],
  ["comment/user_comment", "GET", "legacyCommentUserComment"],
  ["comment/user_reply", "GET", "legacyCommentUserReply"],
  ["comment/vote", "POST", "legacyCommentVote"],
  ["comment/vote_cancel", "POST", "legacyCommentVoteCancel"],
  ["config/base_async", "POST", "legacyConfigBaseAsync"],
  ["page/developer-badge.html", "GET", "legacyDeveloperBadge"],
  ["save_device", "GET", "legacySaveDevice"],
  ["user/bind_social", "POST", "legacyUserBindSocial"],
  ["user/cancel_follow", "POST", "legacyUserCancelFollow"],
  ["user/cancellation_account", "POST", "legacyUserCancellationAccount"],
  ["user/clear_history_hashtag", "POST", "legacyUserClearHistoryHashtag"],
  ["user/edit_password", "POST", "legacyUserEditPassword"],
  ["user/edit_password_by_email", "POST", "legacyUserEditPasswordByEmail"],
  ["user/edit_user_info", "POST", "legacyUserEditUserInfo"],
  ["user/follow", "POST", "legacyUserFollow"],
  ["user/get_followed", "GET", "legacyUserGetFollowed"],
  ["user/get_user_tag", "GET", "legacyUserGetUserTag"],
  ["user/info", "GET", "legacyUserInfo"],
  ["user/login", "POST", "legacyUserLogin"],
  ["user/login_social", "POST", "legacyUserLoginSocial"],
  ["user/logout", "POST", "legacyUserLogout"],
  ["user/notify_list", "GET", "legacyUserNotifyList"],
  ["user/notify_modify", "POST", "legacyUserNotifyModify"],
  ["user/notify_token", "POST", "legacyUserNotifyToken"],
  ["user/register", "POST", "legacyUserRegister"],
  ["user/send_verify_email", "POST", "legacyUserSendVerifyEmail"],
  ["user/upload_personal_data", "POST", "legacyUserUploadPersonalData"],
  ["user/verify_email", "POST", "legacyUserVerifyEmail"],
  ["user/verify_email_for_pwd", "POST", "legacyUserVerifyEmailForPwd"],
  ["cms/app_category", "GET", "legacyCmsAppCategory"],
  ["cms/app_developer", "GET", "legacyCmsAppDeveloper"],
  ["cms/app_recommend", "GET", "legacyCmsAppRecommend"],
  ["cms/app_similar", "GET", "legacyCmsAppSimilar"],
  ["cms/app_version", "GET", "legacyCmsAppVersion"],
  ["cms/category_all", "GET", "legacyCmsCategoryAll"],
  ["cms/comment/refered", "GET", "legacyCmsCommentRefered"],
  ["cms/comment_news", "GET", "legacyCmsCommentNews"],
  ["cms/comment_tube", "GET", "legacyCmsCommentTube"],
  ["cms/custom_page", "GET", "legacyCmsCustomPage"],
  ["cms/top", "GET", "legacyCmsTop"],
  ["cms/top_developer_list", "GET", "legacyCmsTopDeveloperList"],
  ["cms/topic_app_banner_list", "GET", "legacyCmsTopicAppBannerList"],
  ["cms/topic_list", "GET", "legacyCmsTopicList"],
  ["cms/tops", "GET", "legacyCmsTops"],
  ["cms/search_query", "GET", "legacyCmsSearchQuery"],
  ["config/app/", "GET", "legacyConfigApp"],
  ["user/edit_user_avatar", "POST", "legacyUserEditUserAvatar"],
  ["user/get_fans", "GET", "legacyUserGetFans"],
] as const).map(([path, method, methodName]) => ({ path, method, methodName }));

/** Backward-compatible name for callers that group the old API as account routes. */
export const MOBILE_ACCOUNT_ROUTES = MOBILE_LEGACY_ROUTES;

export interface MobileRequestOptions {
  method?: "GET" | "POST" | string;
  query?: MobileQuery;
  body?: MobileBody;
  baseUrl?: string;
  protocol?: MobileProtocol;
  headers?: Record<string, string | string[]>;
  responseType?: "json" | "buffer";
  contentType?: string;
  multipart?: MobileMultipartPart[];
}

const MOBILE_VERSION_CODE = 3207917;

function queryString(query: MobileQuery | undefined): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.set(key, String(value));
  }
  const value = params.toString();
  return value ? `?${value}` : "";
}

function asBodyBuffer(body: MobileBody): string | Buffer {
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (typeof body === "string") return body;
  return JSON.stringify(body ?? {});
}

function quoteMultipart(value: string): string {
  return value.replace(/["\r\n]/g, "_");
}

/** Encode the multipart/form-data body used by ServerProtoBufV33 uploads. */
export function encodeMultipart(parts: readonly MobileMultipartPart[]): {
  body: Buffer;
  contentType: string;
} {
  const boundary = `----APKPureSDK${randomUUID().replace(/-/g, "")}`;
  const chunks: Buffer[] = [];
  for (const part of parts) {
    const disposition = `Content-Disposition: form-data; name="${quoteMultipart(part.name)}"` +
      (part.filename === undefined ? "" : `; filename="${quoteMultipart(part.filename)}"`);
    chunks.push(Buffer.from(`--${boundary}\r\n${disposition}\r\n`, "utf8"));
    if (part.contentType) chunks.push(Buffer.from(`Content-Type: ${part.contentType}\r\n`, "utf8"));
    chunks.push(Buffer.from("\r\n", "utf8"));
    chunks.push(typeof part.data === "string" ? Buffer.from(part.data, "utf8") : Buffer.from(part.data));
    chunks.push(Buffer.from("\r\n", "utf8"));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`, "utf8"));
  return {
    body: Buffer.concat(chunks),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

function trimJson(text: string): string {
  return text.replace(/^\uFEFF/, "").trim();
}

function inferProtocol(options: MobileRequestOptions): MobileProtocol {
  if (options.protocol) return options.protocol;
  const base = (options.baseUrl ?? MOBILE_CONFIG.apiBase).replace(/\/$/, "");
  return base === MOBILE_ACCOUNT_BASE ? "server-protobuf" : "client-channel";
}

function routeMethod(
  command: string,
  protocol: MobileProtocol,
  body: MobileBody,
  hasMultipart = false,
): "GET" | "POST" {
  const path = command.replace(/^\/+/, "");
  if (protocol === "server-protobuf") {
    return MOBILE_LEGACY_ROUTES.find((route) => route.path === path)?.method
      ?? (body === undefined && !hasMultipart ? "GET" : "POST");
  }
  if (protocol === "plain") return body === undefined && !hasMultipart ? "GET" : "POST";
  return MOBILE_ANDROID_ROUTES.find((route) => route.command === path)?.method ?? "POST";
}

function stringHeaders(
  headers: Record<string, string | string[]>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.join(", ") : value,
    ]),
  );
}

/**
 * Android-facing API client.  `call()` is intentionally public so callers can
 * reach newly added APKPure commands without waiting for a wrapper release;
 * the named methods below document every route used by the current APK.
 */
export class MobileClient {
  private headers: Record<string, string>;
  private timeout: number;
  private proxy: string;
  private locale: string;
  /** Status/headers of the most recent transport response, for contract probes. */
  lastResponseStatus?: number;
  lastResponseHeaders?: Record<string, string>;

  constructor(config?: Partial<SdkConfig>) {
    this.headers = makeMobileHeaders();
    this.timeout = config?.timeout ?? DEFAULT_CONFIG.timeout;
    this.proxy = config?.proxy ?? DEFAULT_CONFIG.proxy;
    this.locale = config?.locale ?? DEFAULT_CONFIG.locale;
  }

  private buildUrl(command: string, options: MobileRequestOptions): string {
    const base = (options.baseUrl ?? MOBILE_CONFIG.apiBase).replace(/\/$/, "");
    const path = command.replace(/^\//, "");
    return `${base}/${path}${queryString(options.query)}`;
  }

  private async resolveFor(url: string): Promise<string[]> {
    const configured = (process.env.APKPURE_MOBILE_RESOLVE ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    const host = new URL(url).hostname;
    const ips = configured.length ? configured : await resolveViaDoh(host);
    if (!ips.length) return [];
    const entries = resolveEntries(host, ips);

    // Rotate the pinned IP per request across the Cloudflare A records. Some
    // edge nodes intermittently fail the TLS handshake (`curl: (35)`);
    // spreading requests over the pool makes a retry land somewhere else
    // instead of re-hitting the same bad node.
    const offset = pinnedIpCursor++ % ips.length;
    const rotated = [...entries.slice(offset), ...entries.slice(0, offset)];
    return rotated;
  }

  private async requestRawWithUrl(
    url: string,
    options: MobileRequestOptions = {},
  ): Promise<Buffer> {
    const protocol = inferProtocol(options);
    const method = (options.method ?? routeMethod("", protocol, options.body, Boolean(options.multipart))).toUpperCase();
    const hasBody = method !== "GET";
    if (options.multipart && !hasBody) {
      throw new Error("Multipart requests must use an HTTP method with a request body");
    }
    const multipart = options.multipart ? encodeMultipart(options.multipart) : undefined;
    const body = hasBody
      ? multipart?.body ?? asBodyBuffer(options.body)
      : undefined;
    const baseHeaders = protocol === "server-protobuf"
      ? makeLegacyMobileHeaders(new URL(url).pathname)
      : protocol === "client-channel"
        ? { ...this.headers }
        : {};
    const mergedHeaders = { ...baseHeaders, ...(options.headers ?? {}) };
    let signed: Record<string, string | string[]>;
    if (protocol === "client-channel") {
      signed = signBody(
        stringHeaders(mergedHeaders),
        body,
        method,
        options.contentType ?? multipart?.contentType,
      );
    } else {
      signed = {
        ...mergedHeaders,
        ...(method === "GET"
          ? {}
          : {
            "Content-Type": options.contentType ?? multipart?.contentType ??
              (Buffer.isBuffer(body) ? "application/octet-stream" : "application/json; charset=utf-8"),
          }),
      };
    }
    if (method === "GET") delete signed["Content-Type"];
    const resolve = await this.resolveFor(url);
    const response = await mobileRequest(url, {
      method,
      body,
      headers: {
        ...signed,
        Accept: options.responseType === "buffer"
          ? "application/octet-stream, application/json"
          : "application/json, application/octet-stream",
      },
      timeout: this.timeout,
      proxy: this.proxy,
      resolve,
    });
    this.lastResponseStatus = response.status;
    this.lastResponseHeaders = response.headers;
    if (response.status < 200 || response.status >= 300) {
      const detail = response.body.toString("utf8").slice(0, 500);
      throw new Error(`Mobile API returned HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
    }
    return response.body;
  }

  /** Make a raw Android API request. */
  async requestRaw(command: string, options: MobileRequestOptions = {}): Promise<Buffer> {
    const protocol = inferProtocol(options);
    const method = options.method ?? routeMethod(command, protocol, options.body, Boolean(options.multipart));
    const requestOptions = { ...options, protocol, method };
    return this.requestRawWithUrl(this.buildUrl(command, requestOptions), requestOptions);
  }

  /** Make a request against an arbitrary Android auxiliary endpoint. */
  async requestUrlRaw(url: string, options: MobileRequestOptions = {}): Promise<Buffer> {
    const protocol = options.protocol ?? "plain";
    const method = options.method ?? routeMethod("", protocol, options.body, Boolean(options.multipart));
    return this.requestRawWithUrl(url, { ...options, protocol, method });
  }

  /** Make an arbitrary auxiliary request and decode its JSON response. */
  async requestUrl<T = unknown>(url: string, options: MobileRequestOptions = {}): Promise<T> {
    const body = await this.requestUrlRaw(url, options);
    if (options.responseType === "buffer") return body as T;
    const text = trimJson(body.toString("utf8"));
    if (!text) return {} as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(`Mobile API returned a non-JSON response for ${url}`);
    }
  }

  /** Raw arbitrary-url entry point for dynamic upload/download endpoints. */
  async legacyRawUrl(url: string, options: MobileRequestOptions = {}): Promise<Buffer> {
    return this.requestUrlRaw(url, {
      ...options,
      protocol: options.protocol ?? "server-protobuf",
      responseType: "buffer",
    });
  }

  /** Make a named Android API request and decode its JSON response. */
  async call<T = unknown>(command: string, options: MobileRequestOptions = {}): Promise<T> {
    const body = await this.requestRaw(command, options);
    if (options.responseType === "buffer") return body as T;
    const text = trimJson(body.toString("utf8"));
    if (!text) return {} as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(`Mobile API returned a non-JSON response for ${command}`);
    }
  }

  /** Make a request against api.pureapk.com/m/v3 (protobuf or JSON routes). */
  async apiCall<T = unknown>(command: string, options: MobileRequestOptions = {}): Promise<T> {
    return this.legacyCall<T>(command, options);
  }

  /** Make a decoded request against the APK's older /m/v3 protocol. */
  async legacyCall<T = unknown>(
    path: string,
    options: MobileRequestOptions = {},
  ): Promise<T> {
    const query = { hl: this.locale, ...(options.query ?? {}) };
    const method = options.method ?? routeMethod(path, "server-protobuf", options.body);
    return this.call<T>(path, {
      ...options,
      baseUrl: MOBILE_ACCOUNT_BASE,
      protocol: "server-protobuf",
      method,
      query,
    });
  }

  /** Make a raw request against the APK's older /m/v3 protocol. */
  async legacyRaw(path: string, options: MobileRequestOptions = {}): Promise<Buffer> {
    const query = { hl: this.locale, ...(options.query ?? {}) };
    const method = options.method ?? routeMethod(path, "server-protobuf", options.body);
    return this.requestRaw(path, {
      ...options,
      baseUrl: MOBILE_ACCOUNT_BASE,
      protocol: "server-protobuf",
      method,
      query,
      responseType: "buffer",
    });
  }

  /** Make a multipart POST using the APK's ServerProtoBufV33 envelope. */
  async legacyMultipart(
    path: string,
    parts: readonly MobileMultipartPart[],
    options: MobileRequestOptions = {},
  ): Promise<Buffer> {
    const query = { hl: this.locale, ...(options.query ?? {}) };
    return this.requestRaw(path, {
      ...options,
      baseUrl: MOBILE_ACCOUNT_BASE,
      protocol: "server-protobuf",
      method: "POST",
      query,
      multipart: [...parts],
      responseType: "buffer",
    });
  }

  /** Decode a multipart response when it is JSON; keep Buffer available via legacyMultipart. */
  async legacyMultipartCall<T = unknown>(
    path: string,
    parts: readonly MobileMultipartPart[],
    options: MobileRequestOptions = {},
  ): Promise<T> {
    const body = await this.legacyMultipart(path, parts, options);
    const text = trimJson(body.toString("utf8"));
    if (!text) return {} as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      return body as T;
    }
  }

  /** Old AegonUpdate endpoint: GET ?project=<name>[\u005f_beta]&isBeta=<bool>. */
  async autoUpdateConfig(options: MobileAutoUpdateOptions = {}): Promise<unknown> {
    const url = new URL(MOBILE_UPDATE_CONFIG_URL);
    const project = options.project ?? "aegon";
    url.searchParams.set("project", options.beta ? `${project}_beta` : project);
    url.searchParams.set("isBeta", String(Boolean(options.beta)));
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
    return this.requestUrl(url.toString(), {
      method: "GET",
      protocol: "plain",
      responseType: options.responseType,
      headers: {
        "User-Agent": this.headers["User-Agent"],
        "Accept-Language": this.locale,
        ...(options.headers ?? {}),
      },
    });
  }

  /** Report a download/recommendation event through TrackingReportApi2. */
  async reportDownloadEvent(
    event: string,
    params: MobileTrackingParams = {},
    endpoint = MOBILE_TRACKING_URL,
  ): Promise<unknown> {
    const url = new URL(endpoint);
    const set = (key: string, value: unknown): void => {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    };
    const flag = (value: unknown): string | undefined => {
      if (value === undefined || value === null || value === "") return undefined;
      if (typeof value === "boolean") return value ? "1" : "0";
      if (typeof value === "number") return value === 0 ? "0" : "1";
      return String(value);
    };

    set("event_code", event);
    set("gaid", params.gaid);
    set("download_id", params.apk_download_id);
    set("oaid", params.oaid);
    set("pkgname", params.package_name);
    set("android_id", params.android_id);
    set("is_install_vending", flag(params.is_install_vending));
    set("is_install_gms", flag(params.is_install_gms));
    set("is_install_gsf", flag(params.is_install_gsf));
    set("version_code", params.version_code ?? MOBILE_VERSION_CODE);
    set("is_update_task", flag(params.is_update_task));
    set("recommend_id", params.recommend_id);
    set("use_vpn", flag(params.use_vpn));

    const extInfo: Record<string, unknown> = {};
    for (const key of [
      "model_type", "position", "small_position", "scene", "module_name",
      "version_code", "version_name", "installer", "install_time", "is_android_data_exists",
    ]) {
      if (params[key] !== undefined) extInfo[key] = params[key];
    }
    if (Object.keys(extInfo).length) set("ext_info", JSON.stringify(extInfo));

    return this.requestUrl(url.toString(), {
      method: "GET",
      protocol: "plain",
      headers: {
        "Accept-Language": `${this.locale};q=0.9`,
        "User-Agent": this.headers["User-Agent"],
      },
    });
  }

  private get<T = unknown>(command: string, query: MobileQuery = {}): Promise<T> {
    return this.call<T>(command, { method: "GET", query });
  }

  private post<T = unknown>(command: string, body: MobileBody = {}): Promise<T> {
    return this.call<T>(command, { method: "POST", body });
  }

  private legacyGet<T = unknown>(path: string, query: MobileQuery = {}): Promise<T> {
    return this.legacyCall<T>(path, { method: "GET", query });
  }

  private legacyPost<T = unknown>(path: string, body: MobileBody = {}): Promise<T> {
    return this.legacyCall<T>(path, { method: "POST", body });
  }

  async search(query: string, page = 1): Promise<MobileSearchResponse> {
    return this.get<MobileSearchResponse>("search_query_new", {
      hl: this.locale,
      key: query,
      searchInputKey: query,
      sug_pkgnames_str: "",
      searchType: "active_search",
      page,
    });
  }

  async searchQueryNew(query: string, page = 1): Promise<MobileSearchResponse> {
    return this.search(query, page);
  }

  /**
   * Fetch app detail.
   *
   * The live `hyapi.pureapk.com` front answers a binary Nano/Proto POST body
   * with HTTP 555, while the same route accepts a JSON body (query string and
   * `package_name` in the body) and replies with a full `app_detail` object.
   * So the JSON call is the primary path; the binary Nano request is retained
   * as an opt-in fallback for any deployment that still speaks it.
   */
  async getDetail(
    packageName: string,
    options: { binary?: boolean } = {},
  ): Promise<MobileDetailResponse> {
    if (!options.binary) {
      return this.get<MobileDetailResponse>("get_app_detail", {
        package_name: packageName,
        hl: this.locale,
      });
    }
    return this.getDetailBinary(packageName);
  }

  /** Send the Nano/Proto GetAppDetail request and decode the binary reply. */
  async getDetailBinary(packageName: string): Promise<MobileDetailResponse> {
    const payload = encodeGetAppDetailRequest({ packageName });
    const raw = await this.requestRaw("get_app_detail", {
      method: "POST",
      body: payload,
      responseType: "buffer",
      contentType: "application/octet-stream",
    });
    const text = trimJson(raw.toString("utf8"));
    if (text.startsWith("{") || text.startsWith("[")) {
      try {
        return JSON.parse(text) as MobileDetailResponse;
      } catch {
        // Fall through to protobuf parsing for a binary payload beginning with
        // an ASCII-looking byte sequence.
      }
    }
    return decodeGetAppDetailResponse(raw) as MobileDetailResponse;
  }

  async getAppDetail(packageName: string): Promise<MobileDetailResponse> {
    return this.getDetail(packageName);
  }

  async getAppDetailRaw(packageName: string): Promise<Buffer> {
    return this.requestRaw("get_app_detail", {
      method: "POST",
      body: encodeGetAppDetailRequest({ packageName }),
      responseType: "buffer",
      contentType: "application/octet-stream",
    });
  }

  async batchGetAppDetailRaw(packageNames: string[]): Promise<Buffer> {
    return this.batchGetAppDetail(packageNames);
  }

  async batchGetAppDetail(packageNamesOrPayload: string[] | Uint8Array | Buffer): Promise<Buffer> {
    const body = Array.isArray(packageNamesOrPayload)
      ? encodeBatchGetAppDetailRequest(packageNamesOrPayload)
      : packageNamesOrPayload;
    return this.requestRaw("batch_get_app_detail", {
      method: "POST",
      body,
      responseType: "buffer",
      contentType: "application/octet-stream",
    });
  }

  async getVersionHistory(packageName: string): Promise<MobileVersionHistoryResponse> {
    return this.get<MobileVersionHistoryResponse>("get_app_his_version", {
      package_name: packageName,
      hl: this.locale,
    });
  }

  async getAppHisVersion(packageName: string): Promise<MobileVersionHistoryResponse> {
    return this.getVersionHistory(packageName);
  }

  // CMS routes selected by RequestConfigUrlType/CmsApiRequestUtils2.
  async getMarketRank(page = 1, country?: string, categoryId?: string): Promise<unknown> {
    return this.get("get_market_rank", { page_no: page, page_size: 5, country, category_id: categoryId });
  }

  async getTopics(topicId = "", page = 1, defaultOrder?: string, order?: string): Promise<unknown> {
    return this.get("get_topics", { page_no: page, page_size: 10, topic_id: topicId, default_order: defaultOrder, order });
  }

  async getTopDeveloperList(page = 1): Promise<unknown> {
    return this.get("get_top_developer_list", { page_no: page, page_size: 10 });
  }

  async getAppDeveloper(developerId: string, page = 1): Promise<unknown> {
    return this.get("get_app_developer", { page_no: page, page_size: 10, developer_id: developerId });
  }

  async getTopicList(page = 1): Promise<unknown> {
    return this.get("get_topic_list", { page_no: page, page_size: 10 });
  }

  async getTop(page = 1): Promise<unknown> {
    return this.get("get_top", { page_no: page, page_size: 10 });
  }

  /**
   * Trending apps via the ClientChannel `get_top` home-rank feed.
   *
   * The website's `/game-24h` page (used by `trending` in web mode) is behind
   * a Cloudflare challenge that even browser-TLS impersonation cannot pass, so
   * the mobile feed is the only working "hot" source. Its cards are the same
   * `{ title, app_info, open_config }` envelope that `collectTrendingApps`
   * already walks.
   */
  async getTrending(page = 1, pageSize = 10): Promise<unknown> {
    return this.get("get_top", { page_no: page, page_size: pageSize });
  }

  async getMarketCategory(): Promise<unknown> {
    return this.get("get_market_category", { blank: 1, hl: this.locale });
  }

  async getAppCategory(categoryId: string, page = 1): Promise<unknown> {
    return this.get("get_app_category", { category_id: categoryId, page_no: page, page_size: 10 });
  }

  async getAppSimilar(packageName: string, page = 1): Promise<unknown> {
    return this.get("get_app_similar", { package_name: packageName, page_no: page, page_size: 10 });
  }

  async getAppListAboutTag(tagName: string, page = 1): Promise<unknown> {
    return this.get("get_app_list_about_tag", { tagName, page_no: page, page_size: 10 });
  }

  async searchUser(query: string, page = 1): Promise<unknown> {
    return this.get("search_user", { key: query, column: "user", page });
  }

  async getTopicAppBannerList(topicId: string, page = 1): Promise<unknown> {
    return this.get("get_topic_app_banner_list", { topic_id: topicId, page_no: page, page_size: 10 });
  }

  async topicVideo(topicId: string, page = 1): Promise<unknown> {
    return this.get("topic_video", { topic_id: topicId, page_no: page, page_size: 10 });
  }

  async gameVideo(packageName: string, page = 1): Promise<unknown> {
    return this.get("game_video", { packageName, page_no: page, page_size: 10 });
  }

  async otherAlsoSearch(packageName: string): Promise<unknown> {
    return this.get("other_also_search", { source: "more", package_name: packageName });
  }

  async getAppRecommend(packageName: string, page = 1, method: "GET" | "POST" = "GET"): Promise<unknown> {
    if (method === "GET") {
      return this.get("get_app_recommend", {
        query_source: "detail",
        package_name: packageName,
        page_no: page,
        page_size: 10,
      });
    }
    return this.post("get_app_recommend", {
      query_source: "detail",
      package_name: packageName,
      page_no: page,
      page_size: 10,
    });
  }

  async getSmartCard(packageName: string): Promise<unknown> {
    return this.get("get_smart_card", { source: "smart_card", package_name: packageName });
  }

  async getThirdTab(page = 1, hasLoadingCount = 0): Promise<unknown> {
    return this.post("get_third_tab", { page_no: page, page_size: 10, has_loading_count: hasLoadingCount });
  }

  async getModCard(page = 1, pageSize = 10): Promise<unknown> {
    return this.get("get_mod_card", { page_no: page, page_size: pageSize });
  }

  async getHomepageCustomNew(page = 1, hasLoadingCount = 0, sdkAdsStr?: string): Promise<unknown> {
    return this.get("get_homepage_custom_new", {
      page_no: page,
      page_size: 10,
      has_loading_count: hasLoadingCount,
      sdk_ads_str: sdkAdsStr,
    });
  }

  async getMarketCustomNew(body: MobileBody = {}, method: "GET" | "POST" = "POST"): Promise<unknown> {
    if (method === "GET") return this.get("get_market_custom_new");
    return this.post("get_market_custom_new", body);
  }

  // Additional CMS/feature commands exposed by ClientChannel4.  These
  // wrappers deliberately accept the native request object or bytes so the
  // caller can supply the APK's protobuf/Nano payload where one is required.
  async batchGetGameInfo(query: MobileQuery = {}): Promise<unknown> {
    return this.get("batch_get_game_info", query);
  }

  async getAppEvents(body: MobileBody = {}): Promise<unknown> { return this.post("get_app_events", body); }
  async getAppRelate(body: MobileBody = {}): Promise<unknown> { return this.post("get_app_relate", body); }
  async getBanner(body: MobileBody = {}): Promise<unknown> { return this.post("get_banner", body); }
  async getAllModuleData(body: MobileBody = {}): Promise<unknown> { return this.post("get_all_module_data", body); }
  async getCfg(body: MobileBody = {}): Promise<unknown> { return this.post("get_cfg", body); }
  async getCleanAd(body: MobileBody = {}): Promise<unknown> { return this.post("get_clean_ad", body); }
  async getMeRcm(body: MobileBody = {}): Promise<unknown> { return this.post("get_me_rcm", body); }
  async getOpenWindow(body: MobileBody = {}): Promise<unknown> { return this.post("get_open_window", body); }
  async getPageAdPopup(body: MobileBody = {}): Promise<unknown> { return this.post("get_page_ad_popup", body); }
  async getRecommendInstallApps(body: MobileBody = {}): Promise<unknown> {
    return this.post("get_recommend_install_apps", body);
  }
  async getSearchNoresultRecommendApp(body: MobileBody = {}): Promise<unknown> {
    return this.post("get_search_noresult_recommend_app", body);
  }
  async getTaskList(body: MobileBody = {}): Promise<unknown> { return this.post("get_task_list", body); }
  async getToolDisplayConfig(body: MobileBody = {}): Promise<unknown> {
    return this.post("get_tool_display_config", body);
  }
  async getUpcomingCard(body: MobileBody = {}): Promise<unknown> { return this.post("get_upcoming_card", body); }
  async getUpdatePageAd(body: MobileBody = {}): Promise<unknown> { return this.post("get_update_page_ad", body); }

  // Direct /v3 commands observed in the Android startup, search and booster flows.
  async acommunityBoost(body: MobileBody = {}): Promise<unknown> { return this.post("acommunity_boost", body); }
  async acommunityGameBoostHeartBeat(body: MobileBody = {}): Promise<unknown> {
    return this.post("acommunity_game_boost_heart_beat", body);
  }
  async addInstalledApk(body: MobileBody = {}): Promise<unknown> { return this.post("add_installed_apk", body); }
  async aigcCreateTask(body: MobileBody = {}): Promise<unknown> { return this.post("aigc_create_task", body); }
  async aigcDelMyWork(body: MobileBody = {}): Promise<unknown> { return this.post("aigc_del_my_work", body); }
  async aigcDelRole(body: MobileBody = {}): Promise<unknown> { return this.post("aigc_del_role", body); }
  async aigcReportPopup(body: MobileBody = {}): Promise<unknown> { return this.post("aigc_report_popup", body); }
  async aigcTemplateList(body: MobileBody = {}): Promise<unknown> { return this.post("aigc_template_list", body); }
  async aigcUpdateRole(body: MobileBody = {}): Promise<unknown> { return this.post("aigc_update_role", body); }
  async appManageRecommend(body: MobileBody = {}): Promise<unknown> {
    return this.post("app_manage_recommend", body);
  }
  async bindGameAccount(body: MobileBody = {}): Promise<unknown> { return this.post("bind_game_account", body); }
  async cancelReceiveKol(body: MobileBody = {}): Promise<unknown> {
    return this.post("cancel_receive_kol", body);
  }
  async chatRobotChat(body: MobileBody = {}): Promise<unknown> { return this.post("chat_robot_chat", body); }
  async delInstalledApk(body: MobileBody = {}): Promise<unknown> { return this.post("del_installed_apk", body); }
  async dislikeQueueGame(query: MobileQuery = {}): Promise<unknown> {
    return this.get("dislike_queue_game", query);
  }
  async eventUpload(body: MobileBody = {}): Promise<unknown> { return this.post("event_upload", body); }
  async eventUploadV2(body: MobileBody = {}): Promise<unknown> { return this.post("event_upload_v2", body); }
  async exitPopupRecommend(body: MobileBody = {}): Promise<unknown> {
    return this.post("exit_popup_recommend", body);
  }
  async openScreen(body: MobileBody = {}): Promise<unknown> { return this.post("open_screen", body); }
  async getUserExpInfo(body: MobileBody = {}): Promise<unknown> { return this.post("get_user_exp_info", body); }
  async getRainbowConfig(body: MobileBody = {}): Promise<unknown> { return this.post("get_rainbow_config", body); }
  async getThirdActiveTab(body: MobileBody = {}): Promise<unknown> { return this.post("get_third_active_tab", body); }
  async getAppUpdate(body: MobileBody = {}): Promise<unknown> { return this.post("get_app_update", body); }
  async projectaPendant(body: MobileBody = {}): Promise<unknown> { return this.post("projecta_pendant", body); }
  async getCountryInfo(body: MobileBody = {}): Promise<unknown> { return this.post("get_country_info", body); }
  async pullUpgradeConfigV2(body: MobileBody = {}): Promise<unknown> { return this.post("pull_upgrade_config_v2", body); }
  async getTelegramEnterCard(body: MobileBody = {}): Promise<unknown> { return this.post("get_telegram_enter_card", body); }
  async getGamePopup(body: MobileBody = {}): Promise<unknown> { return this.post("get_game_popup", body); }
  async getAllTabs(body: MobileBody = {}): Promise<unknown> { return this.post("get_all_tabs", body); }
  async getBannerSlotCountry(query: MobileQuery = {}): Promise<unknown> { return this.get("get_banner_slot_country", query); }
  async getExpInfo(body: MobileBody = {}): Promise<unknown> { return this.post("get_exp_info", body); }
  async getVlPage(body: MobileBody = {}): Promise<unknown> { return this.post("get_vl_page", body); }
  async acommunityGetBoostGameList(body: MobileBody = {}): Promise<unknown> { return this.post("acommunity_get_boost_game_list", body); }
  async getBoostGameList(body: MobileBody = {}): Promise<unknown> { return this.post("get_boost_game_list", body); }
  async getMarketAdIcon(body: MobileBody = {}): Promise<unknown> { return this.post("get_market_ad_icon", body); }
  async searchHint(body: MobileBody = {}): Promise<unknown> { return this.post("search_hint", body); }
  async userGuidance(body: MobileBody = {}): Promise<unknown> { return this.post("user_guidance", body); }
  async getReddotConfig(body: MobileBody = {}): Promise<unknown> { return this.post("get_reddot_config", body); }
  async chatRobotPendant(body: MobileBody = {}): Promise<unknown> { return this.post("chat_robot_pendant", body); }
  async getCleanLimit(body: MobileBody = {}): Promise<unknown> { return this.post("get_clean_limit", body); }
  async getWelfareEnterInfo(body: MobileBody = {}): Promise<unknown> { return this.post("get_welfare_enter_info", body); }
  async pushSvrTokenQimeiSub(body: MobileBody = {}): Promise<unknown> { return this.post("push_svr_token_qimei_sub", body); }
  async pullUpgradeStyle(body: MobileBody = {}): Promise<unknown> { return this.post("pull_upgrade_style", body); }
  async pullUpgradeConfig(body: MobileBody | number = {}, md5?: string): Promise<unknown> {
    const payload = typeof body === "number"
      ? encodePullUpgradeConfigRequest({ data: body, md5 })
      : body;
    return this.post("pull_upgrade_config", payload);
  }

  async pullUpgradeConfigRaw(data = 2, md5?: string): Promise<Buffer> {
    return this.requestRaw("pull_upgrade_config", {
      method: "POST",
      body: encodePullUpgradeConfigRequest({ data, md5 }),
      responseType: "buffer",
      contentType: "application/octet-stream",
    });
  }
  async pullQueueAllLabels(body: MobileBody = {}): Promise<unknown> {
    return this.post("pull_queue_all_labels", body);
  }
  async pullQueueEntrance(body: MobileBody = {}): Promise<unknown> {
    return this.post("pull_queue_entrance", body);
  }
  async pullQueueGames(query: MobileQuery = {}): Promise<unknown> {
    return this.get("pull_queue_games", query);
  }
  async pushSvrPullInfo(body: MobileBody = {}): Promise<unknown> {
    return this.post("push_svr_pull_info", body);
  }
  async receiveKol(body: MobileBody = {}): Promise<unknown> { return this.post("receive_kol", body); }
  async report(body: MobileBody = {}): Promise<unknown> { return this.post("report", body); }
  async reportClean(body: MobileBody = {}): Promise<unknown> { return this.post("report_clean", body); }
  async selectQueueLabels(body: MobileBody = {}): Promise<unknown> {
    return this.post("select_queue_labels", body);
  }
  async sendEmail2Developer(body: MobileBody = {}): Promise<unknown> {
    return this.post("send_email_2_developer", body);
  }
  async syncDownloadHistory(body: MobileBody = {}): Promise<unknown> {
    return this.post("sync_download_history", body);
  }
  async trigger(body: MobileBody = {}): Promise<unknown> { return this.post("trigger", body); }
  async triggerCrawlerTask(body: MobileBody = {}): Promise<unknown> {
    return this.post("trigger_crawler_task", body);
  }
  async youMayAlsoLike(body: MobileBody = {}): Promise<unknown> {
    return this.post("you_may_also_like", body);
  }
  async iusGetUpdate(body: MobileBody = {}): Promise<unknown> { return this.post("ius_get_update", body); }
  async iusReportUpdate(body: MobileBody = {}): Promise<unknown> {
    return this.post("ius_report_update", body);
  }
  async multiAddInstalledApk(body: MobileBody = {}): Promise<unknown> { return this.post("multi_add_installed_apk", body); }
  async onlineInstalledPage(body: MobileBody = {}): Promise<unknown> {
    return this.post("online_installed_page", body);
  }
  async getApkAutoOpenCfg(query: MobileQuery = {}): Promise<unknown> { return this.get("get_apk_auto_open_cfg", query); }
  async getGameBoosterTip(body: MobileBody = {}): Promise<unknown> { return this.post("get_game_booster_tip", body); }
  async checkNeedReport(body: MobileBody = {}): Promise<unknown> { return this.post("check_need_report", body); }
  async getSearchHotWords(body: MobileBody = {}): Promise<unknown> { return this.post("get_search_hot_words", body); }
  async hotSearch24HourNew(body: MobileBody = {}): Promise<unknown> { return this.post("hot_search_24_hour_new", body); }
  async suggestion(body: MobileBody = {}): Promise<unknown> { return this.post("suggestion", body); }

  // api.pureapk.com/m/v3 routes used by the account/config side of the APK.
  // The short names below are kept for compatibility with the first mobile
  // client release; the `legacy*` methods expose the complete APK route set.
  async baseAsync(body: string | Buffer = Buffer.alloc(0)): Promise<Buffer> {
    return this.legacyRaw("config/base_async", {
      method: "POST",
      body,
      contentType: "application/octet-stream",
    });
  }

  async userInfo(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyUserInfo(query);
  }

  async releaseAppDialog(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyAppReleaseAppDialog(query);
  }

  async appManagerSourceConfig(body: MobileBody = {}): Promise<unknown> {
    return this.legacyAppManagerSourceConfig(body);
  }

  async notifyToken(body: string | Buffer = Buffer.alloc(0)): Promise<Buffer> {
    return this.legacyRaw("user/notify_token", {
      method: "POST",
      body,
      contentType: "application/octet-stream",
    });
  }

  async hotHashtags(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyCmsHotHashtags(query);
  }

  async legacyAppManagerSourceConfig(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("app/app_manager_source_config", body);
  }

  async legacyAppDetail(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("app/detail", query);
  }

  async legacyAppEditTag(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("app/edit_app_tag", body);
  }

  async legacyAppGetFollowed(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("app/get_followed", query);
  }

  async legacyAppGetMyTag(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("app/get_my_tag", query);
  }

  async legacyAppMultiplePreRegister(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("app/multiple_pre_register", body);
  }

  async legacyAppPreRegister(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("app/pre_register", body);
  }

  async legacyAppPreRegisterHistory(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("app/pre_register_history", query);
  }

  async legacyAppReleaseAppDialog(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("app/release_app_dialog", { dialog_v: "v2", ...query });
  }

  async legacyAppRequestUpdate(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("app/request_update", body);
  }

  async legacyAppTagAutoComplete(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("app/tag_auto_complete", query);
  }

  async legacyAppUpdate(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("app/update", body);
  }

  async legacyCaptcha(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("captcha", query);
  }

  async legacyCheckUpdate(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("check_update", query);
  }

  async legacyCmsAiHeadline(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/ai_headline", query);
  }

  async legacyCmsHotHashtags(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/hot_hashtags", { type: "search_hot_hashtag_box", ...query });
  }

  async legacyCmsInit(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/init", query);
  }

  async legacyCmsNotify(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/notify", query);
  }

  async legacyCmsOpenConfig(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/open_config", query);
  }

  async legacyCmsSearchHashtag(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/search_hashtag", query);
  }

  async legacyCmsSearchUser(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/search_user", query);
  }

  async legacyCmsGetThirdTab(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/get_third_tab", query);
  }

  async legacyCmsTopic(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/topic", query);
  }

  async legacyCommentCancelCollectApp(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/cancel_collect_app", body);
  }

  async legacyCommentCancelCollectComment(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/cancel_collect_comment", body);
  }

  async legacyCommentCancelFollowApp(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/cancel_follow_app", body);
  }

  async legacyCommentChildren(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/children", query);
  }

  async legacyCommentCollectApp(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/collect_app", body);
  }

  async legacyCommentCollectComment(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/collect_comment", body);
  }

  async legacyCommentCollectedApp(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/collected_app", query);
  }

  async legacyCommentCollectedComment(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/collected_comment", query);
  }

  async legacyCommentCollectedHashtag(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/collected_hashtag", query);
  }

  async legacyCommentCancel(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/comment_cancel", body);
  }

  async legacyCommentList(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/comment_list", query);
  }

  async legacyCommentSup(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/comment_sup", body);
  }

  async legacyCommentDetail(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/detail", query);
  }

  async legacyCommentFollowApp(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/follow_app", body);
  }

  async legacyCommentFollowHashtag(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/follow_hashtag", body);
  }

  async legacyCommentGetS3Config(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/get_s3_config", query);
  }

  async legacyCommentHashtagDetail(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/hashtag_detail", query);
  }

  async legacyCommentNotifyComment(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/notify_comment", query);
  }

  async legacyCommentRefered(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/refered", query);
  }

  async legacyCommentSubmit(
    parts: readonly MobileMultipartPart[],
    options: MobileRequestOptions = {},
  ): Promise<unknown> {
    return this.legacyMultipartCall("comment/submit", parts, options);
  }

  async legacyCommentEditComment(
    parts: readonly MobileMultipartPart[],
    options: MobileRequestOptions = {},
  ): Promise<unknown> {
    return this.legacyMultipartCall("comment/edit_comment", parts, options);
  }

  async legacyCommentUpdateHeadlineComment(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/update_headline_comment", body);
  }

  async legacyCommentUploadTube(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/upload_tube", body);
  }

  async legacyCommentUserComment(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/user_comment", query);
  }

  async legacyCommentUserReply(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("comment/user_reply", query);
  }

  async legacyCommentVote(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/vote", body);
  }

  async legacyCommentVoteCancel(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("comment/vote_cancel", body);
  }

  async legacyConfigBaseAsync(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("config/base_async", body);
  }

  async legacyDeveloperBadge(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("page/developer-badge.html", query);
  }

  async legacySaveDevice(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("save_device", query);
  }

  async legacyUserBindSocial(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/bind_social", body);
  }

  async legacyUserCancelFollow(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/cancel_follow", body);
  }

  async legacyUserCancellationAccount(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/cancellation_account", body);
  }

  async legacyUserClearHistoryHashtag(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/clear_history_hashtag", body);
  }

  async legacyUserEditPassword(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/edit_password", body);
  }

  async legacyUserEditPasswordByEmail(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/edit_password_by_email", body);
  }

  async legacyUserEditUserInfo(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/edit_user_info", body);
  }

  async legacyUserFollow(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/follow", body);
  }

  async legacyUserGetFollowed(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("user/get_followed", query);
  }

  async legacyUserGetUserTag(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("user/get_user_tag", query);
  }

  async legacyUserInfo(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("user/info", query);
  }

  async legacyUserLogin(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/login", body);
  }

  async legacyUserLoginSocial(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/login_social", body);
  }

  async legacyUserLogout(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/logout", body);
  }

  async legacyUserNotifyList(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("user/notify_list", query);
  }

  async legacyUserNotifyModify(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/notify_modify", body);
  }

  async legacyUserNotifyToken(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/notify_token", body);
  }

  async legacyUserRegister(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/register", body);
  }

  async legacyUserSendVerifyEmail(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/send_verify_email", body);
  }

  async legacyUserUploadPersonalData(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/upload_personal_data", body);
  }

  async legacyUserVerifyEmail(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/verify_email", body);
  }

  async legacyUserVerifyEmailForPwd(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/verify_email_for_pwd", body);
  }

  async legacyCmsAppCategory(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/app_category", query);
  }

  async legacyCmsAppDeveloper(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/app_developer", query);
  }

  async legacyCmsAppRecommend(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/app_recommend", query);
  }

  async legacyCmsAppSimilar(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/app_similar", query);
  }

  async legacyCmsAppVersion(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/app_version", query);
  }

  async legacyCmsCategoryAll(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/category_all", query);
  }

  async legacyCmsCommentRefered(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/comment/refered", query);
  }

  async legacyCmsCommentNews(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/comment_news", query);
  }

  async legacyCmsCommentTube(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/comment_tube", query);
  }

  async legacyCmsCustomPage(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/custom_page", query);
  }

  async legacyCmsTop(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/top", query);
  }

  async legacyCmsTopDeveloperList(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/top_developer_list", query);
  }

  async legacyCmsTopicAppBannerList(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/topic_app_banner_list", query);
  }

  async legacyCmsTopicList(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/topic_list", query);
  }

  async legacyCmsTops(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/tops", query);
  }

  async legacyCmsSearchQuery(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("cms/search_query", query);
  }

  async legacyConfigApp(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("config/app/", query);
  }

  async legacyUserEditUserAvatar(body: MobileBody = {}): Promise<unknown> {
    return this.legacyPost("user/edit_user_avatar", body);
  }

  async legacyUserEditUserAvatarMultipart(
    parts: readonly MobileMultipartPart[],
    options: MobileRequestOptions = {},
  ): Promise<unknown> {
    return this.legacyMultipartCall("user/edit_user_avatar", parts, options);
  }

  async legacyUserGetFans(query: MobileQuery = {}): Promise<unknown> {
    return this.legacyGet("user/get_fans", query);
  }
}
