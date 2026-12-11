"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all2) => {
  for (var name in all2)
    __defProp(target, name, { get: all2[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  ApkPure: () => ApkPure,
  ApkPureServer: () => ApkPureServer,
  MOBILE_ACCOUNT_BASE: () => MOBILE_ACCOUNT_BASE,
  MOBILE_ACCOUNT_ROUTES: () => MOBILE_ACCOUNT_ROUTES,
  MOBILE_ANDROID_ROUTES: () => MOBILE_ANDROID_ROUTES,
  MOBILE_LEGACY_ROUTES: () => MOBILE_LEGACY_ROUTES,
  MOBILE_TRACKING_URL: () => MOBILE_TRACKING_URL,
  MOBILE_UPDATE_CONFIG_URL: () => MOBILE_UPDATE_CONFIG_URL,
  MobileClient: () => MobileClient,
  diffReports: () => diffReports,
  driftLogPath: () => driftLogPath,
  encodeMultipart: () => encodeMultipart,
  evaluateContract: () => evaluateContract,
  handleSkillRequest: () => handleSkillRequest,
  listWorkflows: () => listWorkflows,
  peekPendingDrift: () => peekPendingDrift,
  probeContracts: () => probeContracts,
  readLastReport: () => readLastReport,
  readRecurringDrift: () => readRecurringDrift,
  recordDrift: () => recordDrift,
  runWorkflow: () => runWorkflow,
  startServer: () => startServer,
  takePendingDrift: () => takePendingDrift,
  writeLastReport: () => writeLastReport
});
module.exports = __toCommonJS(index_exports);

// src/server.ts
var import_node_http = require("http");

// src/client/mobile-client.ts
var import_node_crypto3 = require("crypto");

// src/utils/headers.ts
var import_node_crypto2 = require("crypto");

// src/utils/crypto.ts
var import_node_crypto = require("crypto");
var import_node_fs = require("fs");
function md5(input) {
  return (0, import_node_crypto.createHash)("md5").update(input).digest("hex");
}
function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = (0, import_node_crypto.createHash)("sha256");
    const stream = (0, import_node_fs.createReadStream)(filePath);
    stream.on("data", (data) => hash.update(data));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}
function generateDeviceId() {
  return md5((0, import_node_crypto.randomUUID)()).slice(0, 16);
}

// src/config.ts
var import_node_os = require("os");
var import_node_path = require("path");
var DEFAULT_DOWNLOAD_DIR = (0, import_node_path.join)((0, import_node_os.homedir)(), ".apkpure", "downloads");
var DEFAULT_CONFIG = {
  mode: "android",
  locale: "en-US",
  timeout: 3e4,
  proxy: ""
};
var MOBILE_CONFIG = {
  // This is the production host selected by AccessConfig in APKPure 3.20.x.
  // `tapi` was used by an older web/API implementation and does not match the
  // Android request signing and routing contract for hyapi.pureapk.com.
  apiBase: "https://hyapi.pureapk.com/v3",
  authKey: "qNKrYmW8SSUqJ73k3P2yfMxRTo3sJTR",
  signSecret: "d33cb23fd17fda8ea38be504929b77ef",
  userAgent: "Dalvik/2.1.0 (Linux; U; Android 13; redroid13_x86_64 Build/TQ3A.230805.001.S1); APKPure/3.20.7901 (Aegon)",
  userAgentWebView: "Mozilla/5.0 (Linux; Android 13; redroid13_x86_64 Build/TQ3A.230805.001.S1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
};
var WEB_BASE_URL = "https://apkpure.com";
var DOWNLOAD_BASE_URL = "https://d.apkpure.com/b/APK";

// src/utils/headers.ts
var cachedHeaders = null;
function env(name, fallback) {
  return process.env[name]?.trim() || fallback;
}
function jsonEnv(name, fallback) {
  const value = process.env[name];
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}
function makeMobileHeaders() {
  if (cachedHeaders) return { ...cachedHeaders };
  const androidId = env("APKPURE_ANDROID_ID", generateDeviceId());
  const uuid = env("APKPURE_UUID", (0, import_node_crypto2.randomUUID)());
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
      screen_width: 720
    },
    host_app_info: {
      build_no: "1276",
      channel: "",
      md5: "",
      pkg_name: "com.apkpure.aegon",
      sdk_ver: "3.20.7901",
      version_code: 3207917,
      version_name: "3.20.7901"
    },
    net_info: {
      carrier_code: 0,
      ipv4: "",
      ipv6: "",
      mac_address: "",
      net_type: 0,
      use_vpn: true,
      wifi_bssid: "",
      wifi_ssid: ""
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
      uuid
    }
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
      street: ""
    }
  };
  const parsedExtraHeaders = jsonEnv("APKPURE_EXTRA_HEADERS", {});
  const extraHeaders = parsedExtraHeaders !== null && typeof parsedExtraHeaders === "object" && !Array.isArray(parsedExtraHeaders) ? parsedExtraHeaders : {};
  cachedHeaders = {
    "User-Agent": MOBILE_CONFIG.userAgent,
    "User-Agent-WebView": MOBILE_CONFIG.userAgentWebView ?? "",
    "Ual-Access-Businessid": "projecta",
    "Ual-Access-ProjectA": JSON.stringify(projectA),
    "Ual-Access-ExtInfo": JSON.stringify(extInfo),
    "Ual-Access-Sequence": env("APKPURE_ACCESS_SEQUENCE", (0, import_node_crypto2.randomUUID)()),
    "Ual-Access-Signature": "",
    "Ual-Access-Nonce": "0",
    "Ual-Access-Timestamp": "0",
    "Accept-Encoding": "gzip",
    ...Object.fromEntries(
      Object.entries(extraHeaders).filter(
        (entry) => typeof entry[1] === "string"
      )
    )
  };
  return { ...cachedHeaders };
}
function makeLegacyMobileHeaders(path = "") {
  const parsedExtraHeaders = jsonEnv("APKPURE_EXTRA_HEADERS", {});
  const extraHeaders = parsedExtraHeaders !== null && typeof parsedExtraHeaders === "object" && !Array.isArray(parsedExtraHeaders) ? Object.fromEntries(
    Object.entries(parsedExtraHeaders).filter(
      (entry) => typeof entry[1] === "string" || Array.isArray(entry[1]) && entry[1].every((item) => typeof item === "string")
    )
  ) : {};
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
    ...googlePlay ? { "X-Gp": googlePlay } : {},
    ...path.includes("comment/detail") ? { "X-Imei": env("APKPURE_IMEI", "") } : {},
    ...extraHeaders
  };
}
function signatureHex(body, timestamp, nonce) {
  const digest = (0, import_node_crypto2.createHash)("md5").update(body).update(timestamp, "utf8").update(MOBILE_CONFIG.signSecret, "utf8").update(nonce, "utf8").digest("hex");
  return BigInt(`0x${digest}`).toString(16);
}
function signBody(headers, body, method = "POST", contentType) {
  const ts = Date.now().toString();
  const nonce = String(Math.floor(1e7 + Math.random() * 9e7));
  const normalizedMethod = method.toUpperCase();
  const payload = body ?? "";
  const signature = normalizedMethod === "GET" ? "" : signatureHex(payload, ts, nonce);
  const result = {
    ...headers,
    "Ual-Access-Signature": signature,
    "Ual-Access-Nonce": nonce,
    "Ual-Access-Timestamp": ts
  };
  if (normalizedMethod !== "GET") {
    result["Content-Type"] = contentType ?? (Buffer.isBuffer(payload) ? "application/octet-stream" : "application/json; charset=utf-8");
  } else {
    delete result["Content-Type"];
  }
  return result;
}

// src/client/mobile-transport.ts
var import_node_child_process = require("child_process");
var import_node_util = require("util");
var import_node_os2 = require("os");
var import_node_path2 = require("path");
var import_node_fs2 = require("fs");
var execFileP = (0, import_node_util.promisify)(import_node_child_process.execFile);
var PYTHON = String.raw`
import base64, io, json, os, sys
from curl_cffi import Curl, CurlInfo, CurlOpt
url = sys.argv[1]
out_file = sys.argv[2]
c = Curl()
c.setopt(CurlOpt.URL, url.encode())
c.setopt(CurlOpt.CUSTOMREQUEST, os.environ.get("APK_METHOD", "GET").encode())
c.setopt(CurlOpt.IMPERSONATE, os.environ.get("APK_IMPERSONATE", "chrome136").encode())
c.setopt(CurlOpt.TIMEOUT, int(os.environ.get("APK_TIMEOUT", "30")))
c.setopt(CurlOpt.ACCEPT_ENCODING, b"")
headers = json.loads(os.environ.get("APK_HEADERS", "{}"))
c.setopt(CurlOpt.HTTPHEADER, [
    f"{k}: {value}".encode()
    for k, values in headers.items()
    for value in (values if isinstance(values, list) else [values])
])
body_b64 = os.environ.get("APK_BODY_B64", "")
if body_b64:
    body = base64.b64decode(body_b64)
    c.setopt(CurlOpt.POSTFIELDS, body)
    try:
        c.setopt(CurlOpt.POSTFIELDSIZE, len(body))
    except Exception:
        pass
resolve = json.loads(os.environ.get("APK_RESOLVE", "[]"))
if resolve:
    c.setopt(CurlOpt.RESOLVE, [x.encode() for x in resolve])
proxy = os.environ.get("APK_PROXY")
if proxy:
    c.setopt(CurlOpt.PROXY, proxy.encode())
buf = io.BytesIO()
res_headers = {}
def on_header(line):
    try:
        text = (line if isinstance(line, bytes) else str(line).encode()).decode("utf-8", "ignore").strip()
    except Exception:
        return 0
    if ":" in text:
        k, v = text.split(":", 1)
        k = k.strip().lower()
        if k and k not in res_headers:
            res_headers[k] = v.strip()
    return 0
try:
    c.setopt(CurlOpt.HEADERFUNCTION, on_header)
except Exception:
    pass
c.setopt(CurlOpt.WRITEFUNCTION, buf.write)
c.perform()
with open(out_file, "wb") as f:
    f.write(buf.getvalue())
print(json.dumps({"status": int(c.getinfo(CurlInfo.RESPONSE_CODE)), "headers": res_headers}))
`;
function resolveEntries(host, ips) {
  return ips.map((ip) => `${host}:443:${ip}`);
}
var TRANSPORT_RETRIES = 2;
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function mobileRequest(url, options = {}) {
  const attempts = TRANSPORT_RETRIES + 1;
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await mobileRequestOnce(url, options);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt === attempts - 1) break;
      await sleep(400 * (attempt + 1) + Math.floor(Math.random() * 300));
    }
  }
  throw lastError ?? new Error("Mobile API request failed");
}
async function mobileRequestViaNode(url, options) {
  const { fetch: fetch3, ProxyAgent: ProxyAgent2 } = await import("undici");
  const body = options.body === void 0 ? void 0 : Buffer.isBuffer(options.body) ? options.body : Buffer.from(options.body, "utf8");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout ?? 3e4);
  try {
    const resp = await fetch3(url, {
      method: (options.method ?? "GET").toUpperCase(),
      headers: options.headers,
      body,
      dispatcher: options.proxy ? new ProxyAgent2(options.proxy) : void 0,
      signal: controller.signal,
      redirect: "follow"
    });
    const headers = {};
    resp.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    return { status: resp.status, headers, body: Buffer.from(await resp.arrayBuffer()) };
  } finally {
    clearTimeout(timer);
  }
}
function isBackendUnavailable(err) {
  const message = err instanceof Error ? err.message : String(err);
  return /ModuleNotFoundError|No module named curl_cffi|ENOENT|spawn python|python3:.*not found|invalid library/i.test(message);
}
async function mobileRequestOnce(url, options = {}) {
  try {
    return await mobileRequestViaCurlCffi(url, options);
  } catch (err) {
    if (!isBackendUnavailable(err)) throw err;
    return mobileRequestViaNode(url, options);
  }
}
async function mobileRequestViaCurlCffi(url, options = {}) {
  const dir = (0, import_node_fs2.mkdtempSync)((0, import_node_path2.join)((0, import_node_os2.tmpdir)(), "apkpure-mobile-"));
  const output = (0, import_node_path2.join)(dir, "response.bin");
  try {
    const body = options.body === void 0 ? void 0 : Buffer.isBuffer(options.body) ? options.body : Buffer.from(options.body, "utf8");
    const env2 = {
      ...process.env,
      APK_HEADERS: JSON.stringify(options.headers ?? {}),
      APK_IMPERSONATE: process.env.APKPURE_IMPERSONATE_TARGET || "chrome136",
      APK_METHOD: (options.method ?? "GET").toUpperCase(),
      APK_TIMEOUT: String(Math.ceil((options.timeout ?? 3e4) / 1e3)),
      APK_RESOLVE: JSON.stringify(options.resolve ?? []),
      APK_BODY_B64: body?.toString("base64") ?? "",
      ...options.proxy ? { APK_PROXY: options.proxy } : {}
    };
    const { stdout } = await execFileP("python3", ["-c", PYTHON, url, output], {
      env: env2,
      timeout: (options.timeout ?? 3e4) + 5e3,
      maxBuffer: 1024 * 1024
    });
    const meta = JSON.parse(stdout.trim());
    return {
      status: meta.status,
      headers: meta.headers ?? {},
      body: (0, import_node_fs2.readFileSync)(output)
    };
  } catch (err) {
    const e = err;
    const detail = e.stderr?.toString().trim().split(/\r?\n/).pop() || e.message || "unknown error";
    throw new Error(`Mobile API request failed: ${detail}`);
  } finally {
    (0, import_node_fs2.rmSync)(dir, { recursive: true, force: true });
  }
}

// src/utils/resolve.ts
var import_undici = require("undici");
var DOH_HOST = "1.1.1.1";
async function resolveViaDoh(host, timeout = 8e3) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const url = `https://${DOH_HOST}/dns-query?type=A&name=${encodeURIComponent(host)}`;
    const resp = await (0, import_undici.fetch)(url, {
      headers: { Accept: "application/dns-json" },
      signal: controller.signal
    });
    if (!resp.ok) return [];
    const json = await resp.json();
    return (json.Answer ?? []).filter((a) => a.type === 1 && /^\d+\.\d+\.\d+\.\d+$/.test(a.data)).map((a) => a.data);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

// src/utils/protobuf.ts
function asBigInt(value) {
  return typeof value === "bigint" ? value : BigInt(value);
}
function encodeVarint(value) {
  let remaining = asBigInt(value);
  if (remaining < 0n) remaining = BigInt.asUintN(64, remaining);
  const output = [];
  do {
    let byte = Number(remaining & 0x7fn);
    remaining >>= 7n;
    if (remaining) byte |= 128;
    output.push(byte);
  } while (remaining);
  return Buffer.from(output);
}
function fieldKey(number, wireType) {
  return encodeVarint(BigInt(number) << 3n | BigInt(wireType));
}
function stringField(number, value) {
  const bytes = Buffer.from(value, "utf8");
  return Buffer.concat([fieldKey(number, 2), encodeVarint(bytes.length), bytes]);
}
function varintField(number, value) {
  return Buffer.concat([fieldKey(number, 0), encodeVarint(value)]);
}
function boolField(number, value) {
  return varintField(number, value ? 1 : 0);
}
function encodeGetAppDetailRequest(request) {
  const fields = [stringField(1, request.packageName)];
  if (request.page) fields.push(stringField(2, request.page));
  for (const packageName of request.filterPackageNames ?? []) {
    fields.push(stringField(3, packageName));
  }
  if (request.ad !== void 0) fields.push(boolField(5, request.ad));
  if (request.adSourceType !== void 0) {
    fields.push(varintField(6, request.adSourceType));
  }
  if (request.hasInstalledVersionCode !== void 0) {
    fields.push(varintField(7, request.hasInstalledVersionCode));
  }
  if (request.action) fields.push(stringField(8, request.action));
  if (request.arg) fields.push(stringField(9, request.arg));
  return Buffer.concat(fields);
}
function encodeBatchGetAppDetailRequest(packageNames) {
  return Buffer.concat(packageNames.map((packageName) => stringField(1, packageName)));
}
function encodePullUpgradeConfigRequest(request = {}) {
  const fields = [];
  if (request.data !== void 0 && request.data !== 0) {
    if (!Number.isInteger(request.data) || request.data < 0 || request.data > 4) {
      throw new Error("pull_upgrade_config.data must be an integer from 0 through 4");
    }
    fields.push(varintField(1, request.data));
  }
  if (request.md5) fields.push(stringField(2, request.md5));
  return Buffer.concat(fields);
}
function readVarint(bytes, start) {
  let value = 0n;
  let shift = 0n;
  let index = start;
  while (index < bytes.length) {
    const byte = bytes[index++];
    value |= BigInt(byte & 127) << shift;
    if ((byte & 128) === 0) return { value, next: index };
    shift += 7n;
    if (shift > 70n) throw new Error("Invalid protobuf varint");
  }
  throw new Error("Truncated protobuf varint");
}
function readProtoFields(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const fields = [];
  let index = 0;
  while (index < bytes.length) {
    const key = readVarint(bytes, index);
    index = key.next;
    const number = Number(key.value >> 3n);
    const wireType = Number(key.value & 7n);
    if (!number) throw new Error("Invalid protobuf field number");
    if (wireType === 0) {
      const value = readVarint(bytes, index);
      index = value.next;
      fields.push({ number, wireType, value: value.value });
    } else if (wireType === 1) {
      if (index + 8 > bytes.length) throw new Error("Truncated protobuf fixed64");
      fields.push({ number, wireType, value: Buffer.from(bytes.slice(index, index + 8)) });
      index += 8;
    } else if (wireType === 2) {
      const length = readVarint(bytes, index);
      index = length.next;
      const end = index + Number(length.value);
      if (!Number.isSafeInteger(end) || end > bytes.length) {
        throw new Error("Truncated protobuf bytes field");
      }
      fields.push({ number, wireType, value: Buffer.from(bytes.slice(index, end)) });
      index = end;
    } else if (wireType === 5) {
      if (index + 4 > bytes.length) throw new Error("Truncated protobuf fixed32");
      fields.push({ number, wireType, value: Buffer.from(bytes.slice(index, index + 4)) });
      index += 4;
    } else {
      throw new Error(`Unsupported protobuf wire type ${wireType}`);
    }
  }
  return fields;
}
function bytesToString(value) {
  return Buffer.isBuffer(value) ? value.toString("utf8") : void 0;
}
function first(fields, number) {
  return fields.find((field) => field.number === number);
}
function all(fields, number) {
  return fields.filter((field) => field.number === number);
}
function stringValue(fields, number) {
  const field = first(fields, number);
  return field ? bytesToString(field.value) : void 0;
}
function stringValues(fields, number) {
  return all(fields, number).map((field) => bytesToString(field.value)).filter((value) => value !== void 0);
}
function numberValue(fields, number) {
  const field = first(fields, number);
  if (!field) return void 0;
  if (field.wireType === 0 && typeof field.value === "bigint") {
    const value = Number(field.value);
    return Number.isSafeInteger(value) ? value : void 0;
  }
  if (field.wireType === 1 && Buffer.isBuffer(field.value)) {
    return field.value.readDoubleLE(0);
  }
  if (field.wireType === 5 && Buffer.isBuffer(field.value)) {
    return field.value.readFloatLE(0);
  }
  return void 0;
}
function booleanValue(fields, number) {
  const value = numberValue(fields, number);
  return value === void 0 ? void 0 : value !== 0;
}
function imageInfo(input) {
  const fields = readProtoFields(input);
  return {
    url: stringValue(fields, 1),
    height: numberValue(fields, 2),
    width: numberValue(fields, 3)
  };
}
function bannerImage(input) {
  const fields = readProtoFields(input);
  const original = first(fields, 2);
  const thumbnail = first(fields, 1);
  const originalUrl = original && Buffer.isBuffer(original.value) ? imageInfo(original.value).url : void 0;
  const thumbnailUrl = thumbnail && Buffer.isBuffer(thumbnail.value) ? imageInfo(thumbnail.value).url : void 0;
  return originalUrl || thumbnailUrl;
}
function assetInfo(input) {
  const fields = readProtoFields(input);
  const asset = {};
  const map = [
    [1, "expiry_date"],
    [2, "name"],
    [3, "sha1"],
    [6, "torrent_url"],
    [8, "type"],
    [9, "url"],
    [10, "url_seed"],
    [14, "cp_type"],
    [15, "cp_url"],
    [16, "cp_package_name"],
    [17, "security_info"],
    [18, "no_security_info"],
    [20, "install_failure_guide_info"],
    [21, "file_sha256"]
  ];
  for (const [number, key] of map) {
    const value = stringValue(fields, number);
    if (value !== void 0) asset[key] = value;
  }
  const size = numberValue(fields, 4);
  if (size !== void 0) asset.size = size;
  const threadCount = numberValue(fields, 5);
  if (threadCount !== void 0) asset.thread_count = threadCount;
  const expireData = numberValue(fields, 12);
  if (expireData !== void 0) asset.expire_data = expireData;
  const firstDownloadAutoOpen = booleanValue(fields, 13);
  if (firstDownloadAutoOpen !== void 0) asset.first_download_auto_open = firstDownloadAutoOpen;
  const isSecurity = booleanValue(fields, 19);
  if (isSecurity !== void 0) asset.is_security = isSecurity;
  const urls = stringValues(fields, 11);
  if (urls.length) asset.urls = urls;
  const trackers = stringValues(fields, 7);
  if (trackers.length) asset.trackers = trackers;
  return asset;
}
function mapEntry(input) {
  const fields = readProtoFields(input);
  return { key: stringValue(fields, 1), value: stringValue(fields, 2) };
}
function decodeAppDetailInfo(input) {
  const fields = readProtoFields(input);
  const detail = {
    title: stringValue(fields, 1) ?? "",
    package_name: stringValue(fields, 4) ?? "",
    version_name: stringValue(fields, 6) ?? ""
  };
  const directVersionCode = stringValue(fields, 5);
  if (directVersionCode !== void 0 && directVersionCode !== "") {
    const value = Number(directVersionCode);
    if (Number.isFinite(value)) detail.version_code = value;
  }
  const stringMap = [
    [3, "icon_url"],
    [9, "description"],
    [10, "description_short"],
    [11, "whatsnew"],
    [13, "developer"],
    [31, "category"],
    [36, "update_date"],
    [87, "real_package_name"],
    [88, "sdk_version"],
    [89, "target_sdk_version"],
    [90, "mod_url"]
  ];
  for (const [number, key] of stringMap) {
    const value = stringValue(fields, number);
    if (value !== void 0) detail[key] = value;
  }
  const asset = first(fields, 24);
  if (asset && Buffer.isBuffer(asset.value)) {
    detail.asset = assetInfo(asset.value);
  }
  const screenshots = all(fields, 25).map((field) => Buffer.isBuffer(field.value) ? bannerImage(field.value) : void 0).filter((value) => Boolean(value));
  if (screenshots.length) detail.screenshots = screenshots;
  const icon = first(fields, 27);
  if (!detail.icon_url && icon && Buffer.isBuffer(icon.value)) {
    detail.icon_url = bannerImage(icon.value);
  }
  if (detail.asset && typeof detail.asset.size === "number") detail.size = detail.asset.size;
  const nativeCode = stringValues(fields, 75);
  if (nativeCode.length) detail.native_code = nativeCode;
  const isApks = booleanValue(fields, 70);
  if (isApks !== void 0) detail.is_a_p_ks = isApks;
  const isFree = booleanValue(fields, 45);
  if (isFree !== void 0) detail.is_free = isFree;
  const sdkVersion = detail.sdk_version || detail.target_sdk_version;
  if (sdkVersion) detail.requires_android = sdkVersion;
  const extras = {};
  for (const field of all(fields, 91)) {
    if (!Buffer.isBuffer(field.value)) continue;
    const entry = mapEntry(field.value);
    if (entry.key !== void 0 && entry.value !== void 0) extras[entry.key] = entry.value;
  }
  if (Object.keys(extras).length) detail.extras = extras;
  return detail;
}
function decodeGetAppDetailResponse(input) {
  const fields = readProtoFields(input);
  const result = {};
  const retcode = numberValue(fields, 1);
  if (retcode !== void 0) result.retcode = retcode;
  const errmsg = stringValue(fields, 2);
  if (errmsg !== void 0) result.errmsg = errmsg;
  const detail = first(fields, 3);
  if (detail && Buffer.isBuffer(detail.value)) result.app_detail = decodeAppDetailInfo(detail.value);
  return result;
}

