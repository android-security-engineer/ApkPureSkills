export interface MobileSearchResponse {
  data: {
    data: Array<{
      data: Array<{
        app_info?: MobileAppInfo;
        /** Present on recommendation cards that omit `app_info`. */
        open_config?: { url?: string; type?: string; [key: string]: unknown };
      }>;
    }>;
  };
}

export interface MobileIcon {
  thumbnail?: { url?: string; width?: string; height?: string };
  original?: { url?: string; width?: string; height?: string };
}

export interface MobileAppInfo {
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
export interface MobileScreenshot {
  thumbnail?: { url?: string; width?: string; height?: string };
  original?: { url?: string; width?: string; height?: string };
}

export interface MobileAppDetail {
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

export interface MobileDetailResponse {
  retcode?: number;
  errmsg?: string;
  app_detail?: MobileAppDetail;
}

export interface MobileVersionHistoryResponse {
  version_list: MobileVersionEntry[];
}

export interface MobileVersionEntry {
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

export interface MobileTopResponse {
  data?: Array<{
    type?: string;
    title?: string;
    data?: Array<{
      open_config?: { url?: string; [key: string]: unknown };
      app_info?: MobileAppInfo;
      [key: string]: unknown;
    }>;
    [key: string]: unknown;
  }>;
}

export interface MobileConfig {
  apiBase: string;
  authKey: string;
  signSecret: string;
  userAgent: string;
  userAgentWebView?: string;
}
