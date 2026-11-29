import { createHash, randomUUID } from "node:crypto";
import { generateDeviceId } from "./crypto.js";
import { MOBILE_CONFIG } from "../config.js";

let cachedHeaders: Record<string, string> | null = null;

function env(name: string, fallback: string): string {
  return process.env[name]?.trim() || fallback;
}

function jsonEnv(name: string, fallback: unknown): unknown {
  const value = process.env[name];
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

/**
 * Build the same device-context headers as AccessConfig in the Android app.
 * Values can be overridden for a real device with APKPURE_* environment
 * variables; no captured device identifier is baked into the SDK.
 */
export function makeMobileHeaders(): Record<string, string> {
  if (cachedHeaders) return { ...cachedHeaders };

  const androidId = env("APKPURE_ANDROID_ID", generateDeviceId());
  const uuid = env("APKPURE_UUID", randomUUID());
  const qimei = env("APKPURE_QIMEI", "");
  const qimeiToken = env("APKPURE_QIMEI_TOKEN", "");
  const projectA = {
    device_info: {
      abis: ["x86_64", "arm64-v8a", "x86", "armeabi-v7a", "armeabi"],
      android_id: androidId,
      brand: env("APKPURE_DEVICE_BRAND", "redroid"),
      country: "United States",
      country_code: "US",
      imei: "",
      language: "en-US",
      manufacturer: env("APKPURE_DEVICE_MANUFACTURER", "redroid"),
      mode: env("APKPURE_DEVICE_MODEL", "redroid13_x86_64"),
      os_ver: "33",
      os_ver_name: "13",
      platform: 1,
      product: env("APKPURE_DEVICE_PRODUCT", "redroid_x86_64"),
      screen_height: 1184,
      screen_width: 720,
    },
    host_app_info: {
      build_no: "1276",
      channel: "",
      md5: "",
      pkg_name: "com.apkpure.aegon",
      sdk_ver: "3.20.7901",
      version_code: 3207917,
      version_name: "3.20.7901",
    },
    net_info: {
      carrier_code: 0,
      ipv4: "",
      ipv6: "",
      mac_address: "",
      net_type: 0,
      use_vpn: true,
      wifi_bssid: "",
      wifi_ssid: "",
    },
    user_info: {
      auth_key: MOBILE_CONFIG.authKey,
      country: "United States",
      country_code: "",
      guid: "",
      language: "en-US",
      qimei,
      qimei_token: qimeiToken,
      user_id: "",
      uuid,
    },
  };

  const extInfo = {
    ext_info: '{"gaid":"","oaid":""}',
    lbs_info: {
      accuracy: 0,
      city: "",
      city_code: 0,
      country: "",
      country_code: "",
      district: "",
      latitude: 0,
      longitude: 0,
      province: "",
      street: "",
    },
  };

  const parsedExtraHeaders = jsonEnv("APKPURE_EXTRA_HEADERS", {});
  const extraHeaders: Record<string, unknown> =
    parsedExtraHeaders !== null && typeof parsedExtraHeaders === "object" && !Array.isArray(parsedExtraHeaders)
      ? parsedExtraHeaders as Record<string, unknown>
      : {};
  cachedHeaders = {
    "User-Agent": MOBILE_CONFIG.userAgent,
    "User-Agent-WebView": MOBILE_CONFIG.userAgentWebView ?? "",
    "Ual-Access-Businessid": "projecta",
    "Ual-Access-ProjectA": JSON.stringify(projectA),
    "Ual-Access-ExtInfo": JSON.stringify(extInfo),
    "Ual-Access-Sequence": env("APKPURE_ACCESS_SEQUENCE", randomUUID()),
    "Ual-Access-Signature": "",
    "Ual-Access-Nonce": "0",
    "Ual-Access-Timestamp": "0",
    "Accept-Encoding": "gzip",
    ...Object.fromEntries(
      Object.entries(extraHeaders).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    ),
  };

  return { ...cachedHeaders };
}

/**
 * Build the header set used by the APK's older ServerProtoBufV33 client.
 *
 * These requests go to api.pureapk.com/m/v3 and deliberately do not carry the
 * Ual-Access signature used by ClientChannel4.  The Android app sends one
 * X-Abis header per supported ABI; the transport accepts string arrays so it
 * can preserve those repeated headers when using curl.
 */
export function makeLegacyMobileHeaders(path = ""): Record<string, string | string[]> {
  const parsedExtraHeaders = jsonEnv("APKPURE_EXTRA_HEADERS", {});
  const extraHeaders: Record<string, string | string[]> =
    parsedExtraHeaders !== null && typeof parsedExtraHeaders === "object" && !Array.isArray(parsedExtraHeaders)
      ? Object.fromEntries(
        Object.entries(parsedExtraHeaders as Record<string, unknown>).filter(
          (entry): entry is [string, string | string[]] =>
            typeof entry[1] === "string" ||
            (Array.isArray(entry[1]) && entry[1].every((item) => typeof item === "string")),
        ),
      )
      : {};
  const googlePlay = env("APKPURE_GOOGLE_PLAY", "");

  return {
    "User-Agent": MOBILE_CONFIG.userAgent,
    "X-Auth-Key": MOBILE_CONFIG.authKey,
    "X-Country": env("APKPURE_COUNTRY", "US"),
    "X-Aid": env("APKPURE_AID", "com.apkpure.aegon"),
    "X-Flavor": env("APKPURE_FLAVOR", "advertisingArmallNativeCrash"),
    "X-Cv": env("APKPURE_VERSION_CODE", "3207917"),
    "X-Sv": env("APKPURE_ANDROID_SDK", "33"),
    "X-Qimei": env("APKPURE_QIMEI", ""),
    "X-Abis": ["x86_64", "arm64-v8a", "x86", "armeabi-v7a", "armeabi"],
    "X-Captcha-Code": env("APKPURE_CAPTCHA_CODE", ""),
    ...(googlePlay ? { "X-Gp": googlePlay } : {}),
    ...(path.includes("comment/detail") ? { "X-Imei": env("APKPURE_IMEI", "") } : {}),
    ...extraHeaders,
  };
}

function signatureHex(body: string | Buffer, timestamp: string, nonce: string): string {
  const digest = createHash("md5")
    .update(body)
    .update(timestamp, "utf8")
    .update(MOBILE_CONFIG.signSecret, "utf8")
    .update(nonce, "utf8")
    .digest("hex");

  // AccessSignature uses new BigInteger(1, digest).toString(16), which drops
  // leading zeroes instead of returning the fixed-width 32-character digest.
  return BigInt(`0x${digest}`).toString(16);
}

/** Apply the Android AccessSignature algorithm to a request. */
export function signBody(
  headers: Record<string, string>,
  body: string | Buffer | undefined,
  method = "POST",
  contentType?: string,
): Record<string, string> {
  const ts = Date.now().toString();
  const nonce = String(Math.floor(10_000_000 + Math.random() * 90_000_000));
  const normalizedMethod = method.toUpperCase();
  const payload = body ?? "";
  const signature = normalizedMethod === "GET" ? "" : signatureHex(payload, ts, nonce);
  const result: Record<string, string> = {
    ...headers,
    "Ual-Access-Signature": signature,
    "Ual-Access-Nonce": nonce,
    "Ual-Access-Timestamp": ts,
  };
  if (normalizedMethod !== "GET") {
    result["Content-Type"] = contentType ??
      (Buffer.isBuffer(payload) ? "application/octet-stream" : "application/json; charset=utf-8");
  } else {
    delete result["Content-Type"];
  }
  return result;
}