// src/client/mobile-client.ts
var MOBILE_ACCOUNT_BASE = "https://api.pureapk.com/m/v3";
var pinnedIpCursor = 0;
var MOBILE_UPDATE_CONFIG_URL = "https://api.pureapk.com/pure-api/config/auto_update";
var MOBILE_TRACKING_URL = "https://t.apkpure.net/api/tracking?type=android";
var MOBILE_ANDROID_ROUTES = [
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
  ["get_topic_app_banner_list", "GET", "getTopicAppBannerList"]
].map(([command, method, methodName]) => ({ command, method, methodName }));
var MOBILE_LEGACY_ROUTES = [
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
  ["user/get_fans", "GET", "legacyUserGetFans"]
].map(([path, method, methodName]) => ({ path, method, methodName }));
var MOBILE_ACCOUNT_ROUTES = MOBILE_LEGACY_ROUTES;
var MOBILE_VERSION_CODE = 3207917;
function queryString(query) {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value2] of Object.entries(query)) {
    if (value2 === void 0 || value2 === null) continue;
    params.set(key, String(value2));
  }
  const value = params.toString();
  return value ? `?${value}` : "";
}
function asBodyBuffer(body) {
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (typeof body === "string") return body;
  return JSON.stringify(body ?? {});
}
function quoteMultipart(value) {
  return value.replace(/["\r\n]/g, "_");
}
function encodeMultipart(parts) {
  const boundary = `----APKPureSDK${(0, import_node_crypto3.randomUUID)().replace(/-/g, "")}`;
  const chunks = [];
  for (const part of parts) {
    const disposition = `Content-Disposition: form-data; name="${quoteMultipart(part.name)}"` + (part.filename === void 0 ? "" : `; filename="${quoteMultipart(part.filename)}"`);
    chunks.push(Buffer.from(`--${boundary}\r
${disposition}\r
`, "utf8"));
    if (part.contentType) chunks.push(Buffer.from(`Content-Type: ${part.contentType}\r
`, "utf8"));
    chunks.push(Buffer.from("\r\n", "utf8"));
    chunks.push(typeof part.data === "string" ? Buffer.from(part.data, "utf8") : Buffer.from(part.data));
    chunks.push(Buffer.from("\r\n", "utf8"));
  }
  chunks.push(Buffer.from(`--${boundary}--\r
`, "utf8"));
  return {
    body: Buffer.concat(chunks),
    contentType: `multipart/form-data; boundary=${boundary}`
  };
}
function trimJson(text) {
  return text.replace(/^\uFEFF/, "").trim();
}
function inferProtocol(options) {
  if (options.protocol) return options.protocol;
  const base = (options.baseUrl ?? MOBILE_CONFIG.apiBase).replace(/\/$/, "");
  return base === MOBILE_ACCOUNT_BASE ? "server-protobuf" : "client-channel";
}
function routeMethod(command, protocol, body, hasMultipart = false) {
  const path = command.replace(/^\/+/, "");
  if (protocol === "server-protobuf") {
    return MOBILE_LEGACY_ROUTES.find((route) => route.path === path)?.method ?? (body === void 0 && !hasMultipart ? "GET" : "POST");
  }
  if (protocol === "plain") return body === void 0 && !hasMultipart ? "GET" : "POST";
  return MOBILE_ANDROID_ROUTES.find((route) => route.command === path)?.method ?? "POST";
}
function stringHeaders(headers) {
  return Object.fromEntries(
    Object.entries(headers).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.join(", ") : value
    ])
  );
}
var MobileClient = class {
  headers;
  timeout;
  proxy;
  locale;
  /** Status/headers of the most recent transport response, for contract probes. */
  lastResponseStatus;
  lastResponseHeaders;
  constructor(config) {
    this.headers = makeMobileHeaders();
    this.timeout = config?.timeout ?? DEFAULT_CONFIG.timeout;
    this.proxy = config?.proxy ?? DEFAULT_CONFIG.proxy;
    this.locale = config?.locale ?? DEFAULT_CONFIG.locale;
  }
  buildUrl(command, options) {
    const base = (options.baseUrl ?? MOBILE_CONFIG.apiBase).replace(/\/$/, "");
    const path = command.replace(/^\//, "");
    return `${base}/${path}${queryString(options.query)}`;
  }
  async resolveFor(url) {
    const configured = (process.env.APKPURE_MOBILE_RESOLVE ?? "").split(",").map((value) => value.trim()).filter(Boolean);
    const host = new URL(url).hostname;
    const ips = configured.length ? configured : await resolveViaDoh(host);
    if (!ips.length) return [];
    const entries = resolveEntries(host, ips);
    const offset = pinnedIpCursor++ % ips.length;
    const rotated = [...entries.slice(offset), ...entries.slice(0, offset)];
    return rotated;
  }
  async requestRawWithUrl(url, options = {}) {
    const protocol = inferProtocol(options);
    const method = (options.method ?? routeMethod("", protocol, options.body, Boolean(options.multipart))).toUpperCase();
    const hasBody = method !== "GET";
    if (options.multipart && !hasBody) {
      throw new Error("Multipart requests must use an HTTP method with a request body");
    }
    const multipart = options.multipart ? encodeMultipart(options.multipart) : void 0;
    const body = hasBody ? multipart?.body ?? asBodyBuffer(options.body) : void 0;
    const baseHeaders = protocol === "server-protobuf" ? makeLegacyMobileHeaders(new URL(url).pathname) : protocol === "client-channel" ? { ...this.headers } : {};
    const mergedHeaders = { ...baseHeaders, ...options.headers ?? {} };
    let signed;
    if (protocol === "client-channel") {
      signed = signBody(
        stringHeaders(mergedHeaders),
        body,
        method,
        options.contentType ?? multipart?.contentType
      );
    } else {
      signed = {
        ...mergedHeaders,
        ...method === "GET" ? {} : {
          "Content-Type": options.contentType ?? multipart?.contentType ?? (Buffer.isBuffer(body) ? "application/octet-stream" : "application/json; charset=utf-8")
        }
      };
    }
    if (method === "GET") delete signed["Content-Type"];
    const resolve = await this.resolveFor(url);
    const response = await mobileRequest(url, {
      method,
      body,
      headers: {
        ...signed,
        Accept: options.responseType === "buffer" ? "application/octet-stream, application/json" : "application/json, application/octet-stream"
      },
      timeout: this.timeout,
      proxy: this.proxy,
      resolve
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
  async requestRaw(command, options = {}) {
    const protocol = inferProtocol(options);
    const method = options.method ?? routeMethod(command, protocol, options.body, Boolean(options.multipart));
    const requestOptions = { ...options, protocol, method };
    return this.requestRawWithUrl(this.buildUrl(command, requestOptions), requestOptions);
  }
  /** Make a request against an arbitrary Android auxiliary endpoint. */
  async requestUrlRaw(url, options = {}) {
    const protocol = options.protocol ?? "plain";
    const method = options.method ?? routeMethod("", protocol, options.body, Boolean(options.multipart));
    return this.requestRawWithUrl(url, { ...options, protocol, method });
  }
  /** Make an arbitrary auxiliary request and decode its JSON response. */
  async requestUrl(url, options = {}) {
    const body = await this.requestUrlRaw(url, options);
    if (options.responseType === "buffer") return body;
    const text = trimJson(body.toString("utf8"));
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`Mobile API returned a non-JSON response for ${url}`);
    }
  }
  /** Raw arbitrary-url entry point for dynamic upload/download endpoints. */
  async legacyRawUrl(url, options = {}) {
    return this.requestUrlRaw(url, {
      ...options,
      protocol: options.protocol ?? "server-protobuf",
      responseType: "buffer"
    });
  }
  /** Make a named Android API request and decode its JSON response. */
  async call(command, options = {}) {
    const body = await this.requestRaw(command, options);
    if (options.responseType === "buffer") return body;
    const text = trimJson(body.toString("utf8"));
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`Mobile API returned a non-JSON response for ${command}`);
    }
  }
  /** Make a request against api.pureapk.com/m/v3 (protobuf or JSON routes). */
  async apiCall(command, options = {}) {
    return this.legacyCall(command, options);
  }
  /** Make a decoded request against the APK's older /m/v3 protocol. */
  async legacyCall(path, options = {}) {
    const query = { hl: this.locale, ...options.query ?? {} };
    const method = options.method ?? routeMethod(path, "server-protobuf", options.body);
    return this.call(path, {
      ...options,
      baseUrl: MOBILE_ACCOUNT_BASE,
      protocol: "server-protobuf",
      method,
      query
    });
  }
  /** Make a raw request against the APK's older /m/v3 protocol. */
  async legacyRaw(path, options = {}) {
    const query = { hl: this.locale, ...options.query ?? {} };
    const method = options.method ?? routeMethod(path, "server-protobuf", options.body);
    return this.requestRaw(path, {
      ...options,
      baseUrl: MOBILE_ACCOUNT_BASE,
      protocol: "server-protobuf",
      method,
      query,
      responseType: "buffer"
    });
  }
  /** Make a multipart POST using the APK's ServerProtoBufV33 envelope. */
  async legacyMultipart(path, parts, options = {}) {
    const query = { hl: this.locale, ...options.query ?? {} };
    return this.requestRaw(path, {
      ...options,
      baseUrl: MOBILE_ACCOUNT_BASE,
      protocol: "server-protobuf",
      method: "POST",
      query,
      multipart: [...parts],
      responseType: "buffer"
    });
  }
  /** Decode a multipart response when it is JSON; keep Buffer available via legacyMultipart. */
  async legacyMultipartCall(path, parts, options = {}) {
    const body = await this.legacyMultipart(path, parts, options);
    const text = trimJson(body.toString("utf8"));
    if (!text) return {};
    try {
      return JSON.parse(text);
    } catch {
      return body;
    }
  }
  /** Old AegonUpdate endpoint: GET ?project=<name>[\u005f_beta]&isBeta=<bool>. */
  async autoUpdateConfig(options = {}) {
    const url = new URL(MOBILE_UPDATE_CONFIG_URL);
    const project = options.project ?? "aegon";
    url.searchParams.set("project", options.beta ? `${project}_beta` : project);
    url.searchParams.set("isBeta", String(Boolean(options.beta)));
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== void 0 && value !== null) url.searchParams.set(key, String(value));
    }
    return this.requestUrl(url.toString(), {
      method: "GET",
      protocol: "plain",
      responseType: options.responseType,
      headers: {
        "User-Agent": this.headers["User-Agent"],
        "Accept-Language": this.locale,
        ...options.headers ?? {}
      }
    });
  }
  /** Report a download/recommendation event through TrackingReportApi2. */
  async reportDownloadEvent(event, params = {}, endpoint = MOBILE_TRACKING_URL) {
    const url = new URL(endpoint);
    const set = (key, value) => {
      if (value !== void 0 && value !== null && value !== "") url.searchParams.set(key, String(value));
    };
    const flag = (value) => {
      if (value === void 0 || value === null || value === "") return void 0;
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
    const extInfo = {};
    for (const key of [
      "model_type",
      "position",
      "small_position",
      "scene",
      "module_name",
      "version_code",
      "version_name",
      "installer",
      "install_time",
      "is_android_data_exists"
    ]) {
      if (params[key] !== void 0) extInfo[key] = params[key];
    }
    if (Object.keys(extInfo).length) set("ext_info", JSON.stringify(extInfo));
    return this.requestUrl(url.toString(), {
      method: "GET",
      protocol: "plain",
      headers: {
        "Accept-Language": `${this.locale};q=0.9`,
        "User-Agent": this.headers["User-Agent"]
      }
    });
  }
  get(command, query = {}) {
    return this.call(command, { method: "GET", query });
  }
  post(command, body = {}) {
    return this.call(command, { method: "POST", body });
  }
  legacyGet(path, query = {}) {
    return this.legacyCall(path, { method: "GET", query });
  }
  legacyPost(path, body = {}) {
    return this.legacyCall(path, { method: "POST", body });
  }
  async search(query, page = 1) {
    return this.get("search_query_new", {
      hl: this.locale,
      key: query,
      searchInputKey: query,
      sug_pkgnames_str: "",
      searchType: "active_search",
      page
    });
  }
  async searchQueryNew(query, page = 1) {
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
  async getDetail(packageName, options = {}) {
    if (!options.binary) {
      return this.get("get_app_detail", {
        package_name: packageName,
        hl: this.locale
      });
    }
    return this.getDetailBinary(packageName);
  }
  /** Send the Nano/Proto GetAppDetail request and decode the binary reply. */
  async getDetailBinary(packageName) {
    const payload = encodeGetAppDetailRequest({ packageName });
    const raw = await this.requestRaw("get_app_detail", {
      method: "POST",
      body: payload,
      responseType: "buffer",
      contentType: "application/octet-stream"
    });
    const text = trimJson(raw.toString("utf8"));
    if (text.startsWith("{") || text.startsWith("[")) {
      try {
        return JSON.parse(text);
      } catch {
      }
    }
    return decodeGetAppDetailResponse(raw);
  }
  async getAppDetail(packageName) {
    return this.getDetail(packageName);
  }
  async getAppDetailRaw(packageName) {
    return this.requestRaw("get_app_detail", {
      method: "POST",
      body: encodeGetAppDetailRequest({ packageName }),
      responseType: "buffer",
      contentType: "application/octet-stream"
    });
  }
  async batchGetAppDetailRaw(packageNames) {
    return this.batchGetAppDetail(packageNames);
  }
  async batchGetAppDetail(packageNamesOrPayload) {
    const body = Array.isArray(packageNamesOrPayload) ? encodeBatchGetAppDetailRequest(packageNamesOrPayload) : packageNamesOrPayload;
    return this.requestRaw("batch_get_app_detail", {
      method: "POST",
      body,
      responseType: "buffer",
      contentType: "application/octet-stream"
    });
  }
  async getVersionHistory(packageName) {
    return this.get("get_app_his_version", {
      package_name: packageName,
      hl: this.locale
    });
  }
  async getAppHisVersion(packageName) {
    return this.getVersionHistory(packageName);
  }
  // CMS routes selected by RequestConfigUrlType/CmsApiRequestUtils2.
  async getMarketRank(page = 1, country, categoryId) {
    return this.get("get_market_rank", { page_no: page, page_size: 5, country, category_id: categoryId });
  }
  async getTopics(topicId = "", page = 1, defaultOrder, order) {
    return this.get("get_topics", { page_no: page, page_size: 10, topic_id: topicId, default_order: defaultOrder, order });
  }
  async getTopDeveloperList(page = 1) {
    return this.get("get_top_developer_list", { page_no: page, page_size: 10 });
  }
  async getAppDeveloper(developerId, page = 1) {
    return this.get("get_app_developer", { page_no: page, page_size: 10, developer_id: developerId });
  }
  async getTopicList(page = 1) {
    return this.get("get_topic_list", { page_no: page, page_size: 10 });
  }
  async getTop(page = 1) {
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
  async getTrending(page = 1, pageSize = 10) {
    return this.get("get_top", { page_no: page, page_size: pageSize });
  }
  async getMarketCategory() {
    return this.get("get_market_category", { blank: 1, hl: this.locale });
  }
  async getAppCategory(categoryId, page = 1) {
    return this.get("get_app_category", { category_id: categoryId, page_no: page, page_size: 10 });
  }
  async getAppSimilar(packageName, page = 1) {
    return this.get("get_app_similar", { package_name: packageName, page_no: page, page_size: 10 });
  }
  async getAppListAboutTag(tagName, page = 1) {
    return this.get("get_app_list_about_tag", { tagName, page_no: page, page_size: 10 });
  }
  async searchUser(query, page = 1) {
    return this.get("search_user", { key: query, column: "user", page });
  }
  async getTopicAppBannerList(topicId, page = 1) {
    return this.get("get_topic_app_banner_list", { topic_id: topicId, page_no: page, page_size: 10 });
  }
  async topicVideo(topicId, page = 1) {
    return this.get("topic_video", { topic_id: topicId, page_no: page, page_size: 10 });
  }
  async gameVideo(packageName, page = 1) {
    return this.get("game_video", { packageName, page_no: page, page_size: 10 });
  }
  async otherAlsoSearch(packageName) {
    return this.get("other_also_search", { source: "more", package_name: packageName });
  }
  async getAppRecommend(packageName, page = 1, method = "GET") {
    if (method === "GET") {
      return this.get("get_app_recommend", {
        query_source: "detail",
        package_name: packageName,
        page_no: page,
        page_size: 10
      });
    }
    return this.post("get_app_recommend", {
      query_source: "detail",
      package_name: packageName,
      page_no: page,
      page_size: 10
    });
  }
  async getSmartCard(packageName) {
    return this.get("get_smart_card", { source: "smart_card", package_name: packageName });
  }
  async getThirdTab(page = 1, hasLoadingCount = 0) {
    return this.post("get_third_tab", { page_no: page, page_size: 10, has_loading_count: hasLoadingCount });
  }
  async getModCard(page = 1, pageSize = 10) {
    return this.get("get_mod_card", { page_no: page, page_size: pageSize });
  }
  async getHomepageCustomNew(page = 1, hasLoadingCount = 0, sdkAdsStr) {
    return this.get("get_homepage_custom_new", {
      page_no: page,
      page_size: 10,
      has_loading_count: hasLoadingCount,
      sdk_ads_str: sdkAdsStr
    });
  }
  async getMarketCustomNew(body = {}, method = "POST") {
    if (method === "GET") return this.get("get_market_custom_new");
    return this.post("get_market_custom_new", body);
  }
  // Additional CMS/feature commands exposed by ClientChannel4.  These
  // wrappers deliberately accept the native request object or bytes so the
  // caller can supply the APK's protobuf/Nano payload where one is required.
  async batchGetGameInfo(query = {}) {
    return this.get("batch_get_game_info", query);
  }
  async getAppEvents(body = {}) {
    return this.post("get_app_events", body);
  }
  async getAppRelate(body = {}) {
    return this.post("get_app_relate", body);
  }
  async getBanner(body = {}) {
    return this.post("get_banner", body);
  }
  async getAllModuleData(body = {}) {
    return this.post("get_all_module_data", body);
  }
  async getCfg(body = {}) {
    return this.post("get_cfg", body);
  }
  async getCleanAd(body = {}) {
    return this.post("get_clean_ad", body);
  }
  async getMeRcm(body = {}) {
    return this.post("get_me_rcm", body);
  }
  async getOpenWindow(body = {}) {
    return this.post("get_open_window", body);
  }
  async getPageAdPopup(body = {}) {
    return this.post("get_page_ad_popup", body);
  }
  async getRecommendInstallApps(body = {}) {
    return this.post("get_recommend_install_apps", body);
  }
  async getSearchNoresultRecommendApp(body = {}) {
    return this.post("get_search_noresult_recommend_app", body);
  }
  async getTaskList(body = {}) {
    return this.post("get_task_list", body);
  }
  async getToolDisplayConfig(body = {}) {
    return this.post("get_tool_display_config", body);
  }
  async getUpcomingCard(body = {}) {
    return this.post("get_upcoming_card", body);
  }
  async getUpdatePageAd(body = {}) {
    return this.post("get_update_page_ad", body);
  }
  // Direct /v3 commands observed in the Android startup, search and booster flows.
  async acommunityBoost(body = {}) {
    return this.post("acommunity_boost", body);
  }
  async acommunityGameBoostHeartBeat(body = {}) {
    return this.post("acommunity_game_boost_heart_beat", body);
  }
  async addInstalledApk(body = {}) {
    return this.post("add_installed_apk", body);
  }
  async aigcCreateTask(body = {}) {
    return this.post("aigc_create_task", body);
  }
  async aigcDelMyWork(body = {}) {
    return this.post("aigc_del_my_work", body);
  }
  async aigcDelRole(body = {}) {
    return this.post("aigc_del_role", body);
  }
  async aigcReportPopup(body = {}) {
    return this.post("aigc_report_popup", body);
  }
  async aigcTemplateList(body = {}) {
    return this.post("aigc_template_list", body);
  }
  async aigcUpdateRole(body = {}) {
    return this.post("aigc_update_role", body);
  }
  async appManageRecommend(body = {}) {
    return this.post("app_manage_recommend", body);
  }
  async bindGameAccount(body = {}) {
    return this.post("bind_game_account", body);
  }
  async cancelReceiveKol(body = {}) {
    return this.post("cancel_receive_kol", body);
  }
  async chatRobotChat(body = {}) {
    return this.post("chat_robot_chat", body);
  }
  async delInstalledApk(body = {}) {
    return this.post("del_installed_apk", body);
  }
  async dislikeQueueGame(query = {}) {
    return this.get("dislike_queue_game", query);
  }
  async eventUpload(body = {}) {
    return this.post("event_upload", body);
  }
  async eventUploadV2(body = {}) {
    return this.post("event_upload_v2", body);
  }
  async exitPopupRecommend(body = {}) {
    return this.post("exit_popup_recommend", body);
  }
  async openScreen(body = {}) {
    return this.post("open_screen", body);
  }
  async getUserExpInfo(body = {}) {
    return this.post("get_user_exp_info", body);
  }
  async getRainbowConfig(body = {}) {
    return this.post("get_rainbow_config", body);
  }
  async getThirdActiveTab(body = {}) {
    return this.post("get_third_active_tab", body);
  }
  async getAppUpdate(body = {}) {
    return this.post("get_app_update", body);
  }
  async projectaPendant(body = {}) {
    return this.post("projecta_pendant", body);
  }
  async getCountryInfo(body = {}) {
    return this.post("get_country_info", body);
  }
  async pullUpgradeConfigV2(body = {}) {
    return this.post("pull_upgrade_config_v2", body);
  }
  async getTelegramEnterCard(body = {}) {
    return this.post("get_telegram_enter_card", body);
  }
  async getGamePopup(body = {}) {
    return this.post("get_game_popup", body);
  }
  async getAllTabs(body = {}) {
    return this.post("get_all_tabs", body);
  }
  async getBannerSlotCountry(query = {}) {
    return this.get("get_banner_slot_country", query);
  }
  async getExpInfo(body = {}) {
    return this.post("get_exp_info", body);
  }
  async getVlPage(body = {}) {
    return this.post("get_vl_page", body);
  }
  async acommunityGetBoostGameList(body = {}) {
    return this.post("acommunity_get_boost_game_list", body);
  }
  async getBoostGameList(body = {}) {
    return this.post("get_boost_game_list", body);
  }
  async getMarketAdIcon(body = {}) {
    return this.post("get_market_ad_icon", body);
  }
  async searchHint(body = {}) {
    return this.post("search_hint", body);
  }
  async userGuidance(body = {}) {
    return this.post("user_guidance", body);
  }
  async getReddotConfig(body = {}) {
    return this.post("get_reddot_config", body);
  }
  async chatRobotPendant(body = {}) {
    return this.post("chat_robot_pendant", body);
  }
  async getCleanLimit(body = {}) {
    return this.post("get_clean_limit", body);
  }
  async getWelfareEnterInfo(body = {}) {
    return this.post("get_welfare_enter_info", body);
  }
  async pushSvrTokenQimeiSub(body = {}) {
    return this.post("push_svr_token_qimei_sub", body);
  }
  async pullUpgradeStyle(body = {}) {
    return this.post("pull_upgrade_style", body);
  }
  async pullUpgradeConfig(body = {}, md52) {
    const payload = typeof body === "number" ? encodePullUpgradeConfigRequest({ data: body, md5: md52 }) : body;
    return this.post("pull_upgrade_config", payload);
  }
  async pullUpgradeConfigRaw(data = 2, md52) {
    return this.requestRaw("pull_upgrade_config", {
      method: "POST",
      body: encodePullUpgradeConfigRequest({ data, md5: md52 }),
      responseType: "buffer",
      contentType: "application/octet-stream"
    });
  }
  async pullQueueAllLabels(body = {}) {
    return this.post("pull_queue_all_labels", body);
  }
  async pullQueueEntrance(body = {}) {
    return this.post("pull_queue_entrance", body);
  }
  async pullQueueGames(query = {}) {
    return this.get("pull_queue_games", query);
  }
  async pushSvrPullInfo(body = {}) {
    return this.post("push_svr_pull_info", body);
  }
  async receiveKol(body = {}) {
    return this.post("receive_kol", body);
  }
  async report(body = {}) {
    return this.post("report", body);
  }
  async reportClean(body = {}) {
    return this.post("report_clean", body);
  }
  async selectQueueLabels(body = {}) {
    return this.post("select_queue_labels", body);
  }
  async sendEmail2Developer(body = {}) {
    return this.post("send_email_2_developer", body);
  }
  async syncDownloadHistory(body = {}) {
    return this.post("sync_download_history", body);
  }
  async trigger(body = {}) {
    return this.post("trigger", body);
  }
  async triggerCrawlerTask(body = {}) {
    return this.post("trigger_crawler_task", body);
  }
  async youMayAlsoLike(body = {}) {
    return this.post("you_may_also_like", body);
  }
  async iusGetUpdate(body = {}) {
    return this.post("ius_get_update", body);
  }
  async iusReportUpdate(body = {}) {
    return this.post("ius_report_update", body);
  }
  async multiAddInstalledApk(body = {}) {
    return this.post("multi_add_installed_apk", body);
  }
  async onlineInstalledPage(body = {}) {
    return this.post("online_installed_page", body);
  }
  async getApkAutoOpenCfg(query = {}) {
    return this.get("get_apk_auto_open_cfg", query);
  }
  async getGameBoosterTip(body = {}) {
    return this.post("get_game_booster_tip", body);
  }
  async checkNeedReport(body = {}) {
    return this.post("check_need_report", body);
  }
  async getSearchHotWords(body = {}) {
    return this.post("get_search_hot_words", body);
  }
  async hotSearch24HourNew(body = {}) {
    return this.post("hot_search_24_hour_new", body);
  }
  async suggestion(body = {}) {
    return this.post("suggestion", body);
  }
  // api.pureapk.com/m/v3 routes used by the account/config side of the APK.
  // The short names below are kept for compatibility with the first mobile
  // client release; the `legacy*` methods expose the complete APK route set.
  async baseAsync(body = Buffer.alloc(0)) {
    return this.legacyRaw("config/base_async", {
      method: "POST",
      body,
      contentType: "application/octet-stream"
    });
  }
  async userInfo(query = {}) {
    return this.legacyUserInfo(query);
  }
  async releaseAppDialog(query = {}) {
    return this.legacyAppReleaseAppDialog(query);
  }
  async appManagerSourceConfig(body = {}) {
    return this.legacyAppManagerSourceConfig(body);
  }
  async notifyToken(body = Buffer.alloc(0)) {
    return this.legacyRaw("user/notify_token", {
      method: "POST",
      body,
      contentType: "application/octet-stream"
    });
  }
  async hotHashtags(query = {}) {
    return this.legacyCmsHotHashtags(query);
  }
  async legacyAppManagerSourceConfig(body = {}) {
    return this.legacyPost("app/app_manager_source_config", body);
  }
  async legacyAppDetail(query = {}) {
    return this.legacyGet("app/detail", query);
  }
  async legacyAppEditTag(body = {}) {
    return this.legacyPost("app/edit_app_tag", body);
  }
  async legacyAppGetFollowed(query = {}) {
    return this.legacyGet("app/get_followed", query);
  }
  async legacyAppGetMyTag(query = {}) {
    return this.legacyGet("app/get_my_tag", query);
  }
  async legacyAppMultiplePreRegister(body = {}) {
    return this.legacyPost("app/multiple_pre_register", body);
  }
  async legacyAppPreRegister(body = {}) {
    return this.legacyPost("app/pre_register", body);
  }
  async legacyAppPreRegisterHistory(query = {}) {
    return this.legacyGet("app/pre_register_history", query);
  }
  async legacyAppReleaseAppDialog(query = {}) {
    return this.legacyGet("app/release_app_dialog", { dialog_v: "v2", ...query });
  }
  async legacyAppRequestUpdate(body = {}) {
    return this.legacyPost("app/request_update", body);
  }
  async legacyAppTagAutoComplete(query = {}) {
    return this.legacyGet("app/tag_auto_complete", query);
  }
  async legacyAppUpdate(body = {}) {
    return this.legacyPost("app/update", body);
  }
  async legacyCaptcha(query = {}) {
    return this.legacyGet("captcha", query);
  }
  async legacyCheckUpdate(query = {}) {
    return this.legacyGet("check_update", query);
  }
  async legacyCmsAiHeadline(query = {}) {
    return this.legacyGet("cms/ai_headline", query);
  }
  async legacyCmsHotHashtags(query = {}) {
    return this.legacyGet("cms/hot_hashtags", { type: "search_hot_hashtag_box", ...query });
  }
  async legacyCmsInit(query = {}) {
    return this.legacyGet("cms/init", query);
  }
  async legacyCmsNotify(query = {}) {
    return this.legacyGet("cms/notify", query);
  }
  async legacyCmsOpenConfig(query = {}) {
    return this.legacyGet("cms/open_config", query);
  }
  async legacyCmsSearchHashtag(query = {}) {
    return this.legacyGet("cms/search_hashtag", query);
  }
  async legacyCmsSearchUser(query = {}) {
    return this.legacyGet("cms/search_user", query);
  }
  async legacyCmsGetThirdTab(query = {}) {
    return this.legacyGet("cms/get_third_tab", query);
  }
  async legacyCmsTopic(query = {}) {
    return this.legacyGet("cms/topic", query);
  }
  async legacyCommentCancelCollectApp(body = {}) {
    return this.legacyPost("comment/cancel_collect_app", body);
  }
  async legacyCommentCancelCollectComment(body = {}) {
    return this.legacyPost("comment/cancel_collect_comment", body);
  }
  async legacyCommentCancelFollowApp(body = {}) {
    return this.legacyPost("comment/cancel_follow_app", body);
  }
  async legacyCommentChildren(query = {}) {
    return this.legacyGet("comment/children", query);
  }
  async legacyCommentCollectApp(body = {}) {
    return this.legacyPost("comment/collect_app", body);
  }
  async legacyCommentCollectComment(body = {}) {
    return this.legacyPost("comment/collect_comment", body);
  }
  async legacyCommentCollectedApp(query = {}) {
    return this.legacyGet("comment/collected_app", query);
  }
  async legacyCommentCollectedComment(query = {}) {
    return this.legacyGet("comment/collected_comment", query);
  }
  async legacyCommentCollectedHashtag(query = {}) {
    return this.legacyGet("comment/collected_hashtag", query);
  }
  async legacyCommentCancel(body = {}) {
    return this.legacyPost("comment/comment_cancel", body);
  }
  async legacyCommentList(query = {}) {
    return this.legacyGet("comment/comment_list", query);
  }
  async legacyCommentSup(body = {}) {
    return this.legacyPost("comment/comment_sup", body);
  }
  async legacyCommentDetail(query = {}) {
    return this.legacyGet("comment/detail", query);
  }
  async legacyCommentFollowApp(body = {}) {
    return this.legacyPost("comment/follow_app", body);
  }
  async legacyCommentFollowHashtag(body = {}) {
    return this.legacyPost("comment/follow_hashtag", body);
  }
  async legacyCommentGetS3Config(query = {}) {
    return this.legacyGet("comment/get_s3_config", query);
  }
  async legacyCommentHashtagDetail(query = {}) {
    return this.legacyGet("comment/hashtag_detail", query);
  }
  async legacyCommentNotifyComment(query = {}) {
    return this.legacyGet("comment/notify_comment", query);
  }
  async legacyCommentRefered(query = {}) {
    return this.legacyGet("comment/refered", query);
  }
  async legacyCommentSubmit(parts, options = {}) {
    return this.legacyMultipartCall("comment/submit", parts, options);
  }
  async legacyCommentEditComment(parts, options = {}) {
    return this.legacyMultipartCall("comment/edit_comment", parts, options);
  }
  async legacyCommentUpdateHeadlineComment(body = {}) {
    return this.legacyPost("comment/update_headline_comment", body);
  }
  async legacyCommentUploadTube(body = {}) {
    return this.legacyPost("comment/upload_tube", body);
  }
  async legacyCommentUserComment(query = {}) {
    return this.legacyGet("comment/user_comment", query);
  }
  async legacyCommentUserReply(query = {}) {
    return this.legacyGet("comment/user_reply", query);
  }
  async legacyCommentVote(body = {}) {
    return this.legacyPost("comment/vote", body);
  }
  async legacyCommentVoteCancel(body = {}) {
    return this.legacyPost("comment/vote_cancel", body);
  }
  async legacyConfigBaseAsync(body = {}) {
    return this.legacyPost("config/base_async", body);
  }
  async legacyDeveloperBadge(query = {}) {
    return this.legacyGet("page/developer-badge.html", query);
  }
  async legacySaveDevice(query = {}) {
    return this.legacyGet("save_device", query);
  }
  async legacyUserBindSocial(body = {}) {
    return this.legacyPost("user/bind_social", body);
  }
  async legacyUserCancelFollow(body = {}) {
    return this.legacyPost("user/cancel_follow", body);
  }
  async legacyUserCancellationAccount(body = {}) {
    return this.legacyPost("user/cancellation_account", body);
  }
  async legacyUserClearHistoryHashtag(body = {}) {
    return this.legacyPost("user/clear_history_hashtag", body);
  }
  async legacyUserEditPassword(body = {}) {
    return this.legacyPost("user/edit_password", body);
  }
  async legacyUserEditPasswordByEmail(body = {}) {
    return this.legacyPost("user/edit_password_by_email", body);
  }
  async legacyUserEditUserInfo(body = {}) {
    return this.legacyPost("user/edit_user_info", body);
  }
  async legacyUserFollow(body = {}) {
    return this.legacyPost("user/follow", body);
  }
  async legacyUserGetFollowed(query = {}) {
    return this.legacyGet("user/get_followed", query);
  }
  async legacyUserGetUserTag(query = {}) {
    return this.legacyGet("user/get_user_tag", query);
  }
  async legacyUserInfo(query = {}) {
    return this.legacyGet("user/info", query);
  }
  async legacyUserLogin(body = {}) {
    return this.legacyPost("user/login", body);
  }
  async legacyUserLoginSocial(body = {}) {
    return this.legacyPost("user/login_social", body);
  }
  async legacyUserLogout(body = {}) {
    return this.legacyPost("user/logout", body);
  }
  async legacyUserNotifyList(query = {}) {
    return this.legacyGet("user/notify_list", query);
  }
  async legacyUserNotifyModify(body = {}) {
    return this.legacyPost("user/notify_modify", body);
  }
  async legacyUserNotifyToken(body = {}) {
    return this.legacyPost("user/notify_token", body);
  }
  async legacyUserRegister(body = {}) {
    return this.legacyPost("user/register", body);
  }
  async legacyUserSendVerifyEmail(body = {}) {
    return this.legacyPost("user/send_verify_email", body);
  }
  async legacyUserUploadPersonalData(body = {}) {
    return this.legacyPost("user/upload_personal_data", body);
  }
  async legacyUserVerifyEmail(body = {}) {
    return this.legacyPost("user/verify_email", body);
  }
  async legacyUserVerifyEmailForPwd(body = {}) {
    return this.legacyPost("user/verify_email_for_pwd", body);
  }
  async legacyCmsAppCategory(query = {}) {
    return this.legacyGet("cms/app_category", query);
  }
  async legacyCmsAppDeveloper(query = {}) {
    return this.legacyGet("cms/app_developer", query);
  }
  async legacyCmsAppRecommend(query = {}) {
    return this.legacyGet("cms/app_recommend", query);
  }
  async legacyCmsAppSimilar(query = {}) {
    return this.legacyGet("cms/app_similar", query);
  }
  async legacyCmsAppVersion(query = {}) {
    return this.legacyGet("cms/app_version", query);
  }
  async legacyCmsCategoryAll(query = {}) {
    return this.legacyGet("cms/category_all", query);
  }
  async legacyCmsCommentRefered(query = {}) {
    return this.legacyGet("cms/comment/refered", query);
  }
  async legacyCmsCommentNews(query = {}) {
    return this.legacyGet("cms/comment_news", query);
  }
  async legacyCmsCommentTube(query = {}) {
    return this.legacyGet("cms/comment_tube", query);
  }
  async legacyCmsCustomPage(query = {}) {
    return this.legacyGet("cms/custom_page", query);
  }
  async legacyCmsTop(query = {}) {
    return this.legacyGet("cms/top", query);
  }
  async legacyCmsTopDeveloperList(query = {}) {
    return this.legacyGet("cms/top_developer_list", query);
  }
  async legacyCmsTopicAppBannerList(query = {}) {
    return this.legacyGet("cms/topic_app_banner_list", query);
  }
  async legacyCmsTopicList(query = {}) {
    return this.legacyGet("cms/topic_list", query);
  }
  async legacyCmsTops(query = {}) {
    return this.legacyGet("cms/tops", query);
  }
  async legacyCmsSearchQuery(query = {}) {
    return this.legacyGet("cms/search_query", query);
  }
  async legacyConfigApp(query = {}) {
    return this.legacyGet("config/app/", query);
  }
  async legacyUserEditUserAvatar(body = {}) {
    return this.legacyPost("user/edit_user_avatar", body);
  }
  async legacyUserEditUserAvatarMultipart(parts, options = {}) {
    return this.legacyMultipartCall("user/edit_user_avatar", parts, options);
  }
  async legacyUserGetFans(query = {}) {
    return this.legacyGet("user/get_fans", query);
  }
};

// src/client/scraping-client.ts
var cheerio = __toESM(require("cheerio"), 1);

// src/utils/http.ts
var import_undici2 = require("undici");
var import_undici3 = require("undici");
var import_node_fs3 = require("fs");
var import_node_path3 = require("path");
var DEFAULT_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
var globalProxy = "";
function getDispatcher(proxy) {
  const p = proxy || globalProxy;
  if (!p) return void 0;
  return new import_undici2.ProxyAgent(p);
}
async function fetchText(url, options) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options?.timeout ?? 3e4
  );
  try {
    const resp = await (0, import_undici3.fetch)(url, {
      method: options?.method ?? "GET",
      headers: {
        "User-Agent": DEFAULT_UA,
        ...options?.headers ?? {}
      },
      body: options?.body,
      dispatcher: getDispatcher(options?.proxy),
      signal: controller.signal
    });
    return await resp.text();
  } finally {
    clearTimeout(timeout);
  }
}
async function downloadFile(url, destPath, options) {
  (0, import_node_fs3.mkdirSync)((0, import_node_path3.dirname)(destPath), { recursive: true });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3e5);
  try {
    const resp = await (0, import_undici3.fetch)(url, {
      headers: {
        "User-Agent": DEFAULT_UA,
        ...options?.headers ?? {}
      },
      dispatcher: getDispatcher(options?.proxy),
      signal: controller.signal,
      redirect: "follow"
    });
    if (!resp.ok) {
      throw new Error(`Download failed: HTTP ${resp.status} for ${url}`);
    }
    const total = parseInt(resp.headers.get("content-length") ?? "0", 10);
    const stream = (0, import_node_fs3.createWriteStream)(destPath);
    let downloaded = 0;
    if (resp.body) {
      for await (const chunk of resp.body) {
        if (!stream.write(chunk)) {
          await new Promise((resolve) => stream.once("drain", () => resolve()));
        }
        downloaded += chunk.length;
        if (options?.onProgress && total > 0) {
          options.onProgress(downloaded, total);
        }
      }
    }
    await new Promise((resolve, reject) => {
      stream.once("finish", () => resolve());
      stream.once("error", reject);
      stream.end();
    });
    if (total > 0 && downloaded !== total) {
      throw new Error(
        `Download truncated: got ${downloaded} of ${total} bytes from ${url}`
      );
    }
    if (downloaded === 0) {
      throw new Error(`Download returned 0 bytes from ${url}`);
    }
    return downloaded;
  } finally {
    clearTimeout(timeout);
  }
}

