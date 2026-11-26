import { buildApp } from "./app.js";
import { storeFromEnv } from "./store.js";

const store = storeFromEnv();
const app = buildApp(store, {
  logger: true,
  corsOrigins: (process.env.CORS_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
});

const port = Number(process.env.PORT ?? 8080);
const host = process.env.HOST ?? "0.0.0.0";

app.listen({ port, host }).then(() => app.log.info(`Crescent Loop API on ${host}:${port}, store=${store.kind}`));
