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

/** Ghi hoặc cập nhật dữ liệu qua Supabase REST v1 (POST / PATCH) */
export async function mutateSupabaseRest(
  table: string,
  method: "POST" | "PATCH",
  body: Record<string, unknown>,
  filters: Record<string, string> = {},
): Promise<boolean> {
  const config = getSupabaseServerConfig();
  if (!config) return false;

  const url = new URL(`/rest/v1/${table}`, config.baseUrl);
  if (Object.keys(filters).length > 0) {
    url.search = new URLSearchParams(filters).toString();
  }

  const res = await fetch(url, {
    method,
    headers: buildSupabaseHeaders(config.apiKey, {
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    }),
    body: JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Supabase REST mutate error (${table}): ${res.status}`);
  }
  return true;
}