// src/utils/impersonate.ts
var import_node_child_process2 = require("child_process");
var import_node_util2 = require("util");
var import_node_fs4 = require("fs");
var import_node_os3 = require("os");
var import_node_path4 = require("path");
var execFileP2 = (0, import_node_util2.promisify)(import_node_child_process2.execFile);
async function runProcess(cmd, args, options, label) {
  try {
    const res = await execFileP2(cmd, args, options);
    return { stdout: res.stdout.toString(), stderr: res.stderr.toString() };
  } catch (err) {
    const e = err;
    if (e.killed) throw new Error(`${label} timed out`);
    const stderr = (e.stderr ? e.stderr.toString() : "").trim();
    const lastLine = stderr.split(/\r?\n/).filter(Boolean).pop();
    throw new Error(`${label} failed: ${lastLine || e.message || "unknown error"}`);
  }
}
var CANDIDATE_BINARIES = [
  "curl_chrome131",
  "curl_chrome124",
  "curl_chrome123",
  "curl_chrome116",
  "curl_chrome110",
  "curl_chrome104",
  "curl-impersonate-chrome",
  "curl-impersonate"
];
var PYTHON_CANDIDATES = ["python3", "python"];
function impersonateTarget() {
  return process.env.APKPURE_IMPERSONATE_TARGET || "chrome";
}
var cachedBackend;
async function commandExists(cmd) {
  try {
    const { stdout } = await execFileP2("sh", ["-c", `command -v ${cmd}`], {
      timeout: 4e3
    });
    const path = stdout.trim().split("\n")[0];
    return path || null;
  } catch {
    return null;
  }
}
async function pythonWithCurlCffi() {
  for (const py of PYTHON_CANDIDATES) {
    try {
      await execFileP2(py, ["-c", "import curl_cffi"], { timeout: 6e3 });
      return py;
    } catch {
    }
  }
  return null;
}
async function detectBackend() {
  if (cachedBackend) return cachedBackend;
  const forced = (process.env.APKPURE_IMPERSONATE || "auto").trim();
  if (forced === "node") {
    cachedBackend = { kind: "node", detail: "forced via APKPURE_IMPERSONATE=node" };
    return cachedBackend;
  }
  if (forced && forced !== "auto" && forced !== "curl_cffi" && forced !== "curl-impersonate") {
    const path = forced.includes("/") ? forced : await commandExists(forced);
    if (path) {
      cachedBackend = { kind: "curl-impersonate", cmd: path, detail: `forced binary: ${path}` };
      return cachedBackend;
    }
  }
  const wantCurlCffi = forced === "auto" || forced === "curl_cffi";
  const wantBinary = forced === "auto" || forced === "curl-impersonate";
  if (wantBinary) {
    for (const name of CANDIDATE_BINARIES) {
      const path = await commandExists(name);
      if (path) {
        cachedBackend = {
          kind: "curl-impersonate",
          cmd: path,
          detail: `curl-impersonate binary (${name})`
        };
        return cachedBackend;
      }
    }
  }
  if (wantCurlCffi) {
    const py = await pythonWithCurlCffi();
    if (py) {
      cachedBackend = { kind: "curl_cffi", cmd: py, detail: `curl_cffi via ${py}` };
      return cachedBackend;
    }
  }
  cachedBackend = {
    kind: "node",
    detail: "no impersonation backend found \u2014 using Node (may hit Cloudflare)"
  };
  return cachedBackend;
}
var PY_RUNNER = `
import os, sys, json
from curl_cffi import requests

url = sys.argv[1]
method = sys.argv[2]
out_file = sys.argv[3]

headers = json.loads(os.environ.get("APK_HEADERS") or "{}")
body = os.environ.get("APK_BODY")
proxy = os.environ.get("APK_PROXY") or None
target = os.environ.get("APK_IMPERSONATE") or "chrome"
timeout = float(os.environ.get("APK_TIMEOUT") or "30")

proxies = {"http": proxy, "https": proxy} if proxy else None

kwargs = dict(headers=headers, impersonate=target, timeout=timeout,
              proxies=proxies, allow_redirects=True)
if body is not None and method.upper() != "GET":
    kwargs["data"] = body.encode("utf-8")

r = requests.request(method.upper(), url, **kwargs)

with open(out_file, "wb") as f:
    f.write(r.content)

meta = {"status": r.status_code, "headers": {k.lower(): v for k, v in r.headers.items()}}
sys.stdout.write(json.dumps(meta))
`;
async function requestViaCurlCffi(py, url, outFile, opts) {
  const env2 = {
    ...process.env,
    APK_HEADERS: JSON.stringify(opts.headers ?? {}),
    APK_IMPERSONATE: impersonateTarget(),
    APK_TIMEOUT: String((opts.timeout ?? 3e4) / 1e3),
    ...opts.body != null ? { APK_BODY: opts.body } : {},
    ...opts.proxy ? { APK_PROXY: opts.proxy } : {}
  };
  const { stdout } = await runProcess(
    py,
    ["-c", PY_RUNNER, url, opts.method ?? "GET", outFile],
    { env: env2, timeout: (opts.timeout ?? 3e4) + 5e3, maxBuffer: 8 * 1024 * 1024 },
    "curl_cffi request"
  );
  const meta = JSON.parse(stdout);
  const body = (0, import_node_fs4.readFileSync)(outFile);
  return { status: meta.status, headers: meta.headers, body };
}
function parseHeaderDump(dump) {
  const blocks = dump.split(/\r?\n\r?\n/).filter((b) => /^HTTP\//m.test(b));
  const last = blocks[blocks.length - 1] ?? dump;
  const headers = {};
  for (const line of last.split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx > 0) headers[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
  }
  return headers;
}
async function requestViaBinary(bin, url, outFile, opts) {
  const headerDump = outFile + ".hdr";
  const args = [
    "-sS",
    "-L",
    "--max-time",
    String(Math.ceil((opts.timeout ?? 3e4) / 1e3)),
    "-o",
    outFile,
    "-D",
    headerDump,
    "-w",
    "%{http_code}"
  ];
  if (opts.proxy) args.push("-x", opts.proxy);
  for (const [k, v] of Object.entries(opts.headers ?? {})) args.push("-H", `${k}: ${v}`);
  if (opts.method && opts.method.toUpperCase() !== "GET") {
    args.push("-X", opts.method.toUpperCase());
    if (opts.body != null) args.push("--data-raw", opts.body);
  }
  args.push(url);
  const { stdout } = await runProcess(
    bin,
    args,
    { timeout: (opts.timeout ?? 3e4) + 5e3, maxBuffer: 8 * 1024 * 1024 },
    "curl-impersonate request"
  );
  const status = parseInt(stdout.trim().slice(-3), 10) || 0;
  let headers = {};
  try {
    headers = parseHeaderDump((0, import_node_fs4.readFileSync)(headerDump, "utf-8"));
  } catch {
  } finally {
    try {
      (0, import_node_fs4.rmSync)(headerDump, { force: true });
    } catch {
    }
  }
  const body = (0, import_node_fs4.readFileSync)(outFile);
  return { status, headers, body };
}
async function impersonateRequest(url, opts = {}) {
  const backend = await detectBackend();
  if (backend.kind === "node") {
    throw new Error("no impersonation backend");
  }
  const dir = (0, import_node_fs4.mkdtempSync)((0, import_node_path4.join)((0, import_node_os3.tmpdir)(), "apkpure-imp-"));
  const outFile = (0, import_node_path4.join)(dir, "resp.bin");
  try {
    if (backend.kind === "curl_cffi") {
      return await requestViaCurlCffi(backend.cmd, url, outFile, opts);
    }
    return await requestViaBinary(backend.cmd, url, outFile, opts);
  } finally {
    try {
      (0, import_node_fs4.rmSync)(dir, { recursive: true, force: true });
    } catch {
    }
  }
}
async function impersonateText(url, opts = {}) {
  const resp = await impersonateRequest(url, opts);
  return { status: resp.status, text: resp.body.toString("utf-8"), headers: resp.headers };
}
async function impersonateDownload(url, destPath, opts = {}) {
  const backend = await detectBackend();
  if (backend.kind === "node") {
    throw new Error("no impersonation backend");
  }
  (0, import_node_fs4.mkdirSync)((0, import_node_path4.dirname)(destPath), { recursive: true });
  const timeout = opts.timeout ?? 3e5;
  if (backend.kind === "curl_cffi") {
    const res = await requestViaCurlCffi(backend.cmd, url, destPath, {
      method: "GET",
      headers: opts.headers,
      proxy: opts.proxy,
      timeout
    });
    if (res.status < 200 || res.status >= 300) {
      try {
        (0, import_node_fs4.rmSync)(destPath, { force: true });
      } catch {
      }
      throw new Error(`Download failed: HTTP ${res.status} for ${url}`);
    }
    const size = (0, import_node_fs4.statSync)(destPath).size;
    if (size === 0) {
      try {
        (0, import_node_fs4.rmSync)(destPath, { force: true });
      } catch {
      }
      throw new Error(`Download returned 0 bytes (HTTP ${res.status}) for ${url}`);
    }
    return size;
  } else {
    const headerDump = destPath + ".hdr";
    const args = [
      "-sS",
      "-L",
      "--max-time",
      String(Math.ceil(timeout / 1e3)),
      "-o",
      destPath,
      "-D",
      headerDump,
      "-w",
      "%{http_code}"
    ];
    if (opts.proxy) args.push("-x", opts.proxy);
    for (const [k, v] of Object.entries(opts.headers ?? {})) args.push("-H", `${k}: ${v}`);
    args.push(url);
    const { stdout } = await runProcess(
      backend.cmd,
      args,
      { timeout: timeout + 5e3, maxBuffer: 1024 * 1024 },
      "curl-impersonate download"
    );
    const status = parseInt(stdout.trim().slice(-3), 10) || 0;
    try {
      (0, import_node_fs4.rmSync)(headerDump, { force: true });
    } catch {
    }
    if (status >= 400 || status === 0) {
      throw new Error(`Download failed: HTTP ${status} for ${url}`);
    }
  }
  return (0, import_node_fs4.statSync)(destPath).size;
}

// src/utils/web.ts
var CHROME_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
var NODE_BROWSER_HEADERS = {
  "User-Agent": CHROME_UA,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "sec-ch-ua": '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  "Upgrade-Insecure-Requests": "1"
};
var IMP_EXTRA_HEADERS = {
  "Accept-Language": "en-US,en;q=0.9",
  Referer: WEB_BASE_URL + "/"
};
var sleep2 = (ms) => new Promise((r) => setTimeout(r, ms));
function isCloudflareBlock(status, body) {
  if (status === 403 || status === 429 || status === 503) {
    return /cloudflare|cf-ray|just a moment|attention required|challenge-platform|cf_chl/i.test(
      body
    );
  }
  if (/<title>\s*just a moment/i.test(body) || /cf_chl_opt/i.test(body)) return true;
  return false;
}
async function singleRequest(url, timeout, proxy) {
  const backend = await detectBackend();
  if (backend.kind !== "node") {
    try {
      const { status, text: text2 } = await impersonateText(url, {
        headers: IMP_EXTRA_HEADERS,
        proxy,
        timeout
      });
      return { status, text: text2, viaImpersonation: true };
    } catch (err) {
      const text2 = await fetchText(url, {
        headers: NODE_BROWSER_HEADERS,
        timeout,
        proxy
      });
      return { status: 200, text: text2, viaImpersonation: false };
    }
  }
  const text = await fetchText(url, {
    headers: NODE_BROWSER_HEADERS,
    timeout,
    proxy
  });
  return { status: 200, text, viaImpersonation: false };
}
async function webFetchHtml(url, opts = {}) {
  const timeout = opts.timeout ?? 3e4;
  const proxy = opts.proxy ?? "";
  const retries = opts.retries ?? 2;
  const usingImpersonation = (await detectBackend()).kind !== "node";
  let lastErr;
  let sawCloudflare = false;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await singleRequest(url, timeout, proxy);
      if (res.status >= 200 && res.status < 300 && !isCloudflareBlock(res.status, res.text)) {
        return res.text;
      }
      if (isCloudflareBlock(res.status, res.text) || res.status === 403) {
        sawCloudflare = true;
        lastErr = new Error(`Cloudflare block (HTTP ${res.status})`);
      } else if (res.status >= 400) {
        lastErr = new Error(`HTTP ${res.status} for ${url}`);
      } else {
        lastErr = new Error(`Unexpected HTTP ${res.status} for ${url}`);
      }
    } catch (err) {
      lastErr = err;
    }
    if (attempt < retries) await sleep2(600 * (attempt + 1) + Math.floor(Math.random() * 300));
  }
  const detail = lastErr instanceof Error ? lastErr.message : String(lastErr);
  if (!usingImpersonation) {
    throw new Error(
      `Request to ${url} failed (${detail}).
apkpure.com is behind Cloudflare, and no TLS-impersonation backend is installed \u2014 plain Node requests get fingerprinted and blocked. Install one:
  pip install curl_cffi        (recommended, cross-platform)
  or install curl-impersonate  (https://github.com/lwthiker/curl-impersonate)
Then re-run. Check backend status with: apkpure doctor`
    );
  }
  if (sawCloudflare) {
    throw new Error(
      `apkpure.com returned a Cloudflare challenge despite TLS impersonation (${detail}). Try a different target via APKPURE_IMPERSONATE_TARGET (e.g. chrome131), or route through a residential proxy with --proxy. Run: apkpure doctor`
    );
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
async function webDownload(url, destPath, opts = {}) {
  const backend = await detectBackend();
  const referer = { Referer: WEB_BASE_URL + "/", ...opts.headers ?? {} };
  if (backend.kind !== "node") {
    try {
      const size = await impersonateDownload(url, destPath, {
        headers: referer,
        proxy: opts.proxy,
        timeout: opts.timeout
      });
      if (opts.onProgress && size > 0) opts.onProgress(size, size);
      return size;
    } catch {
      return downloadFile(url, destPath, {
        headers: { "User-Agent": CHROME_UA, Accept: "*/*", ...referer },
        proxy: opts.proxy,
        onProgress: opts.onProgress
      });
    }
  }
  return downloadFile(url, destPath, {
    headers: { "User-Agent": CHROME_UA, Accept: "*/*", ...referer },
    proxy: opts.proxy,
    onProgress: opts.onProgress
  });
}

// src/client/scraping-client.ts
var ScrapingClient = class {
  timeout;
  proxy;
  constructor(timeout = 3e4, proxy = "") {
    this.timeout = timeout;
    this.proxy = proxy;
  }
  async search(query) {
    const html = await webFetchHtml(
      `${WEB_BASE_URL}/search?q=${encodeURIComponent(query)}`,
      { timeout: this.timeout, proxy: this.proxy }
    );
    const $ = cheerio.load(html);
    const apps = [];
    const firstResult = $("div.first");
    if (firstResult.length) {
      const app = this.extractSearchResult($, firstResult);
      if (app) apps.push(app);
    }
    $("ul#search-res > li").each((_, el) => {
      const app = this.extractSearchResult($, $(el));
      if (app) apps.push(app);
    });
    return { apps };
  }
  extractSearchResult($, el) {
    const name = el.find("p.p1").text().trim();
    if (!name) return null;
    const developer = el.find("p.p2").text().trim();
    const packageLink = el.find("a.first-info").attr("href") ?? el.find("a.dd").attr("href") ?? "";
    const packageName = packageLink.split("/").pop() ?? "";
    const iconUrl = el.find("img").first().attr("src") ?? void 0;
    const version = el.find("a.is-download").attr("data-dt-version") ?? el.find("a.da").attr("data-dt-version") ?? void 0;
    const versionCodeStr = el.find("a.is-download").attr("data-dt-versioncode") ?? el.find("a.da").attr("data-dt-versioncode");
    const versionCode = versionCodeStr ? parseInt(versionCodeStr, 10) : void 0;
    const sizeStr = el.find("a.is-download").attr("data-dt-filesize") ?? void 0;
    const size = sizeStr ? this.parseSize(sizeStr) : void 0;
    return {
      packageName,
      name,
      version: version ?? "",
      versionCode,
      size,
      iconUrl,
      developer
    };
  }
  async getInfo(packageName) {
    const html = await webFetchHtml(
      `${WEB_BASE_URL}/${packageName}`,
      { timeout: this.timeout, proxy: this.proxy }
    );
    const $ = cheerio.load(html);
    const banner = $("div.detail_banner");
    if (!banner.length) return null;
    const title = banner.find("div.title_link").text().trim();
    const rating = banner.find("span.rating").text().trim();
    const date = banner.find("p.date").text().trim();
    const description = $("div.translate-content").text().trim();
    const iconUrl = banner.find("div.icon img").attr("src") ?? void 0;
    const dlBtn = banner.find("a.download_apk_news");
    const versionCodeStr = dlBtn.attr("data-dt-version_code");
    const downloadHref = dlBtn.attr("href") ?? "";
    const fileTypeStr = dlBtn.attr("data-dt-filetype") ?? "apk";
    const fileType = ["apk", "xapk", "apks"].includes(fileTypeStr.toLowerCase()) ? fileTypeStr.toLowerCase() : "apk";
    const sdkInfo = banner.find("p.details_sdk");
    const latestVersion = sdkInfo.contents().eq(1).text().trim() || void 0;
    const developer = sdkInfo.contents().eq(3).text().trim() || void 0;
    const versions = await this.getVersions(packageName);
    return {
      packageName,
      name: title,
      version: latestVersion ?? "",
      versionCode: versionCodeStr ? parseInt(versionCodeStr, 10) : void 0,
      iconUrl,
      description,
      developer,
      rating,
      updateDate: date,
      downloadUrl: downloadHref,
      fileType,
      olderVersions: versions
    };
  }
  async getVersions(packageName) {
    const html = await webFetchHtml(
      `${WEB_BASE_URL}/${packageName}/versions`,
      { timeout: this.timeout, proxy: this.proxy }
    );
    const $$ = cheerio.load(html);
    const versions = [];
    const items = $$("ul.ver-wrap > li");
    items.each((i, el) => {
      if (i === items.length - 1) return;
      const link = $$(el).find("a.ver_download_link");
      const version = link.attr("data-dt-version") ?? "";
      const versionCodeStr = link.attr("data-dt-versioncode") ?? "0";
      const href = link.attr("href") ?? "";
      if (version && href) {
        versions.push({
          version,
          versionCode: parseInt(versionCodeStr, 10),
          downloadUrl: href,
          type: "apk"
        });
      }
    });
    return versions;
  }
  async getDownloadUrl(packageName, versionCode) {
    if (!versionCode) {
      const versions = await this.getVersions(packageName);
      if (!versions.length) return null;
      versionCode = versions[0].versionCode;
    }
    return `${DOWNLOAD_BASE_URL}/${packageName}?versionCode=${versionCode}`;
  }
  async trending() {
    const html = await webFetchHtml(`${WEB_BASE_URL}/game-24h`, {
      timeout: this.timeout,
      proxy: this.proxy
    });
    const $ = cheerio.load(html);
    const apps = [];
    $("div.left.floatr ul > li").each((_, el) => {
      const imgDiv = $(el).find("div.category-template-img");
      const downDiv = $(el).find("div.category-template-down");
      const title = imgDiv.find("a").attr("title") ?? "";
      const iconUrl = imgDiv.find("img").attr("data-original") ?? "";
      const href = downDiv.find("a").attr("href") ?? "";
      if (title && href) {
        apps.push({
          title,
          iconUrl,
          detailUrl: href.startsWith("http") ? href : WEB_BASE_URL + href
        });
      }
    });
    return apps;
  }
  parseSize(sizeStr) {
    const match = sizeStr.match(/([\d.]+)\s*(MB|GB|KB)/i);
    if (!match) return void 0;
    const num = parseFloat(match[1]);
    const unit = match[2].toUpperCase();
    if (unit === "KB") return num * 1024;
    if (unit === "MB") return num * 1024 * 1024;
    if (unit === "GB") return num * 1024 * 1024 * 1024;
    return void 0;
  }
};

// src/core/downloader.ts
var import_node_fs5 = require("fs");
var import_node_path5 = require("path");
var import_node_crypto4 = require("crypto");
var ANDROID_UA = "Dalvik/2.1.0 (Linux; U; Android 14; SM-G955F Build/AP2A.240805.005)";
var RETRYABLE_HTTP = /* @__PURE__ */ new Set([403, 404, 408, 425, 429, 500, 502, 503, 504]);
var sleep3 = (ms) => new Promise((r) => setTimeout(r, ms));
function clean(tmpPath) {
  if ((0, import_node_fs5.existsSync)(tmpPath)) {
    try {
      (0, import_node_fs5.unlinkSync)(tmpPath);
    } catch {
    }
  }
}
function isRetryable(err) {
  const m = err instanceof Error ? err.message : String(err);
  if (/EACCES|ENOSPC|EISDIR/.test(m)) return false;
  const status = Number(m.match(/Download failed: HTTP (\d{3})/)?.[1] ?? 0);
  if (status) return RETRYABLE_HTTP.has(status);
  return true;
}
async function attemptDownload(url, tmpPath, proxy, options) {
  try {
    await downloadFile(url, tmpPath, {
      headers: { "User-Agent": ANDROID_UA, Accept: "*/*" },
      proxy,
      onProgress: options.onProgress
    });
  } catch (err) {
    clean(tmpPath);
    try {
      await webDownload(url, tmpPath, {
        headers: { "User-Agent": ANDROID_UA, Accept: "*/*" },
        proxy,
        onProgress: options.onProgress
      });
    } catch (webErr) {
      clean(tmpPath);
      const direct = err instanceof Error ? err.message : String(err);
      const web = webErr instanceof Error ? webErr.message : String(webErr);
      throw new Error(direct && direct !== web ? `${web} (direct: ${direct})` : web);
    }
  }
  if (!(0, import_node_fs5.existsSync)(tmpPath)) throw new Error("Download produced no file");
  const size = (0, import_node_fs5.statSync)(tmpPath).size;
  if (options.expectedSize && size !== options.expectedSize) {
    clean(tmpPath);
    throw new Error(
      `Size mismatch: got ${size} bytes, expected ${options.expectedSize}`
    );
  }
  if (options.expectedSha256) {
    const actual = await sha256File(tmpPath);
    if (actual.toLowerCase() !== options.expectedSha256.toLowerCase()) {
      clean(tmpPath);
      throw new Error(
        `SHA-256 mismatch: got ${actual}, expected ${options.expectedSha256}`
      );
    }
  }
}
async function downloadApk(url, packageName, version, fileType, options, proxy = "") {
  (0, import_node_fs5.mkdirSync)(options.outputDir, { recursive: true });
  const fileName = options.fileName ?? `${packageName}-${version}.${fileType}`;
  const filePath = (0, import_node_path5.join)(options.outputDir, fileName);
  const tmpPath = `${filePath}.${process.pid}-${(0, import_node_crypto4.randomBytes)(4).toString("hex")}.part`;
  const maxAttempts = 4;
  let currentUrl = url;
  let lastError;
  try {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await attemptDownload(currentUrl, tmpPath, proxy, options);
        publish(tmpPath, filePath);
        const sha256 = await sha256File(filePath);
        const stat = (0, import_node_fs5.statSync)(filePath);
        return {
          filePath,
          packageName,
          version,
          fileType,
          fileSize: stat.size,
          sha256
        };
      } catch (err) {
        lastError = err;
        clean(tmpPath);
        if (attempt === maxAttempts || !isRetryable(err)) break;
        await sleep3(600 * attempt * attempt);
        const fresh = await options.refreshUrl?.().catch(() => void 0);
        if (fresh && fresh !== currentUrl) currentUrl = fresh;
      }
    }
  } finally {
    clean(tmpPath);
  }
  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(
    `Download failed after ${maxAttempts} attempts for "${packageName}": ${reason}`
  );
}
function publish(tmpPath, filePath) {
  try {
    (0, import_node_fs5.renameSync)(tmpPath, filePath);
    return;
  } catch (err) {
    if (process.platform !== "win32") throw err;
    try {
      (0, import_node_fs5.unlinkSync)(filePath);
    } catch {
    }
    (0, import_node_fs5.renameSync)(tmpPath, filePath);
  }
}

