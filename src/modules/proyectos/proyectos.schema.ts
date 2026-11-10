import { z } from "zod";
import { ESTADOS_PROYECTO, TIPOS_PROYECTO } from "./proyectos.model.js";
import {
  booleanoQuery,
  conAlMenosUnCampo,
  fechaMes,
  idMongo,
  listaTextos,
  paginacionSchema,
  slugSchema,
  texto,
  urlHttps,
} from "../../utils/validaciones.js";

const opciones = (valores: readonly string[]) => ({ message: `Valor inválido. Opciones: ${valores.join(", ")}` });

const imagen = z.object({ url: urlHttps.nullable().default(null), alt: texto(200) });
const documento = z.object({ url: urlHttps.nullable().default(null), titulo: texto(120) });
const repositorio = z.object({ nombre: texto(60), url: urlHttps });

const campos = {
  titulo: texto(80),
  slug: slugSchema,
  tipo: z.enum(TIPOS_PROYECTO, opciones(TIPOS_PROYECTO)),
  rol: texto(80),
  fecha: fechaMes,
  resumen: texto(160),
  descripcion: texto(5000),
  tecnologias: listaTextos(60, 60),
  repositorios: z.array(repositorio).max(10, "Máximo 10 repositorios"),
  // La primera imagen es la portada
  galeria: z.array(imagen).max(20, "Máximo 20 imágenes en la galería"),
  documentos: z.array(documento).max(10, "Máximo 10 documentos"),
  destacado: z.boolean({ error: "destacado tiene que ser true o false" }),
  estado: z.enum(ESTADOS_PROYECTO, opciones(ESTADOS_PROYECTO)),
  orden: z.number({ error: "orden tiene que ser un número" }).int().min(1, "orden tiene que ser 1 o más"),
};

/** POST: obligatorios titulo, tipo, rol, fecha, resumen y descripcion. El resto tiene valor por defecto */
export const crearProyectoSchema = z.object(campos).partial({
  slug: true,
  tecnologias: true,
  repositorios: true,
  galeria: true,
  documentos: true,
  destacado: true,
  estado: true,
  orden: true,
});

/** PATCH: solo los campos que cambian (cada uno reemplaza su valor completo, incluidas listas y objetos) */
export const actualizarProyectoSchema = conAlMenosUnCampo(z.object(campos).partial());

/** PUT /orden: todos los ids de los proyectos, en el orden nuevo */
export const reordenarSchema = z.object({
  ids: z
    .array(idMongo)
    .min(1, "Mandá al menos un id")
    .max(200, "Máximo 200 ids")
    .refine((ids) => new Set(ids).size === ids.length, "Hay ids repetidos"),
});

/** DELETE /:id/galeria: la URL de la foto a eliminar, tal cual está en la galería */
export const eliminarImagenSchema = z.object({ url: urlHttps });

export const listarPublicosQuerySchema =paginacionSchema(50).extend({ destacado: booleanoQuery.optional() });
export const listarAdminQuerySchema = paginacionSchema(50).extend({
  estado: z.enum(ESTADOS_PROYECTO, opciones(ESTADOS_PROYECTO)).optional(),
});

export type CrearProyectoInput = z.infer<typeof crearProyectoSchema>;
export type ActualizarProyectoInput = z.infer<typeof actualizarProyectoSchema>;
export type EliminarImagenInput = z.infer<typeof eliminarImagenSchema>;
export type ListarPublicosQuery =z.infer<typeof listarPublicosQuerySchema>;
export type ListarAdminQuery = z.infer<typeof listarAdminQuerySchema>;
