import { API_BASE_URL } from "../service/enviroment.service.js";

export class ApiRequestError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.data = data;
  }
}

function getToken() {
  try {
    const sessao = JSON.parse(sessionStorage.getItem("estagios_session_v1"));
    return sessao?.token || null;
  } catch {
    return null;
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    if (response.status === 401) {
      sessionStorage.removeItem("estagios_session_v1");
      window.location.hash = "#/login";
    }
    const mensagem = data?.message || data?.mensagem || `Erro da API (${response.status}).`;
    throw new ApiRequestError(mensagem, response.status, data);
  }

  return data;
}
