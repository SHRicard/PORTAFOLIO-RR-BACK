import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { env } from "../config/env.js";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { Entrada } from "../modules/blog/blog.model.js";
import { crearEntradaSchema } from "../modules/blog/blog.schema.js";
import { slugSchema } from "../utils/validaciones.js";

/**
 * CARGA DEL BLOG
 * --------------
 * Pasa seed/blog.json a la colección `blog`. Está separado de seed:portafolio para poder
 * cargar o quitar entradas sin volver a pisar el perfil, los proyectos ni sus imágenes.
 *
 *   npm run seed:blog                   carga las entradas
 *   npm run seed:blog -- --simular      muestra qué haría, sin escribir nada
 *   npm run seed:blog -- --borrar       borra de la base las entradas cuyo slug está en el JSON
 *
 * Cómo reconoce lo que ya existe: por slug.
 *
 * Importante:
 *   - Solo toca las entradas cuyo slug está en el JSON. Las creadas desde el panel no se tocan.
 *   - A diferencia de la API, acá se fija `publicadoEn`, así las entradas tienen fechas distintas.
 *   - El JSON manda: si editaste una de estas entradas desde el panel, volver a correrlo pisa esos cambios.
 */

const SIMULAR = process.argv.includes("--simular");
const BORRAR = process.argv.includes("--borrar");
const RUTA_SEED = resolve(process.cwd(), "seed/blog.json");

// Lo mismo que acepta POST /blog, con slug obligatorio (identifica la entrada) y publicadoEn
const entradaSeedSchema = crearEntradaSchema
  .extend({
    slug: slugSchema,
    publicadoEn: z.coerce.date({ error: "Fecha inválida: usá el formato AAAA-MM-DD" }).nullable().default(null),
  })
  .refine((e) => e.estado !== "publicado" || e.publicadoEn, {
    message: "Una entrada publicada necesita publicadoEn",
    path: ["publicadoEn"],
  });

const totales = { creados: 0, actualizados: 0, sinCambios: 0, borrados: 0, errores: 0 };

function reportarError(nombre: string, detalle: string) {
  totales.errores++;
  console.error(`  ✗ ${nombre}: ${detalle}`);
}

async function cargar(items: unknown[]) {
  console.log(`\nEntradas (${items.length})`);

  for (const [i, item] of items.entries()) {
    const validacion = entradaSeedSchema.safeParse(item);
    if (!validacion.success) {
      const detalle = validacion.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(" | ");
      reportarError(`entradas[${i}]`, detalle);
      continue;
    }

    const datos = validacion.data;
    try {
      const existente = await Entrada.findOne({ slug: datos.slug });

      if (!existente) {
        if (!SIMULAR) await Entrada.create(datos);
        totales.creados++;
        console.log(`  + ${datos.titulo}`);
        continue;
      }

      existente.set(datos);
      if (!existente.isModified()) {
        totales.sinCambios++;
        console.log(`  = ${datos.titulo}`);
        continue;
      }

      if (!SIMULAR) await existente.save();
      totales.actualizados++;
      console.log(`  ~ ${datos.titulo}`);
    } catch (err) {
      reportarError(datos.titulo, err instanceof Error ? err.message : String(err));
    }
  }
}

async function borrar(items: unknown[]) {
  const slugs = items.map((item) => (item as { slug?: unknown }).slug).filter((s) => typeof s === "string");
  const entradas = await Entrada.find({ slug: { $in: slugs } }).select("titulo");
  console.log(`\nEntradas a borrar (${entradas.length} de ${slugs.length} en el JSON)`);

  for (const entrada of entradas) {
    if (!SIMULAR) await entrada.deleteOne();
    totales.borrados++;
    console.log(`  - ${entrada.titulo}`);
  }
}

function leerSeed() {
  try {
    return JSON.parse(readFileSync(RUTA_SEED, "utf8"));
  } catch (err) {
    throw new Error(`No se pudo leer ${RUTA_SEED}: ${err instanceof Error ? err.message : err}`);
  }
}

/** Host y base de la conexión, sin usuario ni contraseña */
const destino = () =>
  env.MONGODB_URI.replace(/^mongodb(\+srv)?:\/\//, "")
    .replace(/^.*@/, "")
    .split("?")[0];

async function main() {
  const items: unknown[] = leerSeed().entradas ?? [];

  console.log(`Base: ${destino()}`);
  if (SIMULAR) console.log("Modo simulación: no se escribe nada");
  else console.log(BORRAR ? "Borrando entradas..." : "Cargando entradas...");

  await connectDatabase();

  try {
    if (BORRAR) await borrar(items);
    else await cargar(items);
  } finally {
    await disconnectDatabase();
  }

  const condicional = (real: string, simulado: string) => (SIMULAR ? simulado : real);
  console.log(
    BORRAR
      ? `\n${condicional("Borradas", "Se borrarían")}: ${totales.borrados}`
      : `\n${condicional("Creadas", "Se crearían")}: ${totales.creados} · ${condicional("Actualizadas", "Se actualizarían")}: ${totales.actualizados}` +
          ` · Sin cambios: ${totales.sinCambios} · Errores: ${totales.errores}`,
  );
  if (totales.errores > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error("❌ No se pudo completar la carga:", err instanceof Error ? err.message : err);
  process.exit(1);
});
