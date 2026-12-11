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
    /**
     * CPU ABIs this asset supports. For fileType "apk" this is usually a
     * universal build covering every listed ABI in one file. For "xapk"/"apks"
     * it's a split bundle whose zip contains the matching per-ABI native libs —
     * there's no separate per-architecture download to choose from via this API.
     */
    nativeCode?: string[];
    /** Expected byte size of the asset, from the API (used to detect truncation). */
    fileSize?: number;
    /** Expected SHA-256 of the asset, from the API (used to detect corruption). */
    sha256?: string;
}
interface AppVersionVariant {
    downloadUrl: string;
    fileSize?: string;
    type: "apk" | "xapk" | "apks";
    nativeCode?: string[];
    /** Expected SHA-256 from the API, when the response carries it. */
    sha256?: string;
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
    /** All ABI/package assets returned for this release, when there is more than one. */
    variants?: AppVersionVariant[];
    /** Expected SHA-256 of the primary asset, when the API carries it. */
    sha256?: string;
}
interface SearchResult {
    apps: AppInfo[];
    total?: number;
    page?: number;
}
interface DownloadOptions {
    outputDir: string;
    version?: string;
    fileName?: string;
    onProgress?: (downloaded: number, total: number) => void;
    /**
     * Expected size/SHA-256 from the API. When present, the downloader verifies
     * the file end to end and re-downloads a corrupt result, rather than trusting
     * a CDN that can serve a truncated body or an error page with a 200.
     */
    expectedSize?: number;
    expectedSha256?: string;
    /** Re-fetch the download URL between attempts (CDN URLs expire). */
    refreshUrl?: () => Promise<string | undefined>;
}
interface DownloadResult {
    filePath: string;
    packageName: string;
    version: string;
    fileType: string;
    fileSize: number;
    sha256: string;
}
interface TrendingApp {
    title: string;
    iconUrl: string;
    /** Canonical human-facing page, e.g. https://apkpure.com/<package>. */
    detailUrl: string;
    /** The Android package name — needed for info/download. */
    packageName?: string;
}
interface SdkConfig {
    mode: "android" | "web" | "auto" | "api" | "scraping";
    locale?: string;
    timeout?: number;
    proxy?: string;
}
interface WorkflowStep {
    action: string;
    input: Record<string, unknown>;
    outputKey?: string;
}
interface WorkflowDefinition {
    name: string;
    description: string;
    steps: WorkflowStep[];
}
interface WorkflowResult {
    workflow: string;
    success: boolean;
    steps: {
        action: string;
        success: boolean;
        data?: unknown;
        error?: string;
    }[];
    output?: unknown;
    error?: string;
}

interface ServerEvent {
    type: "connected" | "state:updated" | "download:progress" | "action:start" | "action:complete" | "action:error";
    payload?: unknown;
}
declare class ApkPureServer {
    private port;
    private sseClients;
    private state;
    constructor(port?: number);
    private broadcast;
    private patchState;
    private cors;
    private json;
    private readBody;
    private handleAction;
    private handleEvents;
    private serveGui;
    start(): Promise<void>;
}
declare function startServer(port?: number): Promise<void>;

declare class ApkPure {
    private config;
    private mobile;
    private scraper;
    private _initPromise;
    constructor(config?: Partial<SdkConfig>);
    private _init;
    private ensureReady;
    search(query: string, page?: number): Promise<SearchResult>;
    /**
     * Re-score the leading search results using the detail API's `is_official`
     * and `download_count`. An official app with millions of installs outranks a
     * same-named clone; a non-official app never outranks an official one. Detail
     * lookups are bounded and individually tolerated, so one failure just leaves
     * that candidate with its text score.
     */
    private promoteOfficial;
    getInfo(packageName: string): Promise<AppDetail | null>;
    getVersions(packageName: string): Promise<AppVersion[]>;
    download(packageName: string, options: DownloadOptions): Promise<DownloadResult>;
    trending(): Promise<TrendingApp[]>;
}

