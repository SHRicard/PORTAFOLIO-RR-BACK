import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { env } from "../config/env.js";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { Proyecto } from "../modules/proyectos/proyectos.model.js";

/**
 * MIGRACIÓN: PROYECTOS MÁS SIMPLES (2026-11-09)
 * ---------------------------------------------
 * El proyecto dejó de tener `enlaces` y `portada`:
 *
 *   enlaces.repositorios   ->  repositorios (directo en el proyecto)
 *   portada                ->  primera imagen de galeria
 *   enlaces.demo, enlaces.demoPorSolicitud, enlaces.tiendas, enlaces.apkDemo  ->  se borran
 *
 *   npm run migrar:proyectos                 migra
 *   npm run migrar:proyectos -- --simular    muestra qué haría, sin escribir nada
 *
 * Antes de escribir guarda los proyectos tal cual estaban en seed/respaldos/ (no se sube a git).
 * Se puede correr más de una vez: los proyectos ya migrados no se tocan.
 */

const SIMULAR = process.argv.includes("--simular");
const CAMPOS_VIEJOS = ["enlaces", "portada"] as const;

/** Host y base de la conexión, sin usuario ni contraseña */
const destino = () =>
  env.MONGODB_URI.replace(/^mongodb(\+srv)?:\/\//, "")
    .replace(/^.*@/, "")
    .split("?")[0];

interface ProyectoViejo {
  titulo?: string;
  enlaces?: {
    demo?: string | null;
    demoPorSolicitud?: boolean;
    repositorios?: unknown[];
    tiendas?: unknown[];
    apkDemo?: { url?: string | null; nota?: string } | null;
  };
  portada?: unknown;
  galeria?: unknown[];
}

/** Lo que se pierde de un proyecto, en una línea */
function loQueSeBorra({ enlaces = {} }: ProyectoViejo) {
  const partes = [];
  if (enlaces.demo) partes.push(`demo (${enlaces.demo})`);
  if (enlaces.demoPorSolicitud) partes.push("demoPorSolicitud");
  if (enlaces.tiendas?.length) partes.push(`${enlaces.tiendas.length} tienda(s)`);
  if (enlaces.apkDemo) partes.push(`apkDemo${enlaces.apkDemo.url ? ` (${enlaces.apkDemo.url})` : ""}`);
  return partes.length ? partes.join(", ") : "nada";
}

async function main() {
  console.log(`Base: ${destino()}`);
  console.log(SIMULAR ? "Modo simulación: no se escribe nada" : "Migrando...");

  await connectDatabase();

  try {
    // Se lee y se escribe con el driver nativo: el modelo nuevo ya no conoce los campos viejos
    const coleccion = Proyecto.collection;
    const filtro = { $or: CAMPOS_VIEJOS.map((campo) => ({ [campo]: { $exists: true } })) };
    const viejos = await coleccion.find(filtro).toArray();

    if (viejos.length === 0) {
      console.log("\n= Nada para migrar: todos los proyectos ya tienen el formato nuevo");
      return;
    }

    for (const doc of viejos) {
      const p = doc as ProyectoViejo;
      const repos = p.enlaces?.repositorios?.length ?? 0;
      const imagenes = (p.galeria?.length ?? 0) + (p.portada ? 1 : 0);
      console.log(`\n~ ${p.titulo}`);
      console.log(`    repositorios: ${repos} · galeria: ${imagenes} imagen(es)${p.portada ? " (la portada pasa a ser la primera)" : ""}`);
      console.log(`    se borra: ${loQueSeBorra(p)}`);
    }

    if (SIMULAR) return;

    // Respaldo de los proyectos tal cual estaban, por si hace falta recuperar algo
    const carpeta = resolve(process.cwd(), "seed/respaldos");
    mkdirSync(carpeta, { recursive: true });
    const respaldo = resolve(carpeta, `proyectos-antes-de-migrar-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    writeFileSync(respaldo, JSON.stringify(viejos, null, 2) + "\n");
    console.log(`\nRespaldo: ${respaldo}`);

    const resultado = await coleccion.updateMany(filtro, [
      {
        $set: {
          repositorios: { $ifNull: ["$repositorios", { $ifNull: ["$enlaces.repositorios", []] }] },
          galeria: {
            $cond: [
              { $ifNull: ["$portada", false] },
              { $concatArrays: [["$portada"], { $ifNull: ["$galeria", []] }] },
              { $ifNull: ["$galeria", []] },
            ],
          },
        },
      },
      // Mismo orden de campos que el modelo: repositorios y galeria quedan después de tecnologias, no al final
      {
        $replaceWith: {
          $mergeObjects: [
            {
              _id: "$_id",
              titulo: "$titulo",
              slug: "$slug",
              tipo: "$tipo",
              rol: "$rol",
              fecha: "$fecha",
              resumen: "$resumen",
              descripcion: "$descripcion",
              tecnologias: "$tecnologias",
              repositorios: "$repositorios",
              galeria: "$galeria",
            },
            "$$ROOT",
          ],
        },
      },
      { $unset: [...CAMPOS_VIEJOS] },
    ]);

    // Comprobación: cada proyecto migrado tiene que cumplir el modelo nuevo
    for (const { _id } of viejos) {
      const migrado = await Proyecto.findById(_id);
      if (!migrado) throw new Error(`El proyecto ${String(_id)} no se encontró después de migrar`);
      await migrado.validate().catch((err: Error) => {
        throw new Error(`"${migrado.titulo}" quedó inválido: ${err.message}`);
      });
    }

    console.log(`✓ Migrados: ${resultado.modifiedCount} proyecto(s)`);
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  console.error("❌ No se pudo completar la migración:", err instanceof Error ? err.message : err);
  process.exit(1);
});
