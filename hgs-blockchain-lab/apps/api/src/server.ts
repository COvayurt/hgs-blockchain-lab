import Fastify from "fastify";
import { AppError, normalizeError } from "./gateway.js";
import type {
  BalanceTopUp,
  Gateway,
  InstitutionKey,
  Registration,
} from "./types.js";

const hash = { type: "string", pattern: "^0x[0-9a-fA-F]{64}$" };
const operators = { type: "string", enum: ["kgm", "otoyol", "erg"] };
const params = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
export function createApp(
  gateway: Gateway,
  port = process.env.WEB_PORT ?? "8080",
) {
  const app = Fastify({
    bodyLimit: 4096,
    logger: false,
    ajv: { customOptions: { removeAdditional: false } },
  });
  app.addHook("onRequest", async (request, reply) => {
    const host = (request.headers.host ?? "").split(":")[0];
    if (!["localhost", "127.0.0.1", "api"].includes(host))
      return reply.code(403).send({
        code: "INVALID_HOST",
        message: "İstek adresine izin verilmiyor.",
      });
    const origin = request.headers.origin;
    if (
      origin &&
      ![`http://localhost:${port}`, `http://127.0.0.1:${port}`].includes(origin)
    )
      return reply.code(403).send({
        code: "INVALID_ORIGIN",
        message: "Bu kaynaktan işlem yapılamaz.",
      });
    if (
      request.method === "POST" &&
      request.headers["content-type"]?.split(";")[0] !== "application/json"
    )
      return reply
        .code(415)
        .send({ code: "JSON_REQUIRED", message: "JSON istek gerekli." });
  });
  app.setErrorHandler((error, request, reply) => {
    const normalized =
      error && typeof error === "object" && "validation" in error
        ? new AppError(400, "INVALID_INPUT", "İstek alanlarını kontrol edin.")
        : normalizeError(error);
    reply
      .code(normalized.statusCode)
      .send({ code: normalized.code, message: normalized.message });
  });
  app.get("/api/health", async () => ({ status: "ok", simulation: true }));
  app.get("/api/ready", async () => {
    await gateway.verify();
    return { status: "ready" };
  });
  app.get("/api/config", async () => gateway.config());
  app.get("/api/snapshot", async () => gateway.snapshot());
  app.get("/api/passages", async () => (await gateway.snapshot()).passages);
  app.get<{ Params: { id: string } }>(
    "/api/passages/:id",
    { schema: { params: params({ id: hash }) } },
    async (request) => gateway.passage(request.params.id),
  );
  app.get<{ Params: { id: string } }>(
    "/api/passages/:id/transactions",
    { schema: { params: params({ id: hash }) } },
    async (request) => gateway.history(request.params.id),
  );
  app.get("/api/chain/status", async () => gateway.network());
  app.get<{ Params: { address: string } }>(
    "/api/contracts/:address",
    {
      schema: {
        params: params({
          address: { type: "string", pattern: "^0x[0-9a-fA-F]{40}$" },
        }),
      },
    },
    async (request) => gateway.contract(request.params.address),
  );
  app.get<{ Querystring: { before?: number; limit?: number } }>(
    "/api/blocks",
    {
      schema: {
        querystring: {
          type: "object",
          additionalProperties: false,
          properties: {
            before: { type: "integer", minimum: 0, maximum: 100000000 },
            limit: { type: "integer", minimum: 1, maximum: 50 },
          },
        },
      },
    },
    async (request) =>
      gateway.blocks(request.query.before, request.query.limit),
  );
  app.get<{ Params: { value: string } }>(
    "/api/blocks/:value",
    {
      schema: {
        params: params({
          value: {
            type: "string",
            pattern: "^(0x[0-9a-fA-F]{64}|[0-9]{1,8})$",
          },
        }),
      },
    },
    async (request) => gateway.block(request.params.value),
  );
  app.get<{ Params: { hash: string } }>(
    "/api/transactions/:hash",
    { schema: { params: params({ hash }) } },
    async (request) => gateway.transaction(request.params.hash),
  );
  function institution(
    headers: Record<string, unknown>,
    expected: string,
  ): InstitutionKey {
    if (headers["x-demo-institution"] !== expected)
      throw new AppError(
        403,
        "WRONG_INSTITUTION",
        "Bu adım için doğru kurumu seçin.",
      );
    return expected as InstitutionKey;
  }
  app.post<{ Body: BalanceTopUp }>(
    "/api/ptt/top-ups",
    {
      schema: {
        body: params({
          topUpId: hash,
          customerId: hash,
          amountKurus: { type: "string", pattern: "^[1-9][0-9]{0,72}$" },
        }),
      },
    },
    async (request, reply) => {
      institution(request.headers, "ptt");
      if (!gateway.topUp)
        throw new AppError(
          409,
          "TOP_UP_UNAVAILABLE",
          "Bu defter bakiye yüklemeyi desteklemiyor.",
        );
      const result = await gateway.topUp(request.body);
      return reply.code(result.status === "CONFIRMED" ? 200 : 202).send(result);
    },
  );
  app.post<{ Params: { operator: string }; Body: Registration }>(
    "/api/operators/:operator/passages",
    {
      schema: {
        params: params({ operator: operators }),
        body: {
          ...params({
            passageId: hash,
            customerId: hash,
            routeId: hash,
            plate: { type: "string", minLength: 1, maxLength: 20 },
          }),
          properties: {
            passageId: hash,
            customerId: hash,
            routeId: hash,
            plate: { type: "string", minLength: 1, maxLength: 20 },
            tagId: { type: "string", minLength: 1, maxLength: 40 },
          },
        },
      },
    },
    async (request, reply) => {
      const result = await gateway.action(
        "register",
        institution(request.headers, request.params.operator),
        request.body.passageId,
        request.body,
      );
      return reply.code(result.status === "CONFIRMED" ? 200 : 202).send(result);
    },
  );
  for (const action of ["collect", "distribute"] as const)
    app.post<{ Params: { id: string } }>(
      `/api/ptt/passages/:id/${action}`,
      { schema: { params: params({ id: hash }), body: params({}) } },
      async (request, reply) => {
        const result = await gateway.action(
          action,
          institution(request.headers, "ptt"),
          request.params.id,
        );
        return reply
          .code(result.status === "CONFIRMED" ? 200 : 202)
          .send(result);
      },
    );
  app.addHook("onClose", async () => gateway.close());
  return app;
}