// src/utils/proxy.ts
var import_node_fs6 = require("fs");
var import_node_os5 = require("os");
var import_node_path6 = require("path");
var import_node_net = require("net");

// src/utils/lan.ts
var import_node_os4 = require("os");
function lanIpv4Addresses() {
  const out = [];
  for (const entries of Object.values((0, import_node_os4.networkInterfaces)())) {
    for (const entry of entries ?? []) {
      if (entry.family !== "IPv4" || entry.internal) continue;
      if (!isPrivateIpv4(entry.address)) continue;
      out.push(entry.address);
    }
  }
  return out;
}
function isPrivateIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) return false;
  const [a, b] = parts;
  return a === 10 || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 || a === 127;
}

// src/utils/proxy.ts
var PROBE_HOST = "hyapi.pureapk.com";
var PROBE_TIMEOUT = 3e3;
var CLASH_CONFIG_PATHS = [
  (0, import_node_path6.join)(
    (0, import_node_os5.homedir)(),
    "Library/Application Support/io.github.clash-verge-rev.clash-verge-rev"
  ),
  (0, import_node_path6.join)((0, import_node_os5.homedir)(), ".config/clash-verge"),
  (0, import_node_path6.join)((0, import_node_os5.homedir)(), ".config/clash"),
  (0, import_node_path6.join)((0, import_node_os5.homedir)(), ".config/mihomo")
];
var COMMON_PROXY_PORTS = [
  { port: 7897, name: "Clash Verge Rev mixed-port" },
  { port: 7890, name: "Clash default mixed-port" },
  { port: 7891, name: "Clash HTTP port" },
  { port: 1080, name: "SOCKS5 common port" },
  { port: 1087, name: "ClashX HTTP port" },
  { port: 1086, name: "ClashX SOCKS5 port" },
  { port: 2080, name: "V2RayN HTTP port" },
  { port: 10808, name: "V2RayN SOCKS port" },
  { port: 10809, name: "V2RayN HTTP port" },
  { port: 1081, name: "Quantumult port" },
  { port: 8888, name: "Surge HTTP port" },
  { port: 9090, name: "Clash API port (unlikely proxy)" }
];
var cachedProxy = void 0;
function extractPortFromClashConfig(configDir) {
  const configFiles = [
    "config.yaml",
    "clash-verge.yaml",
    "verge.yaml"
  ];
  for (const file of configFiles) {
    const filePath = (0, import_node_path6.join)(configDir, file);
    if (!(0, import_node_fs6.existsSync)(filePath)) continue;
    try {
      const content = (0, import_node_fs6.readFileSync)(filePath, "utf-8");
      const mixedMatch = content.match(/mixed-port:\s*(\d+)/);
      if (mixedMatch) return parseInt(mixedMatch[1], 10);
      const portMatch = content.match(/(?:^|\n)port:\s*(\d+)/);
      if (portMatch) return parseInt(portMatch[1], 10);
    } catch {
    }
  }
  return null;
}
function checkPortOpen(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const socket = (0, import_node_net.createConnection)({ host, port, timeout: PROBE_TIMEOUT });
    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.on("error", () => resolve(false));
    socket.on("timeout", () => {
      socket.destroy();
      resolve(false);
    });
  });
}
async function testProxyWorks(proxyUrl) {
  let timeout;
  try {
    const { fetch: fetch3, ProxyAgent: ProxyAgent2 } = await import("undici");
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT);
    const resp = await fetch3(`https://${PROBE_HOST}`, {
      method: "HEAD",
      dispatcher: new ProxyAgent2(proxyUrl),
      signal: controller.signal
    });
    return resp.status > 0;
  } catch {
    return false;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
async function detectProxy() {
  if (cachedProxy !== void 0) return cachedProxy;
  const envProxy = process.env.HTTPS_PROXY ?? process.env.https_proxy ?? process.env.HTTP_PROXY ?? process.env.http_proxy ?? process.env.ALL_PROXY ?? process.env.all_proxy;
  if (envProxy) {
    cachedProxy = { url: envProxy, source: "environment variable" };
    return cachedProxy;
  }
  for (const configDir of CLASH_CONFIG_PATHS) {
    if (!(0, import_node_fs6.existsSync)(configDir)) continue;
    const port = extractPortFromClashConfig(configDir);
    if (!port) continue;
    const isOpen = await checkPortOpen(port);
    if (!isOpen) continue;
    const proxyUrl = `http://127.0.0.1:${port}`;
    const works = await testProxyWorks(proxyUrl);
    if (works) {
      cachedProxy = { url: proxyUrl, source: `Clash config (port ${port})` };
      return cachedProxy;
    }
  }
  const openness = await Promise.all(
    COMMON_PROXY_PORTS.map(({ port }) => checkPortOpen(port))
  );
  for (let i = 0; i < COMMON_PROXY_PORTS.length; i++) {
    if (!openness[i]) continue;
    const { port, name } = COMMON_PROXY_PORTS[i];
    const proxyUrl = `http://127.0.0.1:${port}`;
    const works = await testProxyWorks(proxyUrl);
    if (works) {
      cachedProxy = { url: proxyUrl, source: name };
      return cachedProxy;
    }
  }
  for (const lanIp of lanIpv4Addresses()) {
    for (const { port, name } of COMMON_PROXY_PORTS) {
      if (!await checkPortOpen(port, lanIp)) continue;
      const proxyUrl = `http://${lanIp}:${port}`;
      if (await testProxyWorks(proxyUrl)) {
        cachedProxy = { url: proxyUrl, source: `${name} on LAN ${lanIp}` };
        return cachedProxy;
      }
    }
  }
  cachedProxy = null;
  return null;
}

// src/core/contracts.ts
var import_node_fs7 = require("fs");
var import_node_os6 = require("os");
var import_node_path7 = require("path");
function stateDir() {
  return process.env.APKPURE_STATE_DIR?.trim() || (0, import_node_path7.join)((0, import_node_os6.homedir)(), ".apkpure");
}
function reportPathInternal() {
  return (0, import_node_path7.join)(stateDir(), "contract-report.json");
}
function driftLogPathInternal() {
  return (0, import_node_path7.join)(stateDir(), "drift-events.jsonl");
}
function asRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function findInArray(items, key) {
  for (const item of items) {
    const rec = asRecord(item);
    if (!rec) continue;
    if (key in rec) return rec[key];
    for (const child of Object.values(rec)) {
      if (Array.isArray(child)) {
        const hit = findInArray(child, key);
        if (hit !== void 0) return hit;
      }
    }
  }
  return void 0;
}
function hasPath(root, dotted) {
  let cur = root;
  for (const key of dotted.split(".")) {
    if (Array.isArray(cur)) {
      if (/^\d+$/.test(key)) {
        const idx = Number(key);
        if (idx >= cur.length) return false;
        cur = cur[idx];
        continue;
      }
      if (cur.length === 0) return false;
      const found = findInArray(cur, key);
      if (found === void 0) return false;
      cur = found;
      continue;
    }
    const rec = asRecord(cur);
    if (!rec || !(key in rec)) return false;
    cur = rec[key];
  }
  return true;
}
function pickSignals(headers) {
  const wanted = [
    "server",
    "trpc-ret",
    "trpc-func-ret",
    "trpc-error-msg",
    "ual-trace-id",
    "cf-ray",
    "content-type",
    "projecta-ipcountry"
  ];
  const out = {};
  for (const key of wanted) {
    const value = headers[key];
    if (value) out[key] = value.slice(0, 120);
  }
  return out;
}
function evaluateContract(input) {
  const { name, path, httpStatus, headers, body, required } = input;
  const record = asRecord(body);
  const missing = required.filter((dotted) => !hasPath(record, dotted));
  const nonEmpty = record !== null && Object.keys(record).length > 0;
  let status;
  if (httpStatus < 200 || httpStatus >= 300) status = "error";
  else if (!nonEmpty) status = "missing";
  else if (missing.length) status = "drift";
  else status = "ok";
  const bodyText = JSON.stringify(body ?? null);
  const errorText = status === "error" || status === "missing" ? bodyText.length > 300 ? bodyText.slice(0, 300) + "\u2026" : bodyText : void 0;
  return {
    name,
    path,
    httpStatus,
    status,
    missing,
    signals: pickSignals(headers),
    ...errorText !== void 0 ? { error: errorText } : {}
  };
}
var pendingDrift = /* @__PURE__ */ new Map();
var DRIFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1e3;
var RECUR_MULTIPLE = 3;
function recordDrift(check, path, ...fields) {
  const entry = pendingDrift.get(check) ?? { path, fields: /* @__PURE__ */ new Set() };
  for (const field of fields) if (field) entry.fields.add(field);
  pendingDrift.set(check, entry);
  try {
    (0, import_node_fs7.mkdirSync)(stateDir(), { recursive: true });
    const lines = fields.filter(Boolean).map((field) => JSON.stringify({ t: Date.now(), check, path, field }));
    if (lines.length) (0, import_node_fs7.appendFileSync)(driftLogPathInternal(), lines.join("\n") + "\n", "utf8");
  } catch {
  }
}
function readRecurringDrift(now = Date.now()) {
  const counts = /* @__PURE__ */ new Map();
  let fresh = false;
  try {
    const logPath = driftLogPathInternal();
    if (!(0, import_node_fs7.existsSync)(logPath)) return [];
    const text = (0, import_node_fs7.readFileSync)(logPath, "utf8");
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      let rec;
      try {
        rec = JSON.parse(line);
      } catch {
        continue;
      }
      if (!rec.t || !rec.check || !rec.field) continue;
      if (now - rec.t > DRIFT_MAX_AGE_MS) continue;
      fresh = true;
      const key = `${rec.check}|${rec.field}`;
      const entry = counts.get(key);
      if (entry) entry.count++;
      else counts.set(key, { check: rec.check, path: rec.path ?? "", field: rec.field, count: 1 });
    }
    if (fresh) {
      const kept = [...counts.values()];
      if (kept.length) {
        (0, import_node_fs7.writeFileSync)(
          logPath,
          kept.flatMap((e) => Array.from(
            { length: e.count },
            () => JSON.stringify({ t: now, check: e.check, path: e.path, field: e.field })
          )).join("\n") + "\n",
          "utf8"
        );
      } else {
        (0, import_node_fs7.writeFileSync)(logPath, "", "utf8");
      }
    }
  } catch {
  }
  return [...counts.values()].filter((e) => e.count >= RECUR_MULTIPLE).sort((a, b) => b.count - a.count);
}
function driftLogPath() {
  return driftLogPathInternal();
}
function takePendingDrift() {
  const out = [];
  for (const [check, entry] of pendingDrift) {
    for (const field of entry.fields) out.push({ check, path: entry.path, field });
  }
  pendingDrift.clear();
  return out;
}
function peekPendingDrift() {
  const out = [];
  for (const [check, entry] of pendingDrift) {
    for (const field of entry.fields) out.push({ check, path: entry.path, field });
  }
  return out;
}
function writeLastReport(report) {
  const path = reportPathInternal();
  (0, import_node_fs7.mkdirSync)(stateDir(), { recursive: true });
  (0, import_node_fs7.writeFileSync)(path, JSON.stringify(report, null, 2), "utf8");
  return path;
}
function readLastReport() {
  try {
    const path = reportPathInternal();
    if (!(0, import_node_fs7.existsSync)(path)) return null;
    return JSON.parse((0, import_node_fs7.readFileSync)(path, "utf8"));
  } catch {
    return null;
  }
}
function diffReports(previous, current, requiredByCheck) {
  if (!previous) return [];
  const prev = new Map(previous.checks.map((c) => [c.name, c]));
  const regressions = [];
  for (const check of current.checks) {
    const before = prev.get(check.name);
    if (!before) continue;
    if (before.status === "ok" && check.status !== "ok") {
      const required = requiredByCheck.get(check.name) ?? check.missing;
      const fields = check.missing.length ? check.missing : required;
      for (const field of fields) {
        if (!regressions.some((r) => r.check === check.name && r.field === field)) {
          regressions.push({ check: check.name, path: check.path, field });
        }
      }
    }
    for (const field of check.missing) {
      if (!before.missing.includes(field) && !regressions.some((r) => r.check === check.name && r.field === field)) {
        regressions.push({ check: check.name, path: check.path, field });
      }
    }
  }
  return regressions;
}
async function probeContracts(mobile, version) {
  const checks = [];
  const requiredByCheck = /* @__PURE__ */ new Map();
  const probe = async (name, path, required, run) => {
    requiredByCheck.set(name, required);
    let headers = {};
    let httpStatus = 200;
    try {
      mobile.lastResponseHeaders = void 0;
      mobile.lastResponseStatus = void 0;
      const body = await run();
      headers = mobile.lastResponseHeaders ?? {};
      httpStatus = mobile.lastResponseStatus ?? 200;
      checks.push(
        evaluateContract({ name, path, httpStatus, headers, body, required })
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const match = message.match(/HTTP (\d{3})/);
      const capturedHeaders = mobile.lastResponseHeaders ?? {};
      checks.push(
        evaluateContract({
          name,
          path,
          httpStatus: match ? Number(match[1]) : 0,
          headers: capturedHeaders,
          body: void 0,
          required
        })
      );
      const last = checks[checks.length - 1];
      last.error = message.slice(0, 300);
    }
  };
  await probe(
    "search",
    "GET /v3/search_query_new",
    ["data.data", "data.data.0.data"],
    () => mobile.search("whatsapp")
  );
  await probe(
    "info",
    "GET /v3/get_app_detail",
    ["app_detail", "app_detail.package_name", "app_detail.version_name", "app_detail.asset.url"],
    () => mobile.getDetail("com.whatsapp")
  );
  await probe(
    "versions",
    "GET /v3/get_app_his_version",
    ["version_list"],
    () => mobile.getVersionHistory("com.whatsapp")
  );
  await probe(
    "trending",
    "GET /v3/get_top",
    ["data", "data.0.data"],
    () => mobile.getTrending(1, 10)
  );
  return {
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    version,
    checks,
    regressions: [],
    ok: checks.every((c) => c.status === "ok")
  };
}

// src/core/apkpure.ts
function normalizeMode(mode) {
  if (mode === "api") return "android";
  if (mode === "scraping") return "web";
  return mode;
}
function useWeb(config) {
  return config.mode === "web" || config.mode === "scraping";
}
function useFallback(config) {
  return config.mode === "auto";
}
function pickIconUrl(d) {
  if (d.icon_url?.trim()) return d.icon_url.trim();
  return d.icon?.original?.url?.trim() || d.icon?.thumbnail?.url?.trim() || void 0;
}
function packageMatchRank(packageName, query) {
  const pkg = packageName.toLowerCase();
  const q = query.toLowerCase();
  if (pkg === q) return 3;
  if (pkg.startsWith(q)) return 2;
  if (pkg.includes(q)) return 1;
  return 0;
}
function isPackageLikeQuery(query) {
  return /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(query);
}
function rankSearchResults(apps, query) {
  const q = query.toLowerCase().trim();
  const tokens = q.split(/[\s:._-]+/).filter((t) => t.length > 1);
  return apps.map((app, index) => {
    const name = app.name.toLowerCase();
    const pkg = app.packageName.toLowerCase();
    const brandInPkg = tokens.some((t) => pkg.includes(t)) || pkg.includes(q.replace(/[^a-z0-9]/g, ""));
    let score = 0;
    score += packageMatchRank(pkg, q) * 20;
    if (brandInPkg) score += 80;
    if (name === q) score += 25;
    else if (name.startsWith(q)) score += 20;
    else if (name.includes(q)) score += 12;
    const hasTextSignal = brandInPkg || name.includes(q) || tokens.some((t) => name.includes(t));
    if (hasTextSignal && index > 0 && index <= 6) score += 6 - index;
    return { app, score };
  }).sort((a, b) => b.score - a.score);
}
function extractPackageFromOpenConfig(openConfig) {
  const record = asRecord2(openConfig);
  if (!record) return void 0;
  const url = typeof record.url === "string" ? record.url : "";
  if (!url) return void 0;
  try {
    const parsed = new URL(url, "https://apkpure.com");
    const pkg = parsed.searchParams.get("package_name");
    return pkg?.trim() || void 0;
  } catch {
    return void 0;
  }
}
function versionType(value) {
  const normalized = value?.toLowerCase();
  return normalized === "xapk" || normalized === "apks" ? normalized : "apk";
}
function mapMobileVariant(entry) {
  const downloadUrl = entry.asset?.url?.trim();
  if (!downloadUrl) return null;
  return {
    downloadUrl,
    fileSize: entry.asset?.size === void 0 ? void 0 : String(entry.asset.size),
    type: versionType(entry.asset?.type),
    nativeCode: entry.native_code,
    sha256: entry.asset?.file_sha256
  };
}
function explainFailure(label, err) {
  const reason = err instanceof Error ? err.message : String(err);
  const hint = /proxy|connect|tunnel|socket|ENOTFOUND|ECONN|TLS|SSL/i.test(reason) ? " \u2014 run `apkpure doctor` to check the proxy and network" : "";
  return new Error(reason ? `${label} \u2014 ${reason}${hint}` : label);
}
function variantPriority(variant) {
  const nativeCode = variant.nativeCode?.map((value) => value.toLowerCase()) ?? [];
  if (nativeCode.some((value) => value === "universal" || value === "unlimited")) return 0;
  if (nativeCode.length > 1) return 1;
  if (variant.type === "apk") return 2;
  return 3;
}
function extractScreenshotUrls(screenshots) {
  if (!screenshots?.length) return void 0;
  const urls = screenshots.map(
    (item) => typeof item === "string" ? item : item.original?.url ?? item.thumbnail?.url ?? ""
  ).filter((url) => Boolean(url));
  return urls.length ? urls : void 0;
}
function mapMobileVersions(entries) {
  const grouped = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const version = entry.version_name?.trim();
    const versionCode = Number(entry.version_code);
    const variant = mapMobileVariant(entry);
    if (!version || !Number.isFinite(versionCode) || !variant) continue;
    const key = `${version}:${versionCode}`;
    const current = grouped.get(key);
    if (!current) {
      grouped.set(key, {
        version,
        versionCode,
        primary: variant,
        variants: [variant],
        updateDate: entry.update_date,
        whatsNew: entry.whatsnew
      });
      continue;
    }
    const duplicate = current.variants.some(
      (candidate) => candidate.downloadUrl === variant.downloadUrl && candidate.type === variant.type && JSON.stringify(candidate.nativeCode ?? []) === JSON.stringify(variant.nativeCode ?? [])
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
    ...release.variants.length > 1 ? { variants: release.variants } : {}
  }));
}
function asRecord2(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function firstString(record, ...keys) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}
function collectTrendingApps(value, apps, seen) {
  if (Array.isArray(value)) {
    for (const item of value) collectTrendingApps(item, apps, seen);
    return;
  }
  const record = asRecord2(value);
  if (!record) return;
  const nestedInfo = asRecord2(record.app_info) ?? asRecord2(record.appInfo);
  const info = nestedInfo ?? record;
  const packageName = firstString(info, "package_name", "packageName", "pkg_name", "pkgName");
  if (packageName && !seen.has(packageName)) {
    seen.add(packageName);
    const title = firstString(info, "title", "name", "app_name", "appName") || packageName;
    const iconUrl = firstString(info, "icon_url", "iconUrl", "icon") || firstString(asRecord2(asRecord2(info.icon)?.thumbnail) ?? {}, "url") || firstString(asRecord2(asRecord2(info.icon)?.original) ?? {}, "url");
    const rawUrl = firstString(info, "detail_url", "detailUrl", "url") || firstString(asRecord2(record.open_config) ?? {}, "url");
    const storeUrl = rawUrl && /apkpure\.[a-z]+\/\S+/.test(rawUrl) && !rawUrl.includes("/m/v3/") ? rawUrl : `https://apkpure.com/${packageName}`;
    apps.push({
      title,
      iconUrl,
      detailUrl: storeUrl,
      packageName
    });
  }
  for (const [key, child] of Object.entries(record)) {
    if (key === "app_info" || key === "appInfo") continue;
    collectTrendingApps(child, apps, seen);
  }
}
function normalizePackageName(packageName) {
  return packageName.replace(/\s+/g, "").trim();
}
var ApkPure = class {
  config;
  mobile;
  scraper;
  _initPromise;
  constructor(config) {
    const mode = normalizeMode(config?.mode ?? DEFAULT_CONFIG.mode);
    this.config = { ...DEFAULT_CONFIG, ...config, mode };
    this._initPromise = this._init(config);
    this.mobile = new MobileClient({ ...config, proxy: this.config.proxy });
    this.scraper = new ScrapingClient(this.config.timeout, this.config.proxy);
  }
  async _init(config) {
    if (!this.config.proxy) {
      const detected = await detectProxy();
      if (detected) {
        this.config.proxy = detected.url;
        this.mobile = new MobileClient({ ...config, proxy: detected.url });
        this.scraper = new ScrapingClient(this.config.timeout, detected.url);
      }
    }
  }
  async ensureReady() {
    await this._initPromise;
  }
  async search(query, page = 1) {
    query = query.trim();
    if (!query) return { apps: [], page };
    await this.ensureReady();
    if (useWeb(this.config)) {
      return this.scraper.search(query);
    }
    try {
      const resp = await this.mobile.search(query, page);
      const apps = [];
      const seen = /* @__PURE__ */ new Set();
      const missing = [];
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
            iconUrl: pickIconUrl(info),
            description: info.description_short,
            category: info.category,
            developer: info.developer,
            rating: info.rating
          });
        }
      }
      const candidates = missing.filter((m) => !seen.has(m.packageName)).slice(0, 8);
      if (candidates.length) {
        const details = await Promise.all(
          candidates.map(async ({ packageName }) => {
            try {
              const detail = await this.mobile.getDetail(packageName);
              return detail.app_detail ? {
                packageName: detail.app_detail.package_name || packageName,
                name: detail.app_detail.title || packageName,
                version: detail.app_detail.version_name ?? "",
                iconUrl: pickIconUrl(detail.app_detail),
                description: detail.app_detail.description_short,
                developer: detail.app_detail.developer,
                category: detail.app_detail.category ?? detail.app_detail.category_name,
                rating: detail.app_detail.review_stars === void 0 ? void 0 : String(detail.app_detail.review_stars)
              } : null;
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
      const ranked = rankSearchResults(apps, query);
      const relevant = ranked.filter((r) => r.score > 0);
      let scored = relevant;
      if (scored.length > 1) {
        const top = scored.slice(0, 8);
        const rest = scored.slice(8);
        const merged = await this.promoteOfficial(top);
        scored = [...merged, ...rest];
      }
      if (!scored.length && apps.length && isPackageLikeQuery(query)) {
        return { apps: [], page };
      }
      if (!scored.length) {
        return { apps: apps.slice(0, 1), page };
      }
      return { apps: scored.map((r) => r.app), page };
    } catch (err) {
      if (useFallback(this.config)) {
        return this.scraper.search(query);
      }
      throw explainFailure(`Search failed for "${query}"`, err);
    }
  }
  /**
   * Re-score the leading search results using the detail API's `is_official`
   * and `download_count`. An official app with millions of installs outranks a
   * same-named clone; a non-official app never outranks an official one. Detail
   * lookups are bounded and individually tolerated, so one failure just leaves
   * that candidate with its text score.
   */
  async promoteOfficial(candidates) {
    const lookups = await Promise.all(
      candidates.map(async (c) => {
        try {
          const d = (await this.mobile.getDetail(c.app.packageName)).app_detail;
          const installs = Number(d?.download_count ?? 0) || 0;
          const popularity = installs > 0 ? Math.min(40, Math.log10(installs) * 6) : 0;
          return {
            ...c,
            score: c.score + (d?.is_official ? 120 : 0) + popularity
          };
        } catch {
          return c;
        }
      })
    );
    return lookups.sort((a, b) => b.score - a.score);
  }
  async getInfo(packageName) {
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
        return null;
      }
      const gaps = [];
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
        iconUrl: pickIconUrl(d),
        description: d.description_short || d.description,
        developer: d.developer,
        rating: rating === void 0 || rating === null ? void 0 : String(rating),
        category: d.category ?? d.category_name,
        updateDate: d.update_date,
        requiresAndroid: d.requires_android,
        downloadUrl: d.asset?.url ?? "",
        fileType: d.asset?.type?.toLowerCase() ?? "apk",
        screenshots: extractScreenshotUrls(d.screenshots),
        nativeCode: d.native_code,
        fileSize: d.asset?.size === void 0 ? void 0 : Number(d.asset.size) || void 0,
        sha256: d.asset?.file_sha256
      };
    } catch (err) {
      if (useFallback(this.config)) {
        return this.scraper.getInfo(packageName);
      }
      throw explainFailure(`Get info failed for "${packageName}"`, err);
    }
  }
  async getVersions(packageName) {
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
        recordDrift(
          "versions",
          "GET /v3/get_app_his_version",
          "version_list.asset.url"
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
  async download(packageName, options) {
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
    let expectedSize = detail.fileSize;
    let expectedSha256 = detail.sha256;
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
      const size = target.fileSize ? Number(target.fileSize) : NaN;
      if (Number.isFinite(size) && size > 0) expectedSize = size;
      expectedSha256 = target.sha256 ?? expectedSha256;
    }
    if (options.version && options.version !== detail.version && !expectedSha256) {
      expectedSize = void 0;
    }
    return downloadApk(downloadUrl, packageName, version, fileType, {
      ...options,
      expectedSize: options.expectedSize ?? expectedSize,
      expectedSha256: options.expectedSha256 ?? expectedSha256,
      // CDN links are signed and short-lived; on a retry, re-ask the API for a
      // fresh URL instead of hammering an expired one.
      refreshUrl: options.refreshUrl ?? (async () => {
        try {
          const fresh = await this.mobile.getDetail(packageName);
          return fresh.app_detail?.asset?.url;
        } catch {
          return void 0;
        }
      })
    }, this.config.proxy);
  }
  async trending() {
    await this.ensureReady();
    if (useWeb(this.config)) return this.scraper.trending();
    try {
      const response = await this.mobile.getTrending(1, 10);
      const apps = [];
      collectTrendingApps(response, apps, /* @__PURE__ */ new Set());
      if (apps.length > 0) return apps;
      recordDrift("trending", "GET /v3/get_top", "data.0.data");
    } catch {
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
};

// src/workflows.ts
var BUILT_IN_WORKFLOWS = {
  // ---- Search-based workflows ----
  "search-and-download": {
    name: "search-and-download",
    description: "Search for an app by name, pick the best match, and download its APK/XAPK",
    steps: [
      { action: "search", input: { query: "{{query}}" }, outputKey: "searchResult" },
      { action: "download", input: { package: "{{searchResult.packageName}}" }, outputKey: "downloadResult" }
    ]
  },
  "download-by-name": {
    name: "download-by-name",
    description: "Download an app by its human-readable name (e.g. 'WeChat', 'Telegram') to the default directory",
    steps: [
      { action: "search", input: { query: "{{query}}" }, outputKey: "searchResult" },
      { action: "download", input: { package: "{{searchResult.packageName}}" }, outputKey: "downloadResult" }
    ]
  },
  "search-and-info": {
    name: "search-and-info",
    description: "Search for an app by name and get its detailed info in one step",
    steps: [
      { action: "search", input: { query: "{{query}}" }, outputKey: "searchResult" },
      { action: "info", input: { package: "{{searchResult.packageName}}" }, outputKey: "appInfo" }
    ]
  },
  "search-and-report": {
    name: "search-and-report",
    description: "Search for an app, then get full report (info + all versions) without needing the package name",
    steps: [
      { action: "search", input: { query: "{{query}}" }, outputKey: "searchResult" },
      { action: "info", input: { package: "{{searchResult.packageName}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{searchResult.packageName}}" }, outputKey: "versions" }
    ]
  },
  // ---- Package-based workflows ----
  "app-report": {
    name: "app-report",
    description: "Get a full report for an app: info + all available versions",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{package}}" }, outputKey: "versions" }
    ]
  },
  "download-latest": {
    name: "download-latest",
    description: "Download the latest version of an app by package name, with app info included in the result",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "download", input: { package: "{{package}}" }, outputKey: "downloadResult" }
    ]
  },
  "download-version": {
    name: "download-version",
    description: "Download a specific version of an app by package name and version string",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "download", input: { package: "{{package}}", version: "{{version}}" }, outputKey: "downloadResult" }
    ]
  },
  "verify-and-download": {
    name: "verify-and-download",
    description: "Verify an app exists and get its info before downloading \u2014 ensures the package name is valid",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "download", input: { package: "{{package}}" }, outputKey: "downloadResult" }
    ]
  },
  "info-and-versions": {
    name: "info-and-versions",
    description: "Get app info and all available versions (alias for app-report)",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{package}}" }, outputKey: "versions" }
    ]
  },
  // ---- Discovery workflows ----
  "trending-and-info": {
    name: "trending-and-info",
    description: "List trending apps (first page of trending results)",
    steps: [
      { action: "trending", input: {}, outputKey: "trendingResult" }
    ]
  },
  // ---- Batch / Multi-app workflows ----
  "batch-download": {
    name: "batch-download",
    description: "Download multiple apps by package names (comma-separated). Get info for each, then download all.",
    steps: [
      { action: "batch-info", input: { packages: "{{packages}}" }, outputKey: "batchInfo" },
      { action: "batch-download", input: { packages: "{{packages}}" }, outputKey: "batchResults" }
    ]
  },
  // ---- Intelligence / Analysis workflows ----
  "app-intelligence": {
    name: "app-intelligence",
    description: "Deep intelligence report: full info + all versions + file type analysis \u2014 everything a reverse engineer needs",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{package}}" }, outputKey: "versions" }
    ]
  },
  "search-intelligence": {
    name: "search-intelligence",
    description: "Search by name and get a deep intelligence report \u2014 no package name needed",
    steps: [
      { action: "search", input: { query: "{{query}}" }, outputKey: "searchResult" },
      { action: "info", input: { package: "{{searchResult.packageName}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{searchResult.packageName}}" }, outputKey: "versions" }
    ]
  },
  // ---- Version analysis workflows ----
  "version-audit": {
    name: "version-audit",
    description: "Audit all versions of an app \u2014 list versions with version codes, file types, and sizes for diff analysis",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{package}}" }, outputKey: "versions" }
    ]
  },
  "download-oldest": {
    name: "download-oldest",
    description: "Download the oldest available version of an app \u2014 useful for finding vulnerabilities in early releases",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{package}}" }, outputKey: "versions" },
      { action: "download", input: { package: "{{package}}", version: "{{oldestVersion}}" }, outputKey: "downloadResult" }
    ]
  },
  // ---- Quick lookup workflows ----
  "quick-lookup": {
    name: "quick-lookup",
    description: "Quick lookup: search by name and return key metadata (name, package, version, developer, category)",
    steps: [
      { action: "search", input: { query: "{{query}}" }, outputKey: "searchResult" },
      { action: "info", input: { package: "{{searchResult.packageName}}" }, outputKey: "appInfo" }
    ]
  },
  "check-update": {
    name: "check-update",
    description: "Check if an app has a newer version available \u2014 compare current version against latest",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{package}}" }, outputKey: "versions" }
    ]
  },
  // ---- Security & RE workflows ----
  "security-scan": {
    name: "security-scan",
    description: "Security-oriented scan: download latest + get all versions for vulnerability analysis",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{package}}" }, outputKey: "versions" },
      { action: "download", input: { package: "{{package}}" }, outputKey: "downloadResult" }
    ]
  },
  "download-and-verify": {
    name: "download-and-verify",
    description: "Download an APK and return its SHA256 hash with file metadata for integrity verification",
    steps: [
      { action: "download", input: { package: "{{package}}", version: "{{version}}" }, outputKey: "downloadResult" }
    ]
  },
  // ---- Comparison workflows ----
  "compare-versions": {
    name: "compare-versions",
    description: "Get version history with version codes to identify major/minor/patch jumps for diff targeting",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" },
      { action: "versions", input: { package: "{{package}}" }, outputKey: "versions" }
    ]
  },
  // ---- Discovery & exploration workflows ----
  "explore-category": {
    name: "explore-category",
    description: "Search for apps in a specific category and return structured info for the top results",
    steps: [
      { action: "search", input: { query: "{{query}}" }, outputKey: "searchData" }
    ]
  },
  "batch-info": {
    name: "batch-info",
    description: "Get detailed info for multiple apps by package names (comma-separated) without downloading",
    steps: [
      { action: "batch-info", input: { packages: "{{packages}}" }, outputKey: "batchInfo" }
    ]
  },
  // ---- Package validation workflows ----
  "validate-package": {
    name: "validate-package",
    description: "Check if a package name is valid and the app exists on APKPure \u2014 returns app name and basic metadata",
    steps: [
      { action: "info", input: { package: "{{package}}" }, outputKey: "appInfo" }
    ]
  },
  "batch-validate": {
    name: "batch-validate",
    description: "Validate multiple package names at once \u2014 returns which exist and which don't",
    steps: [
      { action: "batch-info", input: { packages: "{{packages}}" }, outputKey: "batchInfo" }
    ]
  }
};
function pickBestMatch(apps, query) {
  if (!apps.length) return void 0;
  const q = (query ?? "").trim().toLowerCase();
  if (!q) return apps[0];
  const tokens = q.split(/[\s:]+/).filter((t) => t.length > 1);
  const score = (a) => {
    const name = a.name.trim().toLowerCase();
    const pkg = a.packageName.toLowerCase();
    let s = 0;
    if (name === q) s += 40;
    else if (name.startsWith(q)) s += 25;
    else if (name.includes(q)) s += 10;
    for (const t of tokens) {
      if (pkg.includes(t)) s += 20;
      else if (name.includes(t)) s += 5;
    }
    return s;
  };
  let best = apps[0];
  let bestScore = -1;
  for (const app of apps) {
    const cur = score(app);
    if (cur > bestScore) {
      best = app;
      bestScore = cur;
    }
  }
  return best;
}
function resolveTemplate(template, ctx) {
  if (typeof template === "string") {
    const match = template.match(/^\{\{(\w+(?:\.\w+)*)\}\}$/);
    if (match) {
      const keys = match[1].split(".");
      let val = ctx;
      for (const k of keys) {
        if (val && typeof val === "object") val = val[k];
        else return template;
      }
      return val === void 0 || val === null ? void 0 : val;
    }
    return template.replace(/\{\{(\w+(?:\.\w+)*)\}\}/g, (_, path) => {
      const keys = path.split(".");
      let val = ctx;
      for (const k of keys) {
        if (val && typeof val === "object") val = val[k];
        else return "";
      }
      return String(val ?? "");
    });
  }
  if (Array.isArray(template)) return template.map((v) => resolveTemplate(v, ctx));
  if (template && typeof template === "object") {
    const result = {};
    for (const [k, v] of Object.entries(template)) {
      result[k] = resolveTemplate(v, ctx);
    }
    return result;
  }
  return template;
}
async function executeStep(sdk, step, ctx, outputDir) {
  const resolved = resolveTemplate(step.input, ctx);
  try {
    switch (step.action) {
      case "search": {
        const query = resolved.query;
        if (!query) return { success: false, error: "query is required" };
        const result = await sdk.search(query);
        if (result.apps.length === 0) {
          return { success: false, error: `No apps found for "${query}"` };
        }
        return { success: true, data: result };
      }
      case "info": {
        const pkg = resolved.package;
        if (!pkg) return { success: false, error: "package is required" };
        const detail = await sdk.getInfo(pkg);
        if (!detail) return { success: false, error: `App not found: ${pkg}` };
        return { success: true, data: detail };
      }
      case "download": {
        const pkg = resolved.package;
        if (!pkg) return { success: false, error: "package is required" };
        const result = await sdk.download(pkg, {
          outputDir: resolved.outputDir ?? outputDir,
          version: resolved.version
        });
        return { success: true, data: result };
      }
      case "versions": {
        const pkg = resolved.package;
        if (!pkg) return { success: false, error: "package is required" };
        const versions = await sdk.getVersions(pkg);
        return { success: true, data: versions };
      }
      case "trending": {
        const apps = await sdk.trending();
        return { success: true, data: apps };
      }
      case "batch-info": {
        const packagesRaw = resolved.packages;
        if (!packagesRaw) return { success: false, error: "packages is required" };
        const packages = packagesRaw.split(",").map((p) => p.trim()).filter(Boolean);
        if (packages.length === 0) return { success: false, error: "no valid package names" };
        const results = [];
        for (const pkg of packages) {
          try {
            const detail = await sdk.getInfo(pkg);
            if (detail) {
              results.push({ package: pkg, valid: true, info: detail });
            } else {
              results.push({ package: pkg, valid: false, error: "App not found" });
            }
          } catch (err) {
            results.push({
              package: pkg,
              valid: false,
              error: err instanceof Error ? err.message : String(err)
            });
          }
        }
        return { success: true, data: results };
      }
      case "batch-download": {
        const packagesRaw = resolved.packages;
        if (!packagesRaw) return { success: false, error: "packages is required" };
        const packages = packagesRaw.split(",").map((p) => p.trim()).filter(Boolean);
        if (packages.length === 0) return { success: false, error: "no valid package names" };
        const results = [];
        for (const pkg of packages) {
          try {
            const result = await sdk.download(pkg, { outputDir });
            results.push({ package: pkg, result });
          } catch (err) {
            results.push({ package: pkg, error: err instanceof Error ? err.message : String(err) });
          }
        }
        const allSuccess = results.every((r) => r.result);
        return { success: allSuccess, data: results };
      }
      default:
        return { success: false, error: `Unknown action: ${step.action}` };
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
async function runWorkflow(workflowName, params, options) {
  const definition = BUILT_IN_WORKFLOWS[workflowName];
  if (!definition) {
    return {
      workflow: workflowName,
      success: false,
      steps: [],
      error: `Unknown workflow: ${workflowName}. Available: ${Object.keys(BUILT_IN_WORKFLOWS).join(", ")}`
    };
  }
  const sdk = new ApkPure({
    mode: options?.mode ?? "android",
    proxy: options?.proxy
  });
  const outputDir = options?.outputDir ?? DEFAULT_DOWNLOAD_DIR;
  const ctx = { ...params };
  for (const key of ["version", "currentVersion", "packages", "package", "query"]) {
    if (ctx[key] === "") delete ctx[key];
  }
  const stepResults = [];
  for (const step of definition.steps) {
    const result = await executeStep(sdk, step, ctx, outputDir);
    stepResults.push({ action: step.action, ...result });
    if (!result.success) {
      const tolerant = workflowName === "validate-package" && step.action === "info" && /App not found/i.test(result.error ?? "");
      if (tolerant) continue;
      return {
        workflow: workflowName,
        success: false,
        steps: stepResults,
        error: `Step "${step.action}" failed: ${result.error}`
      };
    }
    if (step.outputKey && result.data) {
      ctx[step.outputKey] = result.data;
      if (step.action === "search" && step.outputKey === "searchResult") {
        const searchResult = result.data;
        const chosen = pickBestMatch(searchResult.apps, params.query);
        if (chosen) ctx.searchResult = chosen;
      }
      if (step.action === "versions" && Array.isArray(result.data) && result.data.length > 0) {
        const versions = result.data;
        ctx.oldestVersion = versions[versions.length - 1].version;
        ctx.latestVersion = versions[0].version;
        ctx.versionCount = versions.length;
        ctx.versionsAvailable = versions.length;
      }
    }
  }
  const lastData = stepResults[stepResults.length - 1]?.data;
  let output = lastData;
  switch (workflowName) {
    case "search-and-download":
    case "download-by-name": {
      const dl = ctx.downloadResult;
      const sr = ctx.searchResult;
      if (dl && sr) {
        output = {
          app: sr.name,
          packageName: dl.packageName,
          version: dl.version,
          fileType: dl.fileType,
          filePath: dl.filePath,
          fileSize: dl.fileSize,
          sha256: dl.sha256
        };
      }
      break;
    }
    case "search-and-info": {
      const sr = ctx.searchResult;
      const info = ctx.appInfo;
      if (sr && info) {
        output = {
          searchMatch: sr.name,
          packageName: sr.packageName,
          ...info
        };
      }
      break;
    }
    case "search-and-report": {
      const sr = ctx.searchResult;
      if (sr) {
        output = {
          searchMatch: sr.name,
          packageName: sr.packageName,
          appInfo: ctx.appInfo,
          versions: ctx.versions
        };
      }
      break;
    }
    case "app-report":
    case "info-and-versions": {
      output = { appInfo: ctx.appInfo, versions: ctx.versions };
      break;
    }
    case "download-latest":
    case "verify-and-download": {
      const info = ctx.appInfo;
      const dl = ctx.downloadResult;
      if (info && dl) {
        output = {
          app: info.name,
          packageName: dl.packageName,
          version: dl.version,
          fileType: dl.fileType,
          filePath: dl.filePath,
          fileSize: dl.fileSize,
          sha256: dl.sha256,
          developer: info.developer,
          updateDate: info.updateDate
        };
      }
      break;
    }
    case "download-version": {
      const info = ctx.appInfo;
      const dl = ctx.downloadResult;
      if (info && dl) {
        output = {
          app: info.name,
          packageName: dl.packageName,
          requestedVersion: params.version,
          actualVersion: dl.version,
          filePath: dl.filePath,
          fileSize: dl.fileSize,
          sha256: dl.sha256
        };
      }
      break;
    }
    case "trending-and-info": {
      output = ctx.trendingResult;
      break;
    }
    case "batch-download": {
      output = { results: ctx.batchResults };
      break;
    }
    case "app-intelligence": {
      const info = ctx.appInfo;
      const versions = ctx.versions;
      output = {
        appInfo: ctx.appInfo,
        versions,
        versionCount: ctx.versionCount,
        latestVersion: ctx.latestVersion,
        oldestVersion: ctx.oldestVersion,
        fileTypes: versions ? [...new Set(versions.map((v) => v.type))] : []
      };
      break;
    }
    case "search-intelligence": {
      const sr = ctx.searchResult;
      const versions = ctx.versions;
      output = {
        searchMatch: sr?.name,
        packageName: sr?.packageName,
        appInfo: ctx.appInfo,
        versions,
        versionCount: ctx.versionCount,
        latestVersion: ctx.latestVersion,
        oldestVersion: ctx.oldestVersion,
        fileTypes: versions ? [...new Set(versions.map((v) => v.type))] : []
      };
      break;
    }
    case "version-audit": {
      const info = ctx.appInfo;
      const versions = ctx.versions;
      output = {
        packageName: info?.packageName,
        currentVersion: info?.version,
        versionCount: ctx.versionCount,
        latestVersion: ctx.latestVersion,
        oldestVersion: ctx.oldestVersion,
        versions: versions?.map((v) => ({
          version: v.version,
          versionCode: v.versionCode,
          type: v.type
        }))
      };
      break;
    }
    case "download-oldest": {
      const info = ctx.appInfo;
      const dl = ctx.downloadResult;
      const versionsAvailable = ctx.versionsAvailable ?? 0;
      if (info && dl) {
        output = {
          app: info.name,
          packageName: dl.packageName,
          version: dl.version,
          fileType: dl.fileType,
          filePath: dl.filePath,
          fileSize: dl.fileSize,
          sha256: dl.sha256,
          // The version-history endpoint returns only a recent window (often ~20
          // releases), so "oldest" means the oldest *listed*, not the app's
          // first-ever release. Say so, or a vuln-research caller will assume
          // it has the earliest build.
          note: `Oldest version in the available window (${versionsAvailable} releases listed, not the app's first release); older builds are not served by this endpoint.`
        };
      }
      break;
    }
    case "quick-lookup": {
      const sr = ctx.searchResult;
      const info = ctx.appInfo;
      if (sr && info) {
        output = {
          name: info.name,
          packageName: info.packageName,
          version: info.version,
          developer: info.developer,
          category: info.category,
          rating: info.rating,
          updateDate: info.updateDate,
          fileType: info.fileType
        };
      }
      break;
    }
    case "check-update": {
      const info = ctx.appInfo;
      const versions = ctx.versions;
      const currentVersion = params.currentVersion;
      const latestAvailable = ctx.latestVersion;
      output = {
        packageName: info?.packageName,
        currentVersion: currentVersion ?? info?.version,
        latestAvailable,
        updateAvailable: latestAvailable !== void 0 && latestAvailable !== (currentVersion ?? info?.version),
        versionCount: ctx.versionCount
      };
      break;
    }
    case "security-scan": {
      const info = ctx.appInfo;
      const versions = ctx.versions;
      const dl = ctx.downloadResult;
      output = {
        packageName: info?.packageName,
        app: info?.name,
        currentVersion: info?.version,
        developer: info?.developer,
        versionCount: ctx.versionCount,
        latestVersion: ctx.latestVersion,
        oldestVersion: ctx.oldestVersion,
        fileTypes: versions ? [...new Set(versions.map((v) => v.type))] : [],
        downloadedFile: dl ? {
          filePath: dl.filePath,
          fileSize: dl.fileSize,
          fileType: dl.fileType,
          sha256: dl.sha256
        } : void 0
      };
      break;
    }
    case "download-and-verify": {
      const dl = ctx.downloadResult;
      if (dl) {
        output = {
          packageName: dl.packageName,
          version: dl.version,
          fileType: dl.fileType,
          filePath: dl.filePath,
          fileSize: dl.fileSize,
          sha256: dl.sha256,
          verified: true
        };
      }
      break;
    }
    case "compare-versions": {
      const info = ctx.appInfo;
      const versions = ctx.versions;
      const versionJumps = [];
      if (versions && versions.length > 1) {
        for (let i = 0; i < versions.length - 1; i++) {
          versionJumps.push({
            from: versions[i + 1].version,
            to: versions[i].version,
            codeDelta: versions[i].versionCode - versions[i + 1].versionCode
          });
        }
      }
      output = {
        packageName: info?.packageName,
        currentVersion: info?.version,
        versionCount: ctx.versionCount,
        latestVersion: ctx.latestVersion,
        oldestVersion: ctx.oldestVersion,
        versionJumps,
        versions: versions?.map((v) => ({
          version: v.version,
          versionCode: v.versionCode,
          type: v.type
        }))
      };
      break;
    }
    case "explore-category": {
      const searchData = ctx.searchData;
      const apps = searchData?.apps ?? [];
      output = {
        query: params.query,
        totalResults: apps.length,
        apps: apps.map((a) => ({
          name: a.name,
          packageName: a.packageName,
          version: a.version,
          developer: a.developer,
          category: a.category,
          rating: a.rating
        }))
      };
      break;
    }
    case "batch-info": {
      output = { results: ctx.batchInfo };
      break;
    }
    case "validate-package": {
      const info = ctx.appInfo;
      output = {
        packageName: info?.packageName ?? params.package,
        valid: !!info,
        name: info?.name,
        version: info?.version,
        developer: info?.developer
      };
      if (!info) {
      }
      break;
    }
    case "batch-validate": {
      const batchInfo = ctx.batchInfo;
      output = {
        results: batchInfo?.map((r) => ({
          package: r.package,
          valid: r.valid ?? !!r.info,
          name: r.info?.name
        })),
        total: batchInfo?.length ?? 0,
        valid: batchInfo?.filter((r) => r.valid ?? !!r.info).length ?? 0,
        invalid: batchInfo?.filter((r) => !(r.valid ?? !!r.info)).length ?? 0
      };
      break;
    }
  }
  return {
    workflow: workflowName,
    success: true,
    steps: stepResults,
    output
  };
}
function listWorkflows() {
  return Object.values(BUILT_IN_WORKFLOWS);
}

// src/skill-handler.ts
async function handleSkillRequest(req, callbacks = {}) {
  try {
    switch (req.action) {
      case "workflow": {
        if (!req.workflow) return { success: false, error: "workflow name is required" };
        const result = await runWorkflow(req.workflow, req.params ?? {}, {
          mode: req.mode ?? "android",
          proxy: req.proxy,
          outputDir: req.outputDir
        });
        return { success: result.success, data: result.output, error: result.error };
      }
      case "list-workflows": {
        const workflows = listWorkflows();
        return { success: true, data: workflows };
      }
      default: {
        const sdk = new ApkPure({
          mode: req.mode ?? "android",
          proxy: req.proxy
        });
        switch (req.action) {
          case "search": {
            if (!req.query) throw new Error("query is required for search");
            const result = await sdk.search(req.query);
            return { success: true, data: result };
          }
          case "info": {
            if (!req.package) throw new Error("package is required for info");
            const detail = await sdk.getInfo(req.package);
            if (!detail) throw new Error(`App not found: ${req.package}`);
            return { success: true, data: detail };
          }
          case "download": {
            if (!req.package) throw new Error("package is required for download");
            if (!req.outputDir) req.outputDir = DEFAULT_DOWNLOAD_DIR;
            const result = await sdk.download(req.package, {
              outputDir: req.outputDir,
              version: req.version,
              onProgress: callbacks.onProgress
            });
            return { success: true, data: result };
          }
          case "trending": {
            const apps = await sdk.trending();
            return { success: true, data: apps };
          }
          case "versions": {
            if (!req.package) throw new Error("package is required for versions");
            const versions = await sdk.getVersions(req.package);
            return { success: true, data: versions };
          }
          default:
            return { success: false, error: `Unknown action: ${req.action}` };
        }
      }
    }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// src/server.ts
var API_SCHEMA = {
  version: "1",
  endpoints: [
    { method: "POST", path: "/api/action", description: "Execute an action; body is SkillRequest JSON" },
    { method: "GET", path: "/api/state", description: "Full current UI state snapshot" },
    { method: "GET", path: "/api/status", description: "Health check; returns port, clients, defaultDir" },
    { method: "GET", path: "/api/events", description: "SSE stream of state/progress events" },
    { method: "GET", path: "/api/schema", description: "This schema document" }
  ],
  actions: [
    { action: "search", required: ["query"], optional: [], description: "Search apps by keyword; results appear in state.searchResults" },
    { action: "info", required: ["package"], optional: [], description: "Get app detail; result appears in state.selectedDetail" },
    { action: "versions", required: ["package"], optional: [], description: "List all versions; result appears in state.selectedVersions" },
    { action: "trending", required: [], optional: [], description: "Get trending apps; result appears in state.trendingApps" },
    { action: "download", required: ["package"], optional: ["outputDir", "version"], description: "Download APK/XAPK; progress via SSE download:progress events" },
    { action: "workflow", required: ["workflow"], optional: ["params"], description: "Run a named workflow" },
    { action: "list-workflows", required: [], optional: [], description: "List all available workflows" }
  ],
  events: [
    { type: "connected", description: "Fired on SSE connect; payload is full ServerState" },
    { type: "state:updated", description: "Fired after any action; payload is full ServerState" },
    { type: "download:progress", description: "Fired during download; payload: {packageName,downloaded,total,percent}" },
    { type: "action:start", description: "Fired when an action begins; payload: {action}" },
    { type: "action:complete", description: "Fired when an action finishes; payload: {action,result}" },
    { type: "action:error", description: "Fired on action failure; payload: {action,error}" }
  ]
};
var ApkPureServer = class {
  port;
  sseClients = [];
  state = {
    lastQuery: "",
    searchResults: [],
    trendingApps: [],
    selectedPackage: "",
    selectedDetail: null,
    selectedVersions: [],
    downloadProgress: null,
    history: [],
    error: "",
    activeAction: ""
  };
  constructor(port = 13456) {
    this.port = port;
  }
  // ── SSE broadcast ──────────────────────────────────────────────────────────
  broadcast(event) {
    const data = `data: ${JSON.stringify(event)}

`;
    this.sseClients = this.sseClients.filter((res) => {
      try {
        res.write(data);
        return true;
      } catch {
        return false;
      }
    });
  }
  patchState(partial) {
    Object.assign(this.state, partial);
    this.broadcast({ type: "state:updated", payload: this.state });
  }
  // ── HTTP helpers ───────────────────────────────────────────────────────────
  cors(res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  json(res, status, body) {
    this.cors(res);
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  }
  readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
      req.on("error", reject);
    });
  }
  // ── Action handler (core logic) ────────────────────────────────────────────
  async handleAction(req, res) {
    let body;
    try {
      body = await this.readBody(req);
    } catch {
      this.json(res, 400, { success: false, error: "failed to read request body" });
      return;
    }
    let skillReq;
    try {
      skillReq = JSON.parse(body);
    } catch {
      this.json(res, 400, { success: false, error: "invalid JSON body" });
      return;
    }
    this.patchState({ error: "", activeAction: skillReq.action });
    this.broadcast({ type: "action:start", payload: { action: skillReq.action } });
    const callbacks = skillReq.action === "download" ? {
      onProgress: (downloaded, total) => {
        const percent = total > 0 ? Math.round(downloaded / total * 100) : 0;
        const progress = { packageName: skillReq.package ?? "", downloaded, total, percent };
        this.state.downloadProgress = progress;
        this.broadcast({ type: "download:progress", payload: progress });
      }
    } : {};
    let result;
    try {
      result = await handleSkillRequest(skillReq, callbacks);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      this.patchState({ error, downloadProgress: null, activeAction: "" });
      this.broadcast({ type: "action:error", payload: { action: skillReq.action, error } });
      this.json(res, 500, { success: false, error });
      return;
    }
    if (result.success) {
      if (skillReq.action === "search") {
        const data = result.data;
        this.patchState({
          lastQuery: skillReq.query ?? "",
          searchResults: data?.apps ?? [],
          trendingApps: [],
          selectedPackage: "",
          selectedDetail: null,
          selectedVersions: [],
          activeAction: ""
        });
      } else if (skillReq.action === "trending") {
        this.patchState({
          trendingApps: result.data,
          searchResults: [],
          lastQuery: "",
          activeAction: ""
        });
      } else if (skillReq.action === "info") {
        this.patchState({ selectedPackage: skillReq.package ?? "", selectedDetail: result.data, activeAction: "" });
      } else if (skillReq.action === "versions") {
        this.patchState({ selectedVersions: result.data, activeAction: "" });
      } else if (skillReq.action === "download") {
        const dl = result.data;
        const record = {
          ...dl,
          timestamp: Date.now(),
          appName: this.state.selectedDetail?.name ?? dl.packageName
        };
        this.patchState({
          downloadProgress: null,
          history: [record, ...this.state.history].slice(0, 50),
          activeAction: ""
        });
      } else {
        this.patchState({ activeAction: "" });
      }
    } else {
      this.patchState({ error: result.error ?? "unknown error", downloadProgress: null, activeAction: "" });
    }
    if (result.success) {
      this.broadcast({ type: "action:complete", payload: { action: skillReq.action, result } });
    } else {
      this.broadcast({
        type: "action:error",
        payload: { action: skillReq.action, error: result.error ?? "unknown error" }
      });
    }
    this.json(res, result.success ? 200 : 422, result);
  }
  // ── SSE endpoint ───────────────────────────────────────────────────────────
  handleEvents(res) {
    this.cors(res);
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    });
    res.write(`data: ${JSON.stringify({ type: "connected", payload: this.state })}

`);
    this.sseClients.push(res);
    const cleanup = () => {
      this.sseClients = this.sseClients.filter((c) => c !== res);
    };
    res.on("close", cleanup);
    res.on("error", cleanup);
    res.req?.on?.("aborted", cleanup);
    res.req?.on?.("close", cleanup);
  }
  // ── Static GUI ─────────────────────────────────────────────────────────────
  serveGui(res) {
    this.cors(res);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(GUI_HTML);
  }
  // ── Server start ───────────────────────────────────────────────────────────
  start() {
    return new Promise((resolve, reject) => {
      const server = (0, import_node_http.createServer)(async (req, res) => {
        const url = req.url ?? "/";
        const method = req.method ?? "GET";
        if (method === "OPTIONS") {
          this.cors(res);
          res.writeHead(204);
          res.end();
          return;
        }
        if ((url === "/" || url === "/gui") && method === "GET") {
          this.serveGui(res);
          return;
        }
        if (url === "/api/status" && method === "GET") {
          this.json(res, 200, { ok: true, port: this.port, clients: this.sseClients.length, defaultDir: DEFAULT_DOWNLOAD_DIR });
          return;
        }
        if (url === "/api/state" && method === "GET") {
          this.json(res, 200, this.state);
          return;
        }
        if (url === "/api/schema" && method === "GET") {
          this.json(res, 200, API_SCHEMA);
          return;
        }
        if (url === "/api/events" && method === "GET") {
          this.handleEvents(res);
          return;
        }
        if (url === "/api/action" && method === "POST") {
          await this.handleAction(req, res);
          return;
        }
        this.json(res, 404, { error: "not found" });
      });
      server.once("error", (err) => {
        reject(
          err.code === "EADDRINUSE" ? new Error(
            `Port ${this.port} is already in use. Another \`apkpure serve\` may be running; pass a different --port (e.g. apkpure serve --port ${this.port + 1}).`
          ) : err
        );
      });
      server.listen(this.port, "127.0.0.1", () => resolve());
    });
  }
};
async function startServer(port) {
  const srv = new ApkPureServer(port);
  await srv.start();
  const p = port ?? 13456;
  console.log(`APKPure GUI server  \u2192  http://127.0.0.1:${p}`);
  console.log();
  console.log(`GUI (browser):        http://127.0.0.1:${p}/`);
  console.log("Agent API:");
  console.log(`  POST http://127.0.0.1:${p}/api/action   (SkillRequest JSON)`);
  console.log(`  GET  http://127.0.0.1:${p}/api/events   (SSE \u2014 state updates)`);
  console.log(`  GET  http://127.0.0.1:${p}/api/state    (current UI state snapshot)`);
  console.log(`  GET  http://127.0.0.1:${p}/api/status   (health check)`);
  console.log(`  GET  http://127.0.0.1:${p}/api/schema   (available actions & event types)`);
}
var GUI_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>APKPure</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#0f1117;--surface:#1a1d27;--surface2:#22263a;--border:#2d3250;
  --accent:#4f8ef7;--accent2:#7c5cff;--text:#e2e8f0;--muted:#8892a4;
  --green:#34d399;--red:#f87171;--yellow:#fbbf24;--orange:#fb923c;
  --radius:10px;--font:'Inter',system-ui,sans-serif;
}
body{background:var(--bg);color:var(--text);font-family:var(--font);
  display:grid;grid-template-columns:340px 1fr;grid-template-rows:56px 1fr;
  height:100vh;overflow:hidden}
