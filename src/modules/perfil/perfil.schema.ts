import { z } from "zod";
import {
  CATEGORIAS_HABILIDAD,
  MODALIDADES,
  NIVELES_IDIOMA,
  REDES,
  TIPOS_DATO_CURIOSO,
} from "./perfil.model.js";
import { conAlMenosUnCampo, listaTextos, texto, textoOpcional, urlHttps } from "../../utils/validaciones.js";

const opciones = (valores: readonly string[]) => ({ message: `Valor inválido. Opciones: ${valores.join(", ")}` });

/** Formato internacional, con + y código de país, para que funcione el link de WhatsApp (wa.me) */
const TELEFONO_INTERNACIONAL = /^\+[0-9][0-9\s\-()]{5,24}$/;

/**
 * Bloque de contacto completo. Lo opcional que no se mande queda vacío ("", [] o null).
 * En PATCH se manda entero: reemplaza el contacto anterior.
 */
const contactoSchema = z.object({
  correo: z.string().trim().toLowerCase().max(120, "Máximo 120 caracteres").email("Correo electrónico inválido"),
  telefono: z
    .object({
      numero: z
        .string()
        .trim()
        .regex(TELEFONO_INTERNACIONAL, "Teléfono inválido: usá el formato internacional, por ejemplo +54 9 11 5555-1234"),
      whatsapp: z.boolean({ error: "whatsapp tiene que ser true o false" }).default(false),
    })
    .nullable()
    .default(null),
  redes: z
    .array(z.object({ tipo: z.enum(REDES, opciones(REDES)), url: urlHttps }))
    .max(20, "Máximo 20 redes")
    .default([]),
  mensaje: textoOpcional(200).default(""),
  abiertoA: listaTextos(10, 40).default([]),
  tiempoRespuesta: textoOpcional(60).default(""),
  horario: textoOpcional(80).default(""),
  agenda: urlHttps.nullable().default(null),
});

/** Id de una vista del front: minúsculas y números, separados por puntos o guiones (ej. "mi.universo", "rr-dev") */
const VISTA = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

/**
 * Diseño de la web pública. El backend no conoce la lista de vistas (viven en el front):
 * solo controla el formato. null = la vista que el front tenga por defecto.
 */
const vistaSchema = z
  .string()
  .trim()
  .max(40, "Máximo 40 caracteres")
  .regex(VISTA, "Vista inválida: solo minúsculas, números, puntos y guiones (ej. mi.universo)")
  .nullable();

/** Campos del perfil, sin valores por defecto (los usan PUT y PATCH) */
const campos = {
  nombreVisible: texto(80),
  rol: texto(80),
  frase: texto(100),
  ubicacion: z.object({ ciudad: texto(80), pais: texto(80) }),
  modalidad: z.enum(MODALIDADES, opciones(MODALIDADES)),
  disponibilidad: z.object({
    disponible: z.boolean({ error: "disponible tiene que ser true o false" }),
    texto: textoOpcional(160).default(""),
  }),
  bioCorta: texto(280),
  bioLarga: texto(2000),
  contacto: contactoSchema,
  habilidades: z
    .array(z.object({ nombre: texto(50), categoria: z.enum(CATEGORIAS_HABILIDAD, opciones(CATEGORIAS_HABILIDAD)) }))
    .max(100, "Máximo 100 habilidades"),
  idiomas: z
    .array(z.object({ idioma: texto(40), nivel: z.enum(NIVELES_IDIOMA, opciones(NIVELES_IDIOMA)) }))
    .max(20, "Máximo 20 idiomas"),
  datosCuriosos: z
    .array(
      z.object({ titulo: texto(60), valor: texto(100), tipo: z.enum(TIPOS_DATO_CURIOSO, opciones(TIPOS_DATO_CURIOSO)) }),
    )
    .max(30, "Máximo 30 datos curiosos"),
  foto: z.object({ url: urlHttps.nullable().default(null), alt: texto(200) }).nullable(),
  cv: z.object({ url: urlHttps.nullable().default(null) }).nullable(),
  vista: vistaSchema,
};

/**
 * PUT: el perfil completo. Crea el perfil si no existe o lo reemplaza entero.
 * Las listas que no se manden quedan vacías y foto/cv quedan en null. La vista, si no se manda, no cambia.
 */
export const guardarPerfilSchema = z.object({
  ...campos,
  habilidades: campos.habilidades.default([]),
  idiomas: campos.idiomas.default([]),
  datosCuriosos: campos.datosCuriosos.default([]),
  foto: campos.foto.default(null),
  cv: campos.cv.default(null),
  // Sin default a propósito: si no se manda, se conserva la vista elegida (el seed no la pisa)
  vista: campos.vista.optional(),
});

/** PATCH: solo los campos que cambian (cada uno reemplaza su valor completo, incluidas listas y objetos) */
export const actualizarPerfilSchema = conAlMenosUnCampo(z.object(campos).partial());

export type GuardarPerfilInput = z.infer<typeof guardarPerfilSchema>;
export type ActualizarPerfilInput = z.infer<typeof actualizarPerfilSchema>;