interface MobileSearchResponse {
    data: {
        data: Array<{
            data: Array<{
                app_info?: MobileAppInfo;
                /** Present on recommendation cards that omit `app_info`. */
                open_config?: {
                    url?: string;
                    type?: string;
                    [key: string]: unknown;
                };
            }>;
        }>;
    };
}
interface MobileIcon {
    thumbnail?: {
        url?: string;
        width?: string;
        height?: string;
    };
    original?: {
        url?: string;
        width?: string;
        height?: string;
    };
}
interface MobileAppInfo {
    package_name: string;
    title: string;
    icon_url?: string;
    /** Nested icon; the flat `icon_url` is often empty. */
    icon?: MobileIcon;
    version_name?: string;
    description_short?: string;
    category?: string;
    category_name?: string;
    developer?: string;
    rating?: string;
    review_stars?: number;
    comment_score_stars?: number;
}
/**
 * Shape of `app_detail` as returned by the live `get_app_detail` JSON
 * response. Numeric-looking fields (`version_code`, `size`, comment counts)
 * arrive as strings; `review_stars` is the float rating.
 */
interface MobileScreenshot {
    thumbnail?: {
        url?: string;
        width?: string;
        height?: string;
    };
    original?: {
        url?: string;
        width?: string;
        height?: string;
    };
}
interface MobileAppDetail {
    title: string;
    package_name: string;
    version_name: string;
    version_code?: string | number;
    description_short?: string;
    description?: string;
    icon_url?: string;
    category?: string;
    category_name?: string;
    developer?: string;
    review_stars?: number;
    rating?: string | number;
    comment_score_stars?: number;
    asset?: {
        url: string;
        urls?: string[];
        type: string;
        sha1?: string;
        file_sha256?: string;
        size?: string | number;
        thread_count?: string | number;
        url_seed?: string;
    };
    screenshots?: Array<string | MobileScreenshot>;
    update_date?: string;
    create_date?: string;
    requires_android?: string;
    native_code?: string[];
    is_a_p_ks?: boolean;
    whatsnew?: string;
    tagline?: string;
    [key: string]: unknown;
}
interface MobileDetailResponse {
    retcode?: number;
    errmsg?: string;
    app_detail?: MobileAppDetail;
}
interface MobileVersionHistoryResponse {
    version_list: MobileVersionEntry[];
}
interface MobileVersionEntry {
    package_name?: string;
    version_name?: string;
    version_code?: number | string;
    native_code?: string[];
    update_date?: string;
    whatsnew?: string;
    asset?: {
        url?: string;
        type?: string;
        size?: number | string;
        sha1?: string;
        file_sha256?: string;
    };
}