/* Header */
header{grid-column:1/-1;background:var(--surface);border-bottom:1px solid var(--border);
  display:flex;align-items:center;padding:0 20px;gap:12px}
header h1{font-size:17px;font-weight:700;letter-spacing:-.3px}
header h1 span{color:var(--accent)}
.dot{width:8px;height:8px;border-radius:50%;background:var(--muted);flex-shrink:0}
.dot.live{background:var(--green);box-shadow:0 0 6px var(--green)}
#conn-label{font-size:12px;color:var(--muted)}
/* Agent activity badge */
#agent-badge{display:none;align-items:center;gap:6px;background:rgba(251,146,60,.12);
  border:1px solid rgba(251,146,60,.35);border-radius:20px;padding:3px 10px;
  font-size:12px;color:var(--orange);margin-left:4px}
#agent-badge.show{display:flex}
.spinner{width:10px;height:10px;border:2px solid rgba(251,146,60,.3);
  border-top-color:var(--orange);border-radius:50%;animation:spin .7s linear infinite;flex-shrink:0}
@keyframes spin{to{transform:rotate(360deg)}}
/* Left panel */
#left{background:var(--surface);border-right:1px solid var(--border);
  display:flex;flex-direction:column;overflow:hidden}
/* Tabs */
.tabs{display:flex;border-bottom:1px solid var(--border)}
.tab{flex:1;padding:10px;font-size:12px;font-weight:600;text-align:center;
  cursor:pointer;color:var(--muted);border-bottom:2px solid transparent;
  text-transform:uppercase;letter-spacing:.5px;transition:color .15s,border-color .15s}
