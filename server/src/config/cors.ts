import type { CorsOptions } from "cors";

const configuredOrigins = new Set(
  (process.env.CLIENT_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

export const corsOrigin: CorsOptions["origin"] = (origin, callback) => {
  if (!origin || configuredOrigins.has(origin)) {
    callback(null, true);
    return;
  }

  try {
    const alias = new URL(origin);
    if (alias.hostname === "localhost") alias.hostname = "127.0.0.1";
    else if (alias.hostname === "127.0.0.1") alias.hostname = "localhost";
    else {
      callback(null, false);
      return;
    }

    callback(null, configuredOrigins.has(alias.origin));
  } catch {
    callback(null, false);
  }
};
