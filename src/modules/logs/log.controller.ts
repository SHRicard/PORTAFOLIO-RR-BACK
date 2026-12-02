import type { RequestHandler } from "express";
import { logService } from "./log.service.js";
import { listarLogsQuerySchema } from "./log.schema.js";

export const listar: RequestHandler = async (req, res) => {
  const query = listarLogsQuerySchema.parse(req.query);
  const data = await logService.listar(query);
  res.json({ ok: true, data });
};

export const vaciar: RequestHandler = async (_req, res) => {
  const data = await logService.vaciar();
  res.json({ ok: true, data });
};
