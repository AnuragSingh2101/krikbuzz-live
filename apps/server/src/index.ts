import { createApp } from "./app.js";
import { env } from "./env.js";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`Krikbuzz Live API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  console.log(`CORS allowed origin: ${env.CORS_ORIGIN}`);
});
