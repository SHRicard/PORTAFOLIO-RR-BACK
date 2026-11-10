import { env } from "../config/env.js";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { CLAVE_PERFIL, Perfil } from "../modules/perfil/perfil.model.js";

/**
 * MIGRACIÓN: CONTACTO DEL PERFIL (2026-11-09)
 * -------------------------------------------
 * El perfil pasó de tener `correoContacto` y `redes` sueltos a un único bloque `contacto`.
 * Este script mueve los datos que ya están en la base al formato nuevo:
 *
 *   correoContacto  ->  contacto.correo
 *   redes           ->  contacto.redes
 *   (lo nuevo)      ->  telefono: null, mensaje: "", abiertoA: [], tiempoRespuesta: "", horario: "", agenda: null
 *
 *   npm run migrar:contacto                 migra
 *   npm run migrar:contacto -- --simular    muestra qué haría, sin escribir nada
 *
 * Se puede correr más de una vez: si el perfil ya está migrado, no hace nada.
 * Si `contacto` ya existe (por ejemplo, porque se corrió el seed antes), lo deja como está
 * y solo borra los campos viejos.
 */

const SIMULAR = process.argv.includes("--simular");

/** Host y base de la conexión, sin usuario ni contraseña */
const destino = () =>
  env.MONGODB_URI.replace(/^mongodb(\+srv)?:\/\//, "")
    .replace(/^.*@/, "")
    .split("?")[0];

const CAMPOS_VIEJOS = ["correoContacto", "redes"] as const;

async function main() {
  console.log(`Base: ${destino()}`);
  console.log(SIMULAR ? "Modo simulación: no se escribe nada" : "Migrando...");

  await connectDatabase();

  try {
    // Se lee y se escribe con el driver nativo: el modelo nuevo ya no conoce los campos viejos
    const coleccion = Perfil.collection;
    const filtro = { clave: CLAVE_PERFIL, $or: CAMPOS_VIEJOS.map((campo) => ({ [campo]: { $exists: true } })) };

    const actual = await coleccion.findOne(filtro, { projection: { correoContacto: 1, redes: 1, contacto: 1 } });
    if (!actual) {
      console.log("\n= Nada para migrar: el perfil no existe o ya tiene el formato nuevo");
      return;
    }

    const redes = Array.isArray(actual.redes) ? actual.redes.length : 0;
    console.log(
      actual.contacto
        ? "\n~ Ya tiene `contacto`: se conserva y solo se borran correoContacto y redes"
        : `\n~ correoContacto (${actual.correoContacto ?? "vacío"}) y ${redes} red(es) pasan a contacto`,
    );

    if (SIMULAR) return;

    await coleccion.updateOne({ _id: actual._id }, [
      {
        $set: {
          contacto: {
            $ifNull: [
              "$contacto",
              {
                correo: "$correoContacto",
                telefono: null,
                redes: { $ifNull: ["$redes", []] },
                mensaje: "",
                abiertoA: [],
                tiempoRespuesta: "",
                horario: "",
                agenda: null,
              },
            ],
          },
        },
      },
      { $unset: [...CAMPOS_VIEJOS] },
    ]);

    // Comprobación: el documento migrado tiene que cumplir el modelo nuevo
    const migrado = await Perfil.findById(actual._id);
    if (!migrado) throw new Error("El perfil migrado no se encontró");
    await migrado.validate().catch((err: Error) => {
      throw new Error(`El perfil quedó inválido: ${err.message}`);
    });

    console.log(`✓ Migrado. contacto.correo = ${migrado.contacto.correo}, redes = ${migrado.contacto.redes.length}`);
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  console.error("❌ No se pudo completar la migración:", err instanceof Error ? err.message : err);
  process.exit(1);
});