declare const MOBILE_ACCOUNT_BASE = "https://api.pureapk.com/m/v3";
declare const MOBILE_UPDATE_CONFIG_URL = "https://api.pureapk.com/pure-api/config/auto_update";
declare const MOBILE_TRACKING_URL = "https://t.apkpure.net/api/tracking?type=android";
type MobileQuery = Record<string, string | number | boolean | undefined | null>;
type MobileBody = unknown;
type MobileProtocol = "client-channel" | "server-protobuf" | "plain";
interface MobileMultipartPart {
    name: string;
    data: string | Buffer | Uint8Array;
    filename?: string;
    contentType?: string;
}
interface MobileTrackingParams {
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
interface MobileAutoUpdateOptions {
    project?: string;
    beta?: boolean;
    query?: MobileQuery;
    headers?: Record<string, string | string[]>;
    responseType?: "json" | "buffer";
}
interface MobileAndroidRoute {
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
declare const MOBILE_ANDROID_ROUTES: readonly MobileAndroidRoute[];
interface MobileLegacyRoute {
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
declare const MOBILE_LEGACY_ROUTES: readonly MobileLegacyRoute[];
/** Backward-compatible name for callers that group the old API as account routes. */
declare const MOBILE_ACCOUNT_ROUTES: readonly MobileLegacyRoute[];
interface MobileRequestOptions {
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
/** Encode the multipart/form-data body used by ServerProtoBufV33 uploads. */
declare function encodeMultipart(parts: readonly MobileMultipartPart[]): {
    body: Buffer;
    contentType: string;
};
/**
 * Android-facing API client.  `call()` is intentionally public so callers can
 * reach newly added APKPure commands without waiting for a wrapper release;
 * the named methods below document every route used by the current APK.
 */
declare class MobileClient {
    private headers;
    private timeout;
    private proxy;
    private locale;
    /** Status/headers of the most recent transport response, for contract probes. */
    lastResponseStatus?: number;
    lastResponseHeaders?: Record<string, string>;
    constructor(config?: Partial<SdkConfig>);
    private buildUrl;
    private resolveFor;
    private requestRawWithUrl;
    /** Make a raw Android API request. */
    requestRaw(command: string, options?: MobileRequestOptions): Promise<Buffer>;
    /** Make a request against an arbitrary Android auxiliary endpoint. */
    requestUrlRaw(url: string, options?: MobileRequestOptions): Promise<Buffer>;
    /** Make an arbitrary auxiliary request and decode its JSON response. */
    requestUrl<T = unknown>(url: string, options?: MobileRequestOptions): Promise<T>;
    /** Raw arbitrary-url entry point for dynamic upload/download endpoints. */
    legacyRawUrl(url: string, options?: MobileRequestOptions): Promise<Buffer>;
    /** Make a named Android API request and decode its JSON response. */
    call<T = unknown>(command: string, options?: MobileRequestOptions): Promise<T>;
    /** Make a request against api.pureapk.com/m/v3 (protobuf or JSON routes). */
    apiCall<T = unknown>(command: string, options?: MobileRequestOptions): Promise<T>;
    /** Make a decoded request against the APK's older /m/v3 protocol. */
    legacyCall<T = unknown>(path: string, options?: MobileRequestOptions): Promise<T>;
    /** Make a raw request against the APK's older /m/v3 protocol. */
    legacyRaw(path: string, options?: MobileRequestOptions): Promise<Buffer>;
    /** Make a multipart POST using the APK's ServerProtoBufV33 envelope. */
    legacyMultipart(path: string, parts: readonly MobileMultipartPart[], options?: MobileRequestOptions): Promise<Buffer>;
    /** Decode a multipart response when it is JSON; keep Buffer available via legacyMultipart. */
    legacyMultipartCall<T = unknown>(path: string, parts: readonly MobileMultipartPart[], options?: MobileRequestOptions): Promise<T>;
    /** Old AegonUpdate endpoint: GET ?project=<name>[\u005f_beta]&isBeta=<bool>. */
    autoUpdateConfig(options?: MobileAutoUpdateOptions): Promise<unknown>;
    /** Report a download/recommendation event through TrackingReportApi2. */
    reportDownloadEvent(event: string, params?: MobileTrackingParams, endpoint?: string): Promise<unknown>;
    private get;
    private post;
    private legacyGet;
    private legacyPost;
    search(query: string, page?: number): Promise<MobileSearchResponse>;
    searchQueryNew(query: string, page?: number): Promise<MobileSearchResponse>;
    /**
     * Fetch app detail.
     *
     * The live `hyapi.pureapk.com` front answers a binary Nano/Proto POST body
     * with HTTP 555, while the same route accepts a JSON body (query string and
     * `package_name` in the body) and replies with a full `app_detail` object.
     * So the JSON call is the primary path; the binary Nano request is retained
     * as an opt-in fallback for any deployment that still speaks it.
     */
    getDetail(packageName: string, options?: {
        binary?: boolean;
    }): Promise<MobileDetailResponse>;
    /** Send the Nano/Proto GetAppDetail request and decode the binary reply. */
    getDetailBinary(packageName: string): Promise<MobileDetailResponse>;
    getAppDetail(packageName: string): Promise<MobileDetailResponse>;
    getAppDetailRaw(packageName: string): Promise<Buffer>;
    batchGetAppDetailRaw(packageNames: string[]): Promise<Buffer>;
    batchGetAppDetail(packageNamesOrPayload: string[] | Uint8Array | Buffer): Promise<Buffer>;
    getVersionHistory(packageName: string): Promise<MobileVersionHistoryResponse>;
    getAppHisVersion(packageName: string): Promise<MobileVersionHistoryResponse>;
    getMarketRank(page?: number, country?: string, categoryId?: string): Promise<unknown>;
    getTopics(topicId?: string, page?: number, defaultOrder?: string, order?: string): Promise<unknown>;
    getTopDeveloperList(page?: number): Promise<unknown>;
    getAppDeveloper(developerId: string, page?: number): Promise<unknown>;
    getTopicList(page?: number): Promise<unknown>;
    getTop(page?: number): Promise<unknown>;
    /**
     * Trending apps via the ClientChannel `get_top` home-rank feed.
     *
     * The website's `/game-24h` page (used by `trending` in web mode) is behind
     * a Cloudflare challenge that even browser-TLS impersonation cannot pass, so
     * the mobile feed is the only working "hot" source. Its cards are the same
     * `{ title, app_info, open_config }` envelope that `collectTrendingApps`
     * already walks.
     */
    getTrending(page?: number, pageSize?: number): Promise<unknown>;
    getMarketCategory(): Promise<unknown>;
    getAppCategory(categoryId: string, page?: number): Promise<unknown>;
    getAppSimilar(packageName: string, page?: number): Promise<unknown>;
    getAppListAboutTag(tagName: string, page?: number): Promise<unknown>;
    searchUser(query: string, page?: number): Promise<unknown>;
    getTopicAppBannerList(topicId: string, page?: number): Promise<unknown>;
    topicVideo(topicId: string, page?: number): Promise<unknown>;
    gameVideo(packageName: string, page?: number): Promise<unknown>;
    otherAlsoSearch(packageName: string): Promise<unknown>;
    getAppRecommend(packageName: string, page?: number, method?: "GET" | "POST"): Promise<unknown>;
    getSmartCard(packageName: string): Promise<unknown>;
    getThirdTab(page?: number, hasLoadingCount?: number): Promise<unknown>;
    getModCard(page?: number, pageSize?: number): Promise<unknown>;
    getHomepageCustomNew(page?: number, hasLoadingCount?: number, sdkAdsStr?: string): Promise<unknown>;
    getMarketCustomNew(body?: MobileBody, method?: "GET" | "POST"): Promise<unknown>;
    batchGetGameInfo(query?: MobileQuery): Promise<unknown>;
    getAppEvents(body?: MobileBody): Promise<unknown>;
    getAppRelate(body?: MobileBody): Promise<unknown>;
    getBanner(body?: MobileBody): Promise<unknown>;
    getAllModuleData(body?: MobileBody): Promise<unknown>;
    getCfg(body?: MobileBody): Promise<unknown>;
    getCleanAd(body?: MobileBody): Promise<unknown>;
    getMeRcm(body?: MobileBody): Promise<unknown>;
    getOpenWindow(body?: MobileBody): Promise<unknown>;
    getPageAdPopup(body?: MobileBody): Promise<unknown>;
    getRecommendInstallApps(body?: MobileBody): Promise<unknown>;
    getSearchNoresultRecommendApp(body?: MobileBody): Promise<unknown>;
    getTaskList(body?: MobileBody): Promise<unknown>;
    getToolDisplayConfig(body?: MobileBody): Promise<unknown>;
    getUpcomingCard(body?: MobileBody): Promise<unknown>;
    getUpdatePageAd(body?: MobileBody): Promise<unknown>;
    acommunityBoost(body?: MobileBody): Promise<unknown>;
    acommunityGameBoostHeartBeat(body?: MobileBody): Promise<unknown>;
    addInstalledApk(body?: MobileBody): Promise<unknown>;
    aigcCreateTask(body?: MobileBody): Promise<unknown>;
    aigcDelMyWork(body?: MobileBody): Promise<unknown>;
    aigcDelRole(body?: MobileBody): Promise<unknown>;
    aigcReportPopup(body?: MobileBody): Promise<unknown>;
    aigcTemplateList(body?: MobileBody): Promise<unknown>;
    aigcUpdateRole(body?: MobileBody): Promise<unknown>;
    appManageRecommend(body?: MobileBody): Promise<unknown>;
    bindGameAccount(body?: MobileBody): Promise<unknown>;
    cancelReceiveKol(body?: MobileBody): Promise<unknown>;
    chatRobotChat(body?: MobileBody): Promise<unknown>;
    delInstalledApk(body?: MobileBody): Promise<unknown>;
    dislikeQueueGame(query?: MobileQuery): Promise<unknown>;
    eventUpload(body?: MobileBody): Promise<unknown>;
    eventUploadV2(body?: MobileBody): Promise<unknown>;
    exitPopupRecommend(body?: MobileBody): Promise<unknown>;
    openScreen(body?: MobileBody): Promise<unknown>;
    getUserExpInfo(body?: MobileBody): Promise<unknown>;
    getRainbowConfig(body?: MobileBody): Promise<unknown>;
    getThirdActiveTab(body?: MobileBody): Promise<unknown>;
    getAppUpdate(body?: MobileBody): Promise<unknown>;
    projectaPendant(body?: MobileBody): Promise<unknown>;
    getCountryInfo(body?: MobileBody): Promise<unknown>;
    pullUpgradeConfigV2(body?: MobileBody): Promise<unknown>;
    getTelegramEnterCard(body?: MobileBody): Promise<unknown>;
    getGamePopup(body?: MobileBody): Promise<unknown>;
    getAllTabs(body?: MobileBody): Promise<unknown>;
    getBannerSlotCountry(query?: MobileQuery): Promise<unknown>;
    getExpInfo(body?: MobileBody): Promise<unknown>;
    getVlPage(body?: MobileBody): Promise<unknown>;
    acommunityGetBoostGameList(body?: MobileBody): Promise<unknown>;
    getBoostGameList(body?: MobileBody): Promise<unknown>;
    getMarketAdIcon(body?: MobileBody): Promise<unknown>;
    searchHint(body?: MobileBody): Promise<unknown>;
    userGuidance(body?: MobileBody): Promise<unknown>;
    getReddotConfig(body?: MobileBody): Promise<unknown>;
    chatRobotPendant(body?: MobileBody): Promise<unknown>;
    getCleanLimit(body?: MobileBody): Promise<unknown>;
    getWelfareEnterInfo(body?: MobileBody): Promise<unknown>;
    pushSvrTokenQimeiSub(body?: MobileBody): Promise<unknown>;
    pullUpgradeStyle(body?: MobileBody): Promise<unknown>;
    pullUpgradeConfig(body?: MobileBody | number, md5?: string): Promise<unknown>;
    pullUpgradeConfigRaw(data?: number, md5?: string): Promise<Buffer>;
    pullQueueAllLabels(body?: MobileBody): Promise<unknown>;
    pullQueueEntrance(body?: MobileBody): Promise<unknown>;
    pullQueueGames(query?: MobileQuery): Promise<unknown>;
    pushSvrPullInfo(body?: MobileBody): Promise<unknown>;
    receiveKol(body?: MobileBody): Promise<unknown>;
    report(body?: MobileBody): Promise<unknown>;
    reportClean(body?: MobileBody): Promise<unknown>;
    selectQueueLabels(body?: MobileBody): Promise<unknown>;
    sendEmail2Developer(body?: MobileBody): Promise<unknown>;
    syncDownloadHistory(body?: MobileBody): Promise<unknown>;
    trigger(body?: MobileBody): Promise<unknown>;
    triggerCrawlerTask(body?: MobileBody): Promise<unknown>;
    youMayAlsoLike(body?: MobileBody): Promise<unknown>;
    iusGetUpdate(body?: MobileBody): Promise<unknown>;
    iusReportUpdate(body?: MobileBody): Promise<unknown>;
    multiAddInstalledApk(body?: MobileBody): Promise<unknown>;
    onlineInstalledPage(body?: MobileBody): Promise<unknown>;
    getApkAutoOpenCfg(query?: MobileQuery): Promise<unknown>;
    getGameBoosterTip(body?: MobileBody): Promise<unknown>;
    checkNeedReport(body?: MobileBody): Promise<unknown>;
    getSearchHotWords(body?: MobileBody): Promise<unknown>;
    hotSearch24HourNew(body?: MobileBody): Promise<unknown>;
    suggestion(body?: MobileBody): Promise<unknown>;
    baseAsync(body?: string | Buffer): Promise<Buffer>;
    userInfo(query?: MobileQuery): Promise<unknown>;
    releaseAppDialog(query?: MobileQuery): Promise<unknown>;
    appManagerSourceConfig(body?: MobileBody): Promise<unknown>;
    notifyToken(body?: string | Buffer): Promise<Buffer>;
    hotHashtags(query?: MobileQuery): Promise<unknown>;
    legacyAppManagerSourceConfig(body?: MobileBody): Promise<unknown>;
    legacyAppDetail(query?: MobileQuery): Promise<unknown>;
    legacyAppEditTag(body?: MobileBody): Promise<unknown>;
    legacyAppGetFollowed(query?: MobileQuery): Promise<unknown>;
    legacyAppGetMyTag(query?: MobileQuery): Promise<unknown>;
    legacyAppMultiplePreRegister(body?: MobileBody): Promise<unknown>;
    legacyAppPreRegister(body?: MobileBody): Promise<unknown>;
    legacyAppPreRegisterHistory(query?: MobileQuery): Promise<unknown>;
    legacyAppReleaseAppDialog(query?: MobileQuery): Promise<unknown>;
    legacyAppRequestUpdate(body?: MobileBody): Promise<unknown>;
    legacyAppTagAutoComplete(query?: MobileQuery): Promise<unknown>;
    legacyAppUpdate(body?: MobileBody): Promise<unknown>;
    legacyCaptcha(query?: MobileQuery): Promise<unknown>;
    legacyCheckUpdate(query?: MobileQuery): Promise<unknown>;
    legacyCmsAiHeadline(query?: MobileQuery): Promise<unknown>;
    legacyCmsHotHashtags(query?: MobileQuery): Promise<unknown>;
    legacyCmsInit(query?: MobileQuery): Promise<unknown>;
    legacyCmsNotify(query?: MobileQuery): Promise<unknown>;
    legacyCmsOpenConfig(query?: MobileQuery): Promise<unknown>;
    legacyCmsSearchHashtag(query?: MobileQuery): Promise<unknown>;
    legacyCmsSearchUser(query?: MobileQuery): Promise<unknown>;
    legacyCmsGetThirdTab(query?: MobileQuery): Promise<unknown>;
    legacyCmsTopic(query?: MobileQuery): Promise<unknown>;
    legacyCommentCancelCollectApp(body?: MobileBody): Promise<unknown>;
    legacyCommentCancelCollectComment(body?: MobileBody): Promise<unknown>;
    legacyCommentCancelFollowApp(body?: MobileBody): Promise<unknown>;
    legacyCommentChildren(query?: MobileQuery): Promise<unknown>;
    legacyCommentCollectApp(body?: MobileBody): Promise<unknown>;
    legacyCommentCollectComment(body?: MobileBody): Promise<unknown>;
    legacyCommentCollectedApp(query?: MobileQuery): Promise<unknown>;
    legacyCommentCollectedComment(query?: MobileQuery): Promise<unknown>;
    legacyCommentCollectedHashtag(query?: MobileQuery): Promise<unknown>;
    legacyCommentCancel(body?: MobileBody): Promise<unknown>;
    legacyCommentList(query?: MobileQuery): Promise<unknown>;
    legacyCommentSup(body?: MobileBody): Promise<unknown>;
    legacyCommentDetail(query?: MobileQuery): Promise<unknown>;
    legacyCommentFollowApp(body?: MobileBody): Promise<unknown>;
    legacyCommentFollowHashtag(body?: MobileBody): Promise<unknown>;
    legacyCommentGetS3Config(query?: MobileQuery): Promise<unknown>;
    legacyCommentHashtagDetail(query?: MobileQuery): Promise<unknown>;
    legacyCommentNotifyComment(query?: MobileQuery): Promise<unknown>;
    legacyCommentRefered(query?: MobileQuery): Promise<unknown>;
    legacyCommentSubmit(parts: readonly MobileMultipartPart[], options?: MobileRequestOptions): Promise<unknown>;
    legacyCommentEditComment(parts: readonly MobileMultipartPart[], options?: MobileRequestOptions): Promise<unknown>;
    legacyCommentUpdateHeadlineComment(body?: MobileBody): Promise<unknown>;
    legacyCommentUploadTube(body?: MobileBody): Promise<unknown>;
    legacyCommentUserComment(query?: MobileQuery): Promise<unknown>;
    legacyCommentUserReply(query?: MobileQuery): Promise<unknown>;
    legacyCommentVote(body?: MobileBody): Promise<unknown>;
    legacyCommentVoteCancel(body?: MobileBody): Promise<unknown>;
    legacyConfigBaseAsync(body?: MobileBody): Promise<unknown>;
    legacyDeveloperBadge(query?: MobileQuery): Promise<unknown>;
    legacySaveDevice(query?: MobileQuery): Promise<unknown>;
    legacyUserBindSocial(body?: MobileBody): Promise<unknown>;
    legacyUserCancelFollow(body?: MobileBody): Promise<unknown>;
    legacyUserCancellationAccount(body?: MobileBody): Promise<unknown>;
    legacyUserClearHistoryHashtag(body?: MobileBody): Promise<unknown>;
    legacyUserEditPassword(body?: MobileBody): Promise<unknown>;
    legacyUserEditPasswordByEmail(body?: MobileBody): Promise<unknown>;
    legacyUserEditUserInfo(body?: MobileBody): Promise<unknown>;
    legacyUserFollow(body?: MobileBody): Promise<unknown>;
    legacyUserGetFollowed(query?: MobileQuery): Promise<unknown>;
    legacyUserGetUserTag(query?: MobileQuery): Promise<unknown>;
    legacyUserInfo(query?: MobileQuery): Promise<unknown>;
    legacyUserLogin(body?: MobileBody): Promise<unknown>;
    legacyUserLoginSocial(body?: MobileBody): Promise<unknown>;
    legacyUserLogout(body?: MobileBody): Promise<unknown>;
    legacyUserNotifyList(query?: MobileQuery): Promise<unknown>;
    legacyUserNotifyModify(body?: MobileBody): Promise<unknown>;
    legacyUserNotifyToken(body?: MobileBody): Promise<unknown>;
    legacyUserRegister(body?: MobileBody): Promise<unknown>;
    legacyUserSendVerifyEmail(body?: MobileBody): Promise<unknown>;
    legacyUserUploadPersonalData(body?: MobileBody): Promise<unknown>;
    legacyUserVerifyEmail(body?: MobileBody): Promise<unknown>;
    legacyUserVerifyEmailForPwd(body?: MobileBody): Promise<unknown>;
    legacyCmsAppCategory(query?: MobileQuery): Promise<unknown>;
    legacyCmsAppDeveloper(query?: MobileQuery): Promise<unknown>;
    legacyCmsAppRecommend(query?: MobileQuery): Promise<unknown>;
    legacyCmsAppSimilar(query?: MobileQuery): Promise<unknown>;
    legacyCmsAppVersion(query?: MobileQuery): Promise<unknown>;
    legacyCmsCategoryAll(query?: MobileQuery): Promise<unknown>;
    legacyCmsCommentRefered(query?: MobileQuery): Promise<unknown>;
    legacyCmsCommentNews(query?: MobileQuery): Promise<unknown>;
    legacyCmsCommentTube(query?: MobileQuery): Promise<unknown>;
    legacyCmsCustomPage(query?: MobileQuery): Promise<unknown>;
    legacyCmsTop(query?: MobileQuery): Promise<unknown>;
    legacyCmsTopDeveloperList(query?: MobileQuery): Promise<unknown>;
    legacyCmsTopicAppBannerList(query?: MobileQuery): Promise<unknown>;
    legacyCmsTopicList(query?: MobileQuery): Promise<unknown>;
    legacyCmsTops(query?: MobileQuery): Promise<unknown>;
    legacyCmsSearchQuery(query?: MobileQuery): Promise<unknown>;
    legacyConfigApp(query?: MobileQuery): Promise<unknown>;
    legacyUserEditUserAvatar(body?: MobileBody): Promise<unknown>;
    legacyUserEditUserAvatarMultipart(parts: readonly MobileMultipartPart[], options?: MobileRequestOptions): Promise<unknown>;
    legacyUserGetFans(query?: MobileQuery): Promise<unknown>;
}

interface SkillRequest {
    action: "search" | "info" | "download" | "trending" | "versions" | "workflow" | "list-workflows";
    query?: string;
    package?: string;
    outputDir?: string;
    version?: string;
    mode?: "android" | "web" | "auto" | "api" | "scraping";
    proxy?: string;
    workflow?: string;
    params?: Record<string, unknown>;
}
interface SkillResponse {
    success: boolean;
    data?: unknown;
    error?: string;
}
interface SkillCallbacks {
    onProgress?: (downloaded: number, total: number) => void;
}
declare function handleSkillRequest(req: SkillRequest, callbacks?: SkillCallbacks): Promise<SkillResponse>;

type ContractStatus = "ok" | "drift" | "missing" | "error";
interface ContractCheck {
    name: string;
    path: string;
    /** HTTP status of the live response (0 when the request itself failed). */
    httpStatus: number;
    status: ContractStatus;
    /** Fields the SDK depends on that did not appear in the response. */
    missing: string[];
    /** Backend protocol signals (e.g. Trpc-Ret, Trpc-Error-Msg, Server). */
    signals: Record<string, string>;
    /** Truncated response body when the request failed or returned no data. */
    error?: string;
}
interface DriftEntry {
    check: string;
    path: string;
    field: string;
}
interface ContractReport {
    /** ISO timestamp of when the probe ran. */
    generatedAt: string;
    /** SDK version at the time. */
    version: string;
    checks: ContractCheck[];
    /** Fields that were present last run but missing now (only on --record runs). */
    regressions: DriftEntry[];
    ok: boolean;
}
interface ContractProbeInput {
    name: string;
    path: string;
    httpStatus: number;
    headers: Record<string, string>;
    body: unknown;
    /** Dotted paths the SDK needs; status is "drift" when any are absent. */
    required: string[];
}
declare function evaluateContract(input: ContractProbeInput): ContractCheck;
declare function recordDrift(check: string, path: string, ...fields: string[]): void;
interface RecurringDrift {
    check: string;
    path: string;
    field: string;
    count: number;
}
/**
 * Fields that recur in the persisted drift log within the age window enough to
 * be real protocol drift. A single miss (one weird response) is transient; N
 * misses across sessions means the parser's assumption is wrong.
 */
declare function readRecurringDrift(now?: number): RecurringDrift[];
declare function driftLogPath(): string;
declare function takePendingDrift(): Array<{
    check: string;
    path: string;
    field: string;
}>;
declare function peekPendingDrift(): Array<{
    check: string;
    path: string;
    field: string;
}>;
declare function writeLastReport(report: ContractReport): string;
declare function readLastReport(): ContractReport | null;
/**
 * Compare a fresh report against the previous one and return fields that use
 * to be present and no longer are. Only comparing `ok` against `ok`/`drift`
 * would miss a check that went from ok straight to error, so a check that is
 * now error/missing is reported against every required field it declares.
 */
declare function diffReports(previous: ContractReport | null, current: ContractReport, requiredByCheck: Map<string, string[]>): DriftEntry[];
/**
 * Run each core probe against the live mobile host. Every probe isolates its
 * own failure: one 555/timeout is recorded, not thrown, so a single degraded
 * route still yields a full report.
 */
declare function probeContracts(mobile: MobileClient, version: string): Promise<ContractReport>;

type StepContext = Record<string, unknown>;
declare function runWorkflow(workflowName: string, params: StepContext, options?: {
    mode?: "android" | "web" | "auto" | "api" | "scraping";
    proxy?: string;
    outputDir?: string;
}): Promise<WorkflowResult>;
declare function listWorkflows(): WorkflowDefinition[];

export { ApkPure, ApkPureServer, type AppDetail, type AppInfo, type AppVersion, type AppVersionVariant, type ContractCheck, type ContractReport, type ContractStatus, type DownloadOptions, type DownloadResult, type DriftEntry, MOBILE_ACCOUNT_BASE, MOBILE_ACCOUNT_ROUTES, MOBILE_ANDROID_ROUTES, MOBILE_LEGACY_ROUTES, MOBILE_TRACKING_URL, MOBILE_UPDATE_CONFIG_URL, type MobileAndroidRoute, type MobileAutoUpdateOptions, type MobileBody, MobileClient, type MobileLegacyRoute, type MobileMultipartPart, type MobileProtocol, type MobileQuery, type MobileRequestOptions, type MobileTrackingParams, type RecurringDrift, type SdkConfig, type SearchResult, type ServerEvent, type SkillCallbacks, type SkillRequest, type SkillResponse, type TrendingApp, type WorkflowDefinition, type WorkflowResult, type WorkflowStep, diffReports, driftLogPath, encodeMultipart, evaluateContract, handleSkillRequest, listWorkflows, peekPendingDrift, probeContracts, readLastReport, readRecurringDrift, recordDrift, runWorkflow, startServer, takePendingDrift, writeLastReport };
