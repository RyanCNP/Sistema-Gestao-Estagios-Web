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

function createRequestHeaders(options) {
  const headers = new Headers(options.headers || {});
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  if (
    options.body !== undefined &&
    !isFormData &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  const token = getToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return headers;
}

async function requestApi(path, options) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: createRequestHeaders(options),
  });

  if (response.ok) return response;

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (response.status === 401) {
    sessionStorage.removeItem("estagios_session_v1");
    window.location.hash = "#/login";
  }

  const mensagem =
    data?.message || data?.mensagem || `Erro da API (${response.status}).`;
  throw new ApiRequestError(mensagem, response.status, data);
}

export async function apiRequest(path, options = {}) {
  const response = await requestApi(path, options);
  const contentType = response.headers.get("content-type") || "";
  return contentType.includes("application/json")
    ? response.json().catch(() => null)
    : null;
}

export async function apiRequestBlob(path, options = {}) {
  const response = await requestApi(path, options);
  return response.blob();
}
