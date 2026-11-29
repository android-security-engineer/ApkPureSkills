import { homedir } from "node:os";
import { join } from "node:path";
import type { SdkConfig } from "./types/index.js";
import type { MobileConfig } from "./types/api.js";

export const DEFAULT_DOWNLOAD_DIR = join(homedir(), ".apkpure", "downloads");

export const DEFAULT_CONFIG: Required<SdkConfig> = {
  mode: "android",
  locale: "en-US",
  timeout: 30000,
  proxy: "",
};

// These credentials are extracted from the APKPure Android app (com.apkpure.aegon)
// via reverse engineering. They are embedded in every APKPure installation and
// shared by all users — not personal secrets. APKPure may rotate them at any time.
export const MOBILE_CONFIG: MobileConfig = {
  // This is the production host selected by AccessConfig in APKPure 3.20.x.
  // `tapi` was used by an older web/API implementation and does not match the
  // Android request signing and routing contract for hyapi.pureapk.com.
  apiBase: "https://hyapi.pureapk.com/v3",
  authKey: "qNKrYmW8SSUqJ73k3P2yfMxRTo3sJTR",
  signSecret: "d33cb23fd17fda8ea38be504929b77ef",
  userAgent:
    "Dalvik/2.1.0 (Linux; U; Android 13; redroid13_x86_64 Build/TQ3A.230805.001.S1); APKPure/3.20.7901 (Aegon)",
  userAgentWebView:
    "Mozilla/5.0 (Linux; Android 13; redroid13_x86_64 Build/TQ3A.230805.001.S1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
};

export const WEB_BASE_URL = "https://apkpure.com";
export const DOWNLOAD_BASE_URL = "https://d.apkpure.com/b/APK";
export const CHUNK_SIZE = 65536;
