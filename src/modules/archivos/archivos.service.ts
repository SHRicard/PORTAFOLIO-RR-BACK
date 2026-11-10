import { createHash } from "node:crypto";
import { Archivo, REGLAS_ARCHIVO } from "./archivos.model.js";
import { Proyecto } from "../proyectos/proyectos.model.js";
import { Entrada } from "../blog/blog.model.js";
import { Perfil } from "../perfil/perfil.model.js";
import { Estudio } from "../estudios/estudios.model.js";
import { AppError } from "../../utils/AppError.js";
import { env } from "../../config/env.js";
import { metaPaginacion } from "../../utils/validaciones.js";
import type { FirmarSubidaInput, ListarArchivosQuery, RegistrarArchivoInput } from "./archivos.schema.js";

const API_CLOUDINARY = "https://api.cloudinary.com/v1_1";

/**
 * Qué pasó con el archivo cuando un recurso dejó de usar su URL:
 * - "borrado": se borró de Cloudinary (y de la biblioteca, si estaba registrado)
 * - "en-uso": otro recurso usa la misma URL, así que no se tocó
 * - "externo": no es un archivo del portafolio en Cloudinary (un link de GitHub, de otra cuenta...): no hay nada que borrar
 */
export type ResultadoLiberar = "borrado" | "en-uso" | "externo";

/** Credenciales de Cloudinary. Si faltan en el .env, el servicio responde 503 */
function cloudinary() {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = env;
  if (!cloudName || !apiKey || !apiSecret) throw new AppError(503, "Cloudinary no está configurado en el servidor");
  return { cloudName, apiKey, apiSecret };
}

/**
 * Firma de Cloudinary: los parámetros ordenados por nombre ("a=1&b=2"), seguidos del API secret, en SHA-1.
 * El secret nunca sale del servidor: el panel solo recibe la firma.
 */
export function firmarParametros(parametros: Record<string, string | number>, apiSecret: string) {
  const cadena = Object.keys(parametros)
    .sort()
    .map((clave) => `${clave}=${parametros[clave]}`)
    .join("&");
  return createHash("sha1").update(cadena + apiSecret).digest("hex");
}

const ahora = () => Math.floor(Date.now() / 1000);

/** Que la URL sea de nuestra cuenta y corresponda al publicId: si no, un DELETE podría borrar otro archivo */
function validarUbicacion({ publicId, url, formato }: RegistrarArchivoInput) {
  const { cloudName } = cloudinary();
  if (!url.startsWith(`https://res.cloudinary.com/${cloudName}/`)) {
    throw AppError.badRequest("La URL no pertenece a la cuenta de Cloudinary del portafolio");
  }
  // La URL de Cloudinary termina en "/<publicId>.<formato>"
  if (!url.endsWith(`/${publicId}.${formato}`)) {
    throw AppError.badRequest("El publicId y el formato no coinciden con la URL");
  }
}

async function borrarDeCloudinary(publicId: string) {
  const { cloudName, apiKey, apiSecret } = cloudinary();
  const parametros = { invalidate: "true", public_id: publicId, timestamp: ahora() };
  const respuesta = await fetch(`${API_CLOUDINARY}/${cloudName}/image/destroy`, {
    method: "POST",
    body: new URLSearchParams({
      ...parametros,
      timestamp: String(parametros.timestamp),
      api_key: apiKey,
      signature: firmarParametros(parametros, apiSecret),
    }),
    signal: AbortSignal.timeout(10_000), // si Cloudinary no responde en 10 s, se corta y responde 502
  }).catch(() => null);

  const resultado = (await respuesta?.json().catch(() => null)) as { result?: string } | null;
  // "not found": ya no estaba en Cloudinary, igual se limpia la biblioteca
  if (resultado?.result !== "ok" && resultado?.result !== "not found") {
    throw new AppError(502, "Cloudinary no pudo borrar el archivo. Probá de nuevo en unos minutos");
  }
}

/**
 * ¿Algún recurso del portafolio guarda esta URL? Si se suma un recurso con imágenes o PDF, agregarlo acá.
 * exceptoProyecto: el proyecto que la está soltando (su galería no cuenta; sus documentos sí)
 */