.tab:hover{color:var(--text)}
.tab.active{color:var(--accent);border-bottom-color:var(--accent)}
#search-bar{padding:10px;border-bottom:1px solid var(--border);display:flex;gap:8px}
#q{flex:1;background:var(--surface2);border:1px solid var(--border);border-radius:8px;
  padding:8px 12px;color:var(--text);font-size:14px;outline:none}
#q:focus{border-color:var(--accent)}
#search-btn{background:var(--accent);border:none;border-radius:8px;padding:8px 14px;
  color:#fff;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
#search-btn:hover{opacity:.88}
#results{flex:1;overflow-y:auto;padding:8px}
.app-card{padding:10px 12px;border-radius:8px;cursor:pointer;transition:background .15s;
  display:flex;align-items:center;gap:10px}
.app-card:hover{background:var(--surface2)}
.app-card.selected{background:var(--surface2);border-left:3px solid var(--accent)}
.app-icon{width:40px;height:40px;border-radius:8px;object-fit:cover;background:var(--surface2);flex-shrink:0}
.app-icon-placeholder{width:40px;height:40px;border-radius:8px;background:var(--surface2);
  display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:18px;flex-shrink:0}
.app-meta{min-width:0}
.app-name{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.app-pkg{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.app-ver{font-size:11px;color:var(--accent)}
.empty{padding:32px;text-align:center;color:var(--muted);font-size:13px}
/* Trending panel */
#trending-panel{flex:1;overflow-y:auto;padding:8px;display:none}
#trending-panel.show{display:block}
.trending-load-btn{width:100%;background:var(--surface2);border:1px solid var(--border);
  border-radius:8px;padding:10px;color:var(--text);font-size:13px;cursor:pointer;
  font-weight:600;margin-bottom:8px}
.trending-load-btn:hover{border-color:var(--accent);color:var(--accent)}
.trend-card{padding:10px 12px;border-radius:8px;cursor:pointer;transition:background .15s;
  display:flex;align-items:center;gap:10px}
.trend-card:hover{background:var(--surface2)}
.trend-title{font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.trend-hint{font-size:11px;color:var(--muted);margin-top:2px}
/* Right panel */
#right{display:flex;flex-direction:column;overflow:hidden}
#detail{flex:1;overflow-y:auto;padding:24px;display:flex;flex-direction:column;gap:20px}
.placeholder{display:flex;align-items:center;justify-content:center;height:100%;color:var(--muted);font-size:14px}
.detail-header{display:flex;gap:16px;align-items:flex-start}
.detail-icon{width:72px;height:72px;border-radius:14px;object-fit:cover;background:var(--surface2);flex-shrink:0}
.detail-icon-placeholder{width:72px;height:72px;border-radius:14px;background:var(--surface2);
  display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:32px;flex-shrink:0}
.detail-title{font-size:20px;font-weight:700}
.detail-pkg{font-size:12px;color:var(--muted);margin-top:2px}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tag{background:var(--surface2);border:1px solid var(--border);border-radius:20px;
  padding:2px 10px;font-size:11px;color:var(--muted)}
.tag.type{border-color:var(--accent2);color:var(--accent2)}
.meta-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.meta-item{background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:12px}
.meta-label{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.5px}
.meta-value{font-size:14px;font-weight:600;margin-top:4px}
.desc{background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:14px;
  font-size:13px;line-height:1.6;color:var(--muted)}
.dl-section{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:16px}
.dl-section h3{font-size:13px;font-weight:600;margin-bottom:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.5px}
.dl-row{display:flex;gap:8px;align-items:center}
#out-dir{flex:1;background:var(--surface2);border:1px solid var(--border);border-radius:8px;
  padding:8px 10px;color:var(--text);font-size:12px;outline:none}
#out-dir:focus{border-color:var(--accent)}
#dl-btn{background:linear-gradient(135deg,var(--accent),var(--accent2));border:none;
  border-radius:8px;padding:9px 20px;color:#fff;font-size:13px;font-weight:700;
  cursor:pointer;white-space:nowrap}
#dl-btn:hover{opacity:.9}
#dl-btn:disabled{opacity:.4;cursor:not-allowed}
/* Progress */
#progress-wrap{display:none;margin-top:12px}
#progress-wrap.show{display:block}
.progress-label{font-size:12px;color:var(--muted);margin-bottom:6px;display:flex;justify-content:space-between}
.progress-bar-bg{background:var(--surface2);border-radius:99px;height:6px;overflow:hidden}
.progress-bar-fill{background:linear-gradient(90deg,var(--accent),var(--accent2));
  height:100%;border-radius:99px;transition:width .3s}
/* Versions */
.ver-list{display:flex;flex-direction:column;gap:4px;max-height:200px;overflow-y:auto}
.ver-item{display:flex;align-items:center;justify-content:space-between;
  padding:8px 10px;border-radius:8px;cursor:pointer;transition:background .15s;
  border:1px solid transparent}
.ver-item:hover{background:var(--surface2);border-color:var(--border)}
.ver-item.latest::after{content:'latest';font-size:10px;background:var(--green);
  color:#000;padding:1px 6px;border-radius:99px;font-weight:700}
.ver-name{font-size:13px;font-weight:600}
.ver-type{font-size:11px;color:var(--accent2)}
/* History */
#history-wrap{border-top:1px solid var(--border);padding:14px 24px;background:var(--surface);
  max-height:220px;overflow-y:auto}
#history-wrap h3{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px}
.hist-item{display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--border)}
.hist-item:last-child{border-bottom:none}
.hist-name{font-size:13px;font-weight:500;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hist-ver{font-size:11px;color:var(--muted)}
.hist-size{font-size:11px;color:var(--accent);white-space:nowrap}
.hist-copy{background:none;border:1px solid var(--border);border-radius:6px;
  padding:2px 8px;font-size:11px;color:var(--muted);cursor:pointer}
.hist-copy:hover{border-color:var(--accent);color:var(--accent)}
/* Error toast */
#toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);
  background:#2a1020;border:1px solid var(--red);color:var(--red);
  padding:10px 18px;border-radius:8px;font-size:13px;display:none;z-index:100;
  max-width:420px;text-align:center}
