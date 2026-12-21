// Client đọc dữ liệu Supabase phía server (PostgREST + service_role / secret key).
// Tuyệt đối chỉ import ở Server / Route Handlers, không gửi khóa xuống trình duyệt.

export type SupabaseServerConfig = {
  baseUrl: string;
  apiKey: string;
};

export function getSupabaseServerConfig(): SupabaseServerConfig | null {
  const baseUrl = process.env.SUPABASE_URL?.trim();
  const apiKey = (
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  )?.trim();

  if (!baseUrl || !apiKey) return null;
  return { baseUrl, apiKey };
}

function buildSupabaseHeaders(
  apiKey: string,
  extra?: Record<string, string>,
): Headers {
  const headers = new Headers({
    apikey: apiKey,
    ...extra,
  });
  if (!apiKey.startsWith("sb_secret_")) {
    headers.set("Authorization", `Bearer ${apiKey}`);
  }
  return headers;
}

/** Truy vấn bảng hoặc view qua Supabase REST v1 (không cần cài thêm thư viện ngoài) */
export async function querySupabaseRest<T>(
  tableOrView: string,
  select: string,
  filters: Record<string, string> = {},
): Promise<T[] | null> {
  const config = getSupabaseServerConfig();
  if (!config) return null;

  const url = new URL(`/rest/v1/${tableOrView}`, config.baseUrl);
  url.search = new URLSearchParams({ select, ...filters }).toString();

  const res = await fetch(url, {
    headers: buildSupabaseHeaders(config.apiKey),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Supabase REST error (${tableOrView}): ${res.status}`);
  }

  const rows: unknown = await res.json();
  if (!Array.isArray(rows)) {
    throw new Error(`Supabase invalid response (${tableOrView})`);
  }
  return rows as T[];
}

/** Ghi dữ liệu mới vào bảng qua Supabase REST v1 */
export async function insertSupabaseRest<T extends Record<string, unknown>>(
  table: string,
  payload: T | T[],
): Promise<boolean> {
  const config = getSupabaseServerConfig();
  if (!config) return false;

  const url = new URL(`/rest/v1/${table}`, config.baseUrl);

  const res = await fetch(url, {
    method: "POST",
    headers: buildSupabaseHeaders(config.apiKey, {
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    }),
    body: JSON.stringify(payload),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Supabase REST insert error (${table}): ${res.status}`);
  }
  return true;
}
