import axios from "axios";

const API = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

export const tokenStore = {
  get: () => localStorage.getItem("event_token") || "",
  set: (value: string) => localStorage.setItem("event_token", value),
  clear: () => localStorage.removeItem("event_token"),
};

export const api = axios.create({ baseURL: API });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string") return message;
  }
  return error instanceof Error ? error.message : fallback;
}

export function getSocketUrl(): string {
  return API.replace(/\/api$/, "");
}