#toast.show{display:block}
/* Scrollbar */
::-webkit-scrollbar{width:4px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:var(--border);border-radius:99px}
</style>
</head>
<body>
<header>
  <h1>APK<span>Pure</span></h1>
  <div class="dot" id="dot"></div>
  <span id="conn-label">connecting\u2026</span>
  <div id="agent-badge">
    <div class="spinner"></div>
    <span id="agent-label">Agent working\u2026</span>
  </div>
</header>

<div id="left">
  <div class="tabs">
    <div class="tab active" id="tab-search" onclick="switchTab('search')">Search</div>
    <div class="tab" id="tab-trending" onclick="switchTab('trending')">Trending</div>
  </div>
  <div id="search-bar">
    <input id="q" type="text" placeholder="Search apps\u2026" autocomplete="off">
    <button id="search-btn">Search</button>
  </div>
  <div id="results"><div class="empty">Search for an app to get started.</div></div>
  <div id="trending-panel">
    <button class="trending-load-btn" onclick="loadTrending()">Load trending apps</button>
    <div id="trend-list"></div>
  </div>
</div>

<div id="right">
  <div id="detail"><div class="placeholder">Select an app from the search results.</div></div>
  <div id="history-wrap" style="display:none">
    <h3>Download History</h3>
    <div id="hist-list"></div>
  </div>
