/**
 * The APKPure Android client uses Nano/Proto messages for a small part of the
 * v3 API.  Keeping this codec local avoids making the SDK depend on a runtime
 * protobuf implementation just to request app details.
 */

export interface GetAppDetailRequest {
  packageName: string;
  page?: string;
  filterPackageNames?: string[];
  ad?: boolean;
  adSourceType?: number;
  hasInstalledVersionCode?: number | bigint;
  action?: string;
  arg?: string;
}

export interface ProtoField {
  number: number;
  wireType: number;
  value: bigint | Buffer;
}

function asBigInt(value: number | bigint): bigint {
  return typeof value === "bigint" ? value : BigInt(value);
}

function encodeVarint(value: number | bigint): Buffer {
  let remaining = asBigInt(value);
  if (remaining < 0n) remaining = BigInt.asUintN(64, remaining);
  const output: number[] = [];
  do {
    let byte = Number(remaining & 0x7fn);
    remaining >>= 7n;
    if (remaining) byte |= 0x80;
    output.push(byte);
  } while (remaining);
  return Buffer.from(output);
}

function fieldKey(number: number, wireType: number): Buffer {
  return encodeVarint((BigInt(number) << 3n) | BigInt(wireType));
}

function stringField(number: number, value: string): Buffer {
  const bytes = Buffer.from(value, "utf8");
  return Buffer.concat([fieldKey(number, 2), encodeVarint(bytes.length), bytes]);
}

function bytesField(number: number, value: Uint8Array): Buffer {
  const bytes = Buffer.from(value);
  return Buffer.concat([fieldKey(number, 2), encodeVarint(bytes.length), bytes]);
}

function varintField(number: number, value: number | bigint): Buffer {
  return Buffer.concat([fieldKey(number, 0), encodeVarint(value)]);
}

function boolField(number: number, value: boolean): Buffer {
  return varintField(number, value ? 1 : 0);
}

/** Encode the Android GetAppDetailV1Req message used by /get_app_detail. */
export function encodeGetAppDetailRequest(request: GetAppDetailRequest): Buffer {
  const fields: Buffer[] = [stringField(1, request.packageName)];
  if (request.page) fields.push(stringField(2, request.page));
  for (const packageName of request.filterPackageNames ?? []) {
    fields.push(stringField(3, packageName));
  }
  if (request.ad !== undefined) fields.push(boolField(5, request.ad));
  if (request.adSourceType !== undefined) {
    fields.push(varintField(6, request.adSourceType));
  }
  if (request.hasInstalledVersionCode !== undefined) {
    fields.push(varintField(7, request.hasInstalledVersionCode));
  }
  if (request.action) fields.push(stringField(8, request.action));
  if (request.arg) fields.push(stringField(9, request.arg));
  return Buffer.concat(fields);
}

/** Encode BatchGetAppDetailReq (repeated package_names, field 1). */
export function encodeBatchGetAppDetailRequest(packageNames: string[]): Buffer {
  return Buffer.concat(packageNames.map((packageName) => stringField(1, packageName)));
}

export interface PullUpgradeConfigRequest {
  /** APKPure's PullUpgradeConfigReq.data enum accepts 0 through 4. */
  data?: number;
  md5?: string;
}

/** Encode the Nano PullUpgradeConfigReq used by ClientUpdate3. */
export function encodePullUpgradeConfigRequest(request: PullUpgradeConfigRequest = {}): Buffer {
  const fields: Buffer[] = [];
  if (request.data !== undefined && request.data !== 0) {
    if (!Number.isInteger(request.data) || request.data < 0 || request.data > 4) {
      throw new Error("pull_upgrade_config.data must be an integer from 0 through 4");
    }
    fields.push(varintField(1, request.data));
  }
  if (request.md5) fields.push(stringField(2, request.md5));
  return Buffer.concat(fields);
}

function readVarint(bytes: Uint8Array, start: number): { value: bigint; next: number } {
  let value = 0n;
  let shift = 0n;
  let index = start;
  while (index < bytes.length) {
    const byte = bytes[index++];
    value |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return { value, next: index };
    shift += 7n;
    if (shift > 70n) throw new Error("Invalid protobuf varint");
  }
  throw new Error("Truncated protobuf varint");
}

