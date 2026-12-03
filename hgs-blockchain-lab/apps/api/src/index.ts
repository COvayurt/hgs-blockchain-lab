import { loadGateway } from "./gateway.js";
import { createApp } from "./server.js";
const gateway = await loadGateway();
const app = createApp(gateway);
await app.listen({ host: "0.0.0.0", port: 3000 });
console.log("HGS local simulation API listening on container port 3000.");
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, async () => {
    await app.close();
    process.exit(0);
  });