</div>

<div id="toast"></div>

<script>
const API = '';  // same origin

// \u2500\u2500 State \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500

let state = {
  lastQuery:'', searchResults:[], trendingApps:[],
  selectedPackage:'', selectedDetail:null, selectedVersions:[],
  downloadProgress:null, history:[], error:'', activeAction:''
};
let selectedVersion = null;
let activeTab = 'search';

// \u2500\u2500 SSE connection \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500

function connect() {
  const es = new EventSource(API + '/api/events');
  const dot = document.getElementById('dot');
  const lbl = document.getElementById('conn-label');

  es.onopen = () => { dot.className='dot live'; lbl.textContent='live'; };
  es.onmessage = (e) => {
    const ev = JSON.parse(e.data);
    if (ev.type === 'connected' || ev.type === 'state:updated') {
      state = ev.payload;
      render();
    } else if (ev.type === 'download:progress') {
      state.downloadProgress = ev.payload;
      renderProgress();
    } else if (ev.type === 'action:start') {
      updateAgentBadge(ev.payload.action);
    } else if (ev.type === 'action:complete' || ev.type === 'action:error') {
      updateAgentBadge('');
      if (ev.type === 'action:error') showToast(ev.payload.error || 'Unknown error');
    }
  };
  es.onerror = () => {
    dot.className='dot'; lbl.textContent='reconnecting\u2026';
    es.close();
    setTimeout(connect, 2000);
  };
}

// \u2500\u2500 Agent badge \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500

function updateAgentBadge(action) {
  const badge = document.getElementById('agent-badge');
  const label = document.getElementById('agent-label');
  if (action) {
    label.textContent = 'Agent: ' + action + '\u2026';
    badge.classList.add('show');
  } else {
    badge.classList.remove('show');
  }
}

// \u2500\u2500 Tab switcher \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500

function switchTab(tab) {
  activeTab = tab;
  document.getElementById('tab-search').classList.toggle('active', tab === 'search');
  document.getElementById('tab-trending').classList.toggle('active', tab === 'trending');
  document.getElementById('search-bar').style.display = tab === 'search' ? 'flex' : 'none';
  document.getElementById('results').style.display = tab === 'search' ? 'block' : 'none';
  document.getElementById('trending-panel').classList.toggle('show', tab === 'trending');
  if (tab === 'trending' && !state.trendingApps.length) {
    document.getElementById('trend-list').innerHTML = '';
  } else if (tab === 'trending') {
    renderTrending();
  }
}

// \u2500\u2500 Render \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500

function render() {
  renderResults();
  renderDetail();
  renderHistory();
  renderTrending();
  updateAgentBadge(state.activeAction || '');
  // Auto-switch to trending tab if trending results arrived and we're on search with nothing
  if (state.trendingApps.length && !state.searchResults.length && activeTab === 'search') {
    switchTab('trending');
  }
  if (!state.downloadProgress) renderProgress();
}

function renderResults() {
  const el = document.getElementById('results');
  if (!state.searchResults.length) {
    el.innerHTML = '<div class="empty">' + (state.lastQuery ? 'No results.' : 'Search for an app to get started.') + '</div>';
    return;
  }
  el.innerHTML = state.searchResults.map(app => \`
    <div class="app-card\${app.packageName===state.selectedPackage?' selected':''}"
         onclick="selectApp('\${escAttr(app.packageName)}')">
      \${app.iconUrl
        ? '<img class="app-icon" src="'+escAttr(app.iconUrl)+'" onerror="this.style.display='none'">'
        : '<div class="app-icon-placeholder">\u{1F4E6}</div>'}
      <div class="app-meta">
        <div class="app-name">\${escHtml(app.name)}</div>
        <div class="app-pkg">\${escHtml(app.packageName)}</div>
        \${app.version ? '<div class="app-ver">v'+escHtml(app.version)+'</div>' : ''}
      </div>
    </div>
  \`).join('');
}

function renderTrending() {
  const list = document.getElementById('trend-list');
  if (!list) return;
  if (!state.trendingApps.length) return;
  list.innerHTML = state.trendingApps.map(app => \`
    <div class="trend-card" onclick="searchByTitle('\${escAttr(app.title)}')">
      \${app.iconUrl
        ? '<img class="app-icon" src="'+escAttr(app.iconUrl)+'" onerror="this.style.display='none'">'
        : '<div class="app-icon-placeholder">\u{1F525}</div>'}
      <div class="app-meta">
        <div class="trend-title">\${escHtml(app.title)}</div>
        <div class="trend-hint">Click to search</div>
      </div>
    </div>
  \`).join('');
  // Hide the "load" button once results are showing
  const loadBtn = document.querySelector('.trending-load-btn');
  if (loadBtn) loadBtn.style.display = 'none';
}

function renderDetail() {
  const el = document.getElementById('detail');
  const d = state.selectedDetail;
  if (!d) {
    el.innerHTML = '<div class="placeholder">Select an app from the search results.</div>';
    return;
  }
  const versions = state.selectedVersions;
  el.innerHTML = \`
    <div class="detail-header">
      \${d.iconUrl
        ? '<img class="detail-icon" src="'+escAttr(d.iconUrl)+'">'
        : '<div class="detail-icon-placeholder">\u{1F4E6}</div>'}
      <div>
        <div class="detail-title">\${escHtml(d.name)}</div>
        <div class="detail-pkg">\${escHtml(d.packageName)}</div>
        <div class="tags">
          \${d.fileType ? '<span class="tag type">'+d.fileType.toUpperCase()+'</span>' : ''}
          \${d.category ? '<span class="tag">'+escHtml(d.category)+'</span>' : ''}
          \${d.rating ? '<span class="tag">\u2B50 '+escHtml(d.rating)+'</span>' : ''}
        </div>
      </div>
    </div>

    <div class="meta-grid">
      <div class="meta-item"><div class="meta-label">Version</div><div class="meta-value">\${escHtml(d.version||'\u2014')}</div></div>
      <div class="meta-item"><div class="meta-label">Developer</div><div class="meta-value">\${escHtml(d.developer||'\u2014')}</div></div>
      <div class="meta-item"><div class="meta-label">Updated</div><div class="meta-value">\${escHtml(d.updateDate||'\u2014')}</div></div>
      <div class="meta-item"><div class="meta-label">Requires Android</div><div class="meta-value">\${escHtml(d.requiresAndroid||'\u2014')}</div></div>
    </div>

    \${d.description ? '<div class="desc">'+escHtml(d.description.slice(0,400))+(d.description.length>400?'\u2026':'')+'</div>' : ''}

    <div class="dl-section">
      <h3>Download</h3>
      <div class="dl-row">
        <input id="out-dir" type="text" value="\${escAttr(window._defaultDir||'')}" placeholder="Output directory\u2026">
        <button id="dl-btn" onclick="download()">\u2B07 Download</button>
      </div>
      <div id="progress-wrap">
        <div class="progress-label">
          <span id="prog-label">Downloading\u2026</span>
          <span id="prog-pct">0%</span>
        </div>
        <div class="progress-bar-bg"><div class="progress-bar-fill" id="prog-fill" style="width:0%"></div></div>
      </div>
    </div>

    \${versions.length > 0 ? \`
    <div class="dl-section">
      <h3>All Versions (\${versions.length})</h3>
      <div class="ver-list">
        \${versions.map((v,i)=>\`
          <div class="ver-item\${i===0?' latest':''}" onclick="selectVersion('\${escAttr(v.version)}','\${escAttr(String(v.versionCode))}')">
            <div>
              <div class="ver-name">\${escHtml(v.version)}</div>
              <div class="ver-type">\${v.type?.toUpperCase()||'APK'}</div>
            </div>
          </div>
        \`).join('')}
      </div>
    </div>
    \` : \`<button onclick="loadVersions()" style="background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:8px 16px;color:var(--text);cursor:pointer;font-size:13px">Load all versions</button>\`}
  \`;
  // Restore output dir
  const outDir = document.getElementById('out-dir');
  if (outDir && window._defaultDir) outDir.value = window._defaultDir;
}

function renderProgress() {
  const wrap = document.getElementById('progress-wrap');
  if (!wrap) return;
  const p = state.downloadProgress;
  const btn = document.getElementById('dl-btn');
  if (!p || p.total === 0) {
    wrap.classList.remove('show');
    if (btn) { btn.disabled = false; btn.textContent = '\u2B07 Download'; }
    return;
  }
  wrap.classList.add('show');
  document.getElementById('prog-pct').textContent = p.percent + '%';
  document.getElementById('prog-fill').style.width = p.percent + '%';
  const mb = (p.downloaded/1024/1024).toFixed(1);
  const tot = (p.total/1024/1024).toFixed(1);
  document.getElementById('prog-label').textContent = mb + ' / ' + tot + ' MB';
  if (btn) btn.disabled = true;
}

function renderHistory() {
  const items = state.history;
  const wrap = document.getElementById('history-wrap');
  const list = document.getElementById('hist-list');
  if (!items?.length) { wrap.style.display='none'; return; }
  wrap.style.display='block';
  list.innerHTML = items.map(r => \`
    <div class="hist-item">
      <div class="hist-name">\${escHtml(r.appName||r.packageName)}</div>
      <span class="hist-ver">\${escHtml(r.version)}</span>
      <span class="hist-size">\${(r.fileSize/1024/1024).toFixed(1)} MB</span>
      <button class="hist-copy" onclick="copyPath('\${escAttr(r.filePath)}')">Copy path</button>
    </div>
  \`).join('');
}

// \u2500\u2500 Actions \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500

async function post(body) {
  const r = await fetch(API + '/api/action', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify(body)
  });
  return r.json();
}

async function search() {
  const q = document.getElementById('q').value.trim();
  if (!q) return;
  document.getElementById('search-btn').textContent = '\u2026';
  await post({ action:'search', query:q });
  document.getElementById('search-btn').textContent = 'Search';
}

async function selectApp(pkg) {
  selectedVersion = null;
  await post({ action:'info', package:pkg });
}

async function loadVersions() {
  if (!state.selectedPackage) return;
  await post({ action:'versions', package:state.selectedPackage });
}

async function loadTrending() {
  const btn = document.querySelector('.trending-load-btn');
  if (btn) { btn.textContent = 'Loading\u2026'; btn.disabled = true; }
  await post({ action:'trending' });
  if (btn) { btn.textContent = 'Refresh'; btn.disabled = false; }
}

async function searchByTitle(title) {
  // Switch to search tab and search by title
  switchTab('search');
  document.getElementById('q').value = title;
  document.getElementById('search-btn').textContent = '\u2026';
  await post({ action:'search', query:title });
  document.getElementById('search-btn').textContent = 'Search';
}

async function selectVersion(ver, code) {
  selectedVersion = { version:ver, code };
  document.querySelectorAll('.ver-item').forEach(el => el.style.borderColor='');
  event.currentTarget.style.borderColor = 'var(--accent)';
}

async function download() {
  const pkg = state.selectedPackage;
  if (!pkg) return;
  const dir = document.getElementById('out-dir').value.trim();
  const btn = document.getElementById('dl-btn');
  btn.disabled = true;
  btn.textContent = 'Downloading\u2026';
  const body = { action:'download', package:pkg, outputDir:dir||undefined };
  if (selectedVersion) body.version = selectedVersion.version;
  const r = await post(body);
  // Button re-enable is handled by renderProgress() when downloadProgress clears.
  // Only re-enable immediately if download failed (no progress events fired).
  if (!r.success) {
    btn.disabled = false;
    btn.textContent = '\u2B07 Download';
    showToast(r.error || 'Download failed');
  }
}

function copyPath(path) {
  navigator.clipboard.writeText(path).catch(()=>{});
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 4000);
}

function escHtml(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function escAttr(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// \u2500\u2500 Key bindings \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500

document.getElementById('q').addEventListener('keydown', e => { if (e.key==='Enter') search(); });
document.getElementById('search-btn').addEventListener('click', search);

// \u2500\u2500 Fetch default download dir from status \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
fetch(API+'/api/status').then(r=>r.json()).then(s=>{
  window._defaultDir = s.defaultDir || '';
  const outDir = document.getElementById('out-dir');
  if (outDir && s.defaultDir) outDir.value = s.defaultDir;
}).catch(()=>{});

// \u2500\u2500 Boot \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
connect();
</script>
</body>
</html>`;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  ApkPure,
  ApkPureServer,
  MOBILE_ACCOUNT_BASE,
  MOBILE_ACCOUNT_ROUTES,
  MOBILE_ANDROID_ROUTES,
  MOBILE_LEGACY_ROUTES,
  MOBILE_TRACKING_URL,
  MOBILE_UPDATE_CONFIG_URL,
  MobileClient,
  diffReports,
  driftLogPath,
  encodeMultipart,
  evaluateContract,
  handleSkillRequest,
  listWorkflows,
  peekPendingDrift,
  probeContracts,
  readLastReport,
  readRecurringDrift,
  recordDrift,
  runWorkflow,
  startServer,
  takePendingDrift,
  writeLastReport
});