/** Read the wire fields needed by the Android Nano messages. */
export function readProtoFields(input: Uint8Array): ProtoField[] {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const fields: ProtoField[] = [];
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
      // The messages used by this SDK do not contain groups.  Refusing them
      // is safer than silently turning a malformed response into app data.
      throw new Error(`Unsupported protobuf wire type ${wireType}`);
    }
  }

  return fields;
}

function bytesToString(value: ProtoField["value"]): string | undefined {
  return Buffer.isBuffer(value) ? value.toString("utf8") : undefined;
}

function first(fields: ProtoField[], number: number): ProtoField | undefined {
  return fields.find((field) => field.number === number);
}

function all(fields: ProtoField[], number: number): ProtoField[] {
  return fields.filter((field) => field.number === number);
}

function stringValue(fields: ProtoField[], number: number): string | undefined {
  const field = first(fields, number);
  return field ? bytesToString(field.value) : undefined;
}

function stringValues(fields: ProtoField[], number: number): string[] {
  return all(fields, number)
    .map((field) => bytesToString(field.value))
    .filter((value): value is string => value !== undefined);
}

function numberValue(fields: ProtoField[], number: number): number | undefined {
  const field = first(fields, number);
  if (!field) return undefined;
  if (field.wireType === 0 && typeof field.value === "bigint") {
    const value = Number(field.value);
    return Number.isSafeInteger(value) ? value : undefined;
  }
  if (field.wireType === 1 && Buffer.isBuffer(field.value)) {
    return field.value.readDoubleLE(0);
  }
  if (field.wireType === 5 && Buffer.isBuffer(field.value)) {
    return field.value.readFloatLE(0);
  }
  return undefined;
}

function booleanValue(fields: ProtoField[], number: number): boolean | undefined {
  const value = numberValue(fields, number);
  return value === undefined ? undefined : value !== 0;
}

function imageInfo(input: Uint8Array): { url?: string; height?: number; width?: number } {
  const fields = readProtoFields(input);
  return {
    url: stringValue(fields, 1),
    height: numberValue(fields, 2),
    width: numberValue(fields, 3),
  };
}

function bannerImage(input: Uint8Array): string | undefined {
  const fields = readProtoFields(input);
  const original = first(fields, 2);
  const thumbnail = first(fields, 1);
  const originalUrl = original && Buffer.isBuffer(original.value)
    ? imageInfo(original.value).url
    : undefined;
  const thumbnailUrl = thumbnail && Buffer.isBuffer(thumbnail.value)
    ? imageInfo(thumbnail.value).url
    : undefined;
  return originalUrl || thumbnailUrl;
}

function assetInfo(input: Uint8Array): Record<string, unknown> {
  const fields = readProtoFields(input);
  const asset: Record<string, unknown> = {};
  const map: Array<[number, string]> = [
    [1, "expiry_date"], [2, "name"], [3, "sha1"], [6, "torrent_url"],
    [8, "type"], [9, "url"], [10, "url_seed"], [14, "cp_type"],
    [15, "cp_url"], [16, "cp_package_name"], [17, "security_info"],
    [18, "no_security_info"], [20, "install_failure_guide_info"],
    [21, "file_sha256"],
  ];
  for (const [number, key] of map) {
    const value = stringValue(fields, number);
    if (value !== undefined) asset[key] = value;
  }
  const size = numberValue(fields, 4);
  if (size !== undefined) asset.size = size;
  const threadCount = numberValue(fields, 5);
  if (threadCount !== undefined) asset.thread_count = threadCount;
  const expireData = numberValue(fields, 12);
  if (expireData !== undefined) asset.expire_data = expireData;
  const firstDownloadAutoOpen = booleanValue(fields, 13);
  if (firstDownloadAutoOpen !== undefined) asset.first_download_auto_open = firstDownloadAutoOpen;
  const isSecurity = booleanValue(fields, 19);
  if (isSecurity !== undefined) asset.is_security = isSecurity;
  const urls = stringValues(fields, 11);
  if (urls.length) asset.urls = urls;
  const trackers = stringValues(fields, 7);
  if (trackers.length) asset.trackers = trackers;
  return asset;
}

function mapEntry(input: Uint8Array): { key?: string; value?: string } {
  const fields = readProtoFields(input);
  return { key: stringValue(fields, 1), value: stringValue(fields, 2) };
}

