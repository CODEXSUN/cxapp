import type { FastifyInstance } from "fastify";
import { registerHsnCodesRoutes } from "./hsn-codes.routes.js";

export const hsnCodesModule = {
  key: "core.common.products.hsnCodes",
  label: "HSN code / SAC code",
  register(app: FastifyInstance) {
    return registerHsnCodesRoutes(app);
  }
};
