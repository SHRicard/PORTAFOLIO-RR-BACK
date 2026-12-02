import { Log } from "./log.model.js";
import { env } from "../../config/env.js";
import { metaPaginacion } from "../../utils/validaciones.js";
import type { ListarLogsQuery } from "./log.schema.js";

/** Acción de GET /logs (ver log.routes.ts) */
export const ACCION_LISTAR = "logs.listar";

export interface NuevoLog {
  accion: string;
  metodo: string;
  ruta: string;
  estado: number;
  exito: boolean;
  usuario?: string;
  detalles?: Record<string, string>;
  camposEnviados?: string[];
  ip?: string;
  userAgent?: string;
  duracionMs: number;
}

export const logService = {
  /**
   * Guarda un log. Nunca lanza: si la base falla, se avisa por consola y la app sigue.
   * (Se llama después de responder, así que un error acá no puede romper la petición)
   */
  async registrar(entrada: NuevoLog) {
    try {
      await Log.create(entrada);
    } catch (err) {
      console.error("⚠️  No se pudo guardar el log de auditoría:", err);
    }
  },

  /**
   * Para el panel: del más nuevo al más viejo, opcionalmente solo los exitosos o solo los errores.
   * No incluye las consultas a esta misma lista (`logs.listar`): se guardan, pero taparían todo lo demás.
   */
  async listar({ page, limit, exito }: ListarLogsQuery) {
    const visibles = { accion: { $ne: ACCION_LISTAR } };
    const filtro = exito === undefined ? visibles : { ...visibles, exito };
    const [logs, ok, errores] = await Promise.all([
      Log.find(filtro)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Log.countDocuments({ ...visibles, exito: true }),
      Log.countDocuments({ ...visibles, exito: false }),
    ]);
    const total = exito === undefined ? ok + errores : exito ? ok : errores;
    return {
      logs: logs.map((l) => l.toJSON()),
      paginacion: metaPaginacion(page, limit, total),
      resumen: { total: ok + errores, ok, errores },
      retencionDias: env.LOG_RETENTION_DAYS,
    };
  },

  /** Borra todos los logs. El de esta misma petición (`logs.vaciar`) se guarda después, así queda constancia */
  async vaciar() {
    const { deletedCount } = await Log.deleteMany({});
    return { borrados: deletedCount };
  },
};