/** Decode the AppDetailInfo message into the JSON shape used by the SDK. */
export function decodeAppDetailInfo(input: Uint8Array): MobileDecodedAppDetail {
  const fields = readProtoFields(input);
  const detail: MobileDecodedAppDetail = {
    title: stringValue(fields, 1) ?? "",
    package_name: stringValue(fields, 4) ?? "",
    version_name: stringValue(fields, 6) ?? "",
  };

  const directVersionCode = stringValue(fields, 5);
  if (directVersionCode !== undefined && directVersionCode !== "") {
    const value = Number(directVersionCode);
    if (Number.isFinite(value)) detail.version_code = value;
  }
  const stringMap: Array<[number, keyof MobileDecodedAppDetail]> = [
    [3, "icon_url"], [9, "description"], [10, "description_short"],
    [11, "whatsnew"], [13, "developer"], [31, "category"], [36, "update_date"],
    [87, "real_package_name"],
    [88, "sdk_version"], [89, "target_sdk_version"], [90, "mod_url"],
  ];
  for (const [number, key] of stringMap) {
    const value = stringValue(fields, number);
    if (value !== undefined) (detail as unknown as Record<string, unknown>)[key] = value;
  }

  const asset = first(fields, 24);
  if (asset && Buffer.isBuffer(asset.value)) {
    detail.asset = assetInfo(asset.value) as MobileDecodedAsset;
  }
  const screenshots = all(fields, 25)
    .map((field) => Buffer.isBuffer(field.value) ? bannerImage(field.value) : undefined)
    .filter((value): value is string => Boolean(value));
  if (screenshots.length) detail.screenshots = screenshots;

  const icon = first(fields, 27);
  if (!detail.icon_url && icon && Buffer.isBuffer(icon.value)) {
    detail.icon_url = bannerImage(icon.value);
  }
  if (detail.asset && typeof detail.asset.size === "number") detail.size = detail.asset.size;

  const nativeCode = stringValues(fields, 75);
  if (nativeCode.length) detail.native_code = nativeCode;
  const isApks = booleanValue(fields, 70);
  if (isApks !== undefined) detail.is_a_p_ks = isApks;
  const isFree = booleanValue(fields, 45);
  if (isFree !== undefined) detail.is_free = isFree;
  const sdkVersion = detail.sdk_version || detail.target_sdk_version;
  if (sdkVersion) detail.requires_android = sdkVersion;

  const extras: Record<string, string> = {};
  for (const field of all(fields, 91)) {
    if (!Buffer.isBuffer(field.value)) continue;
    const entry = mapEntry(field.value);
    if (entry.key !== undefined && entry.value !== undefined) extras[entry.key] = entry.value;
  }
  if (Object.keys(extras).length) detail.extras = extras;
  return detail;
}

export interface MobileDecodedAsset {
  url?: string;
  urls?: string[];
  type?: string;
  sha1?: string;
  file_sha256?: string;
  size?: number;
  thread_count?: number;
  url_seed?: string;
  [key: string]: unknown;
}

export interface MobileDecodedAppDetail {
  title: string;
  package_name: string;
  version_name: string;
  version_code?: number;
  description?: string;
  description_short?: string;
  icon_url?: string;
  developer?: string;
  category?: string;
  category_name?: string;
  review_stars?: number;
  comment_score_stars?: number;
  rating?: string;
  size?: number;
  asset?: MobileDecodedAsset;
  screenshots?: string[];
  update_date?: string;
  requires_android?: string;
  native_code?: string[];
  is_a_p_ks?: boolean;
  is_free?: boolean;
  sdk_version?: string;
  target_sdk_version?: string;
  real_package_name?: string;
  mod_url?: string;
  whatsnew?: string;
  extras?: Record<string, string>;
}

/** Decode GetAppDetailV1Rsp, whose AppDetailInfo is field 3. */
export function decodeGetAppDetailResponse(input: Uint8Array): {
  retcode?: number;
  errmsg?: string;
  app_detail?: MobileDecodedAppDetail;
} {
  const fields = readProtoFields(input);
  const result: {
    retcode?: number;
    errmsg?: string;
    app_detail?: MobileDecodedAppDetail;
  } = {};
  const retcode = numberValue(fields, 1);
  if (retcode !== undefined) result.retcode = retcode;
  const errmsg = stringValue(fields, 2);
  if (errmsg !== undefined) result.errmsg = errmsg;
  const detail = first(fields, 3);
  if (detail && Buffer.isBuffer(detail.value)) result.app_detail = decodeAppDetailInfo(detail.value);
  return result;
}