async function urlEnUso(url: string, exceptoProyecto?: string) {
  const usos = await Promise.all([
    Proyecto.exists({
      $or: [
        { "galeria.url": url, ...(exceptoProyecto && { _id: { $ne: exceptoProyecto } }) },
        { "documentos.url": url },
      ],
    }),
    Entrada.exists({ $or: [{ "portada.url": url }, { "galeria.url": url }, { "documentos.url": url }] }),
    Perfil.exists({ $or: [{ "foto.url": url }, { "cv.url": url }] }),
    Estudio.exists({ "certificado.url": url }),
  ]);
  return usos.some(Boolean);
}

/**
 * Para las URL que no están en la biblioteca (por ejemplo, pegadas a mano): saca el publicId si la URL
 * es de la cuenta y de la carpeta del portafolio, con la forma que devuelve la subida
 * (".../image/upload/v123/<publicId>.<formato>"). Con cualquier otra forma devuelve null y no se borra nada.
 */
function publicIdDesdeUrl(url: string) {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_CARPETA: carpeta } = env;
  const base = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (!cloudName || !url.startsWith(base)) return null;

  const ruta = url.slice(base.length).replace(/^v\d+\//, "");
  const publicId = /^(.+)\.[a-z0-9]+$/i.exec(ruta)?.[1];
  // Si tiene transformaciones (ej. "w_300/...") no arranca con la carpeta: mejor no adivinar
  return publicId?.startsWith(`${carpeta}/`) ? publicId : null;
}

/** La lógica de negocio vive acá. El controlador solo recibe y responde. */
export const archivosService = {
  /**
   * Firma una subida directa del panel a Cloudinary. La firma fija la carpeta y los formatos permitidos,
   * y vence a la hora (regla de Cloudinary).
   */
  firmarSubida({ tipo, carpeta }: FirmarSubidaInput) {
    const { cloudName, apiKey, apiSecret } = cloudinary();
    const reglas = REGLAS_ARCHIVO[tipo];
    const parametros = {
      allowed_formats: reglas.formatos.join(","),
      folder: carpeta ? `${env.CLOUDINARY_CARPETA}/${carpeta}` : env.CLOUDINARY_CARPETA,
      timestamp: ahora(),
    };

    return {
      // Las imágenes y los PDF se suben como "image" (así Cloudinary también puede mostrar los PDF)
      urlSubida: `${API_CLOUDINARY}/${cloudName}/image/upload`,
      campos: { ...parametros, api_key: apiKey, signature: firmarParametros(parametros, apiSecret) },
      formatos: reglas.formatos,
      maxBytes: reglas.maxBytes,
    };
  },

  /** Guarda en la biblioteca un archivo que el panel ya subió a Cloudinary */
  async registrar(input: RegistrarArchivoInput) {
    validarUbicacion(input);
    const archivo = await Archivo.create(input);
    return archivo.toJSON();
  },

  async listar({ page, limit, tipo }: ListarArchivosQuery) {
    const filtro = tipo ? { tipo } : {};
    const [archivos, total] = await Promise.all([
      Archivo.find(filtro)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Archivo.countDocuments(filtro),
    ]);
    return { archivos: archivos.map((a) => a.toJSON()), paginacion: metaPaginacion(page, limit, total) };
  },

  /** Lo borra de Cloudinary y de la biblioteca. NO quita su URL de los recursos que la usen */
  async eliminar(id: string) {
    const archivo = await Archivo.findById(id);
    if (!archivo) throw AppError.notFound("Archivo no encontrado");

    await borrarDeCloudinary(archivo.publicId);
    await archivo.deleteOne();
  },

  /**
   * Para cuando un recurso deja de usar una URL (por ejemplo, al eliminar una foto de un proyecto):
   * si nadie más la usa y es un archivo del portafolio, lo borra de Cloudinary y de la biblioteca.
   * excepto: el recurso que la suelta (todavía la tiene guardada). Si Cloudinary falla, lanza 502 o 503
   */
  async liberar(url: string, excepto: { proyecto?: string } = {}): Promise<ResultadoLiberar> {
    if (await urlEnUso(url, excepto.proyecto)) return "en-uso";

    const archivo = await Archivo.findOne({ url });
    const publicId = archivo?.publicId ?? publicIdDesdeUrl(url);
    if (!publicId) return "externo";

    await borrarDeCloudinary(publicId); // "not found" cuenta como borrado: reintentar no falla
    await archivo?.deleteOne();
    return "borrado";
  },
};
