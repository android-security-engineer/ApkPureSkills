export interface AppInfo {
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

export interface AppDetail extends AppInfo {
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
}

export interface AppVersionVariant {
  downloadUrl: string;
  fileSize?: string;
  type: "apk" | "xapk" | "apks";
  nativeCode?: string[];
}

export interface AppVersion {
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
}

export interface SearchResult {
  apps: AppInfo[];
  total?: number;
  page?: number;
}

export interface DownloadOptions {
  outputDir: string;
  version?: string;
  fileName?: string;
  onProgress?: (downloaded: number, total: number) => void;
}

export interface DownloadResult {
  filePath: string;
  packageName: string;
  version: string;
  fileType: string;
  fileSize: number;
  sha256: string;
}

export interface TrendingApp {
  title: string;
  iconUrl: string;
  /** Canonical human-facing page, e.g. https://apkpure.com/<package>. */
  detailUrl: string;
  /** The Android package name — needed for info/download. */
  packageName?: string;
}

export interface SdkConfig {
  mode: "android" | "web" | "auto" | "api" | "scraping";
  locale?: string;
  timeout?: number;
  proxy?: string;
}

export interface WorkflowStep {
  action: string;
  input: Record<string, unknown>;
  outputKey?: string;
}

export interface WorkflowDefinition {
  name: string;
  description: string;
  steps: WorkflowStep[];
}

export interface WorkflowResult {
  workflow: string;
  success: boolean;
  steps: { action: string; success: boolean; data?: unknown; error?: string }[];
  output?: unknown;
  error?: string;
}
