import type { z } from "zod";
import { booleanoQuery, paginacionSchema } from "../../utils/validaciones.js";

// exito=true -> solo las peticiones que salieron bien; exito=false -> solo los errores
export const listarLogsQuerySchema = paginacionSchema(50).extend({ exito: booleanoQuery.optional() });

export type ListarLogsQuery = z.infer<typeof listarLogsQuerySchema>;
