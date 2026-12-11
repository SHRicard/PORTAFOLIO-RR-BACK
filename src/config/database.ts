import mongoose from "mongoose";
import { env } from "./env.js";

/** Cuánto esperar a que MongoDB responda antes de dar error (Mongoose espera 30 s por defecto) */
const ESPERA_MS = 10_000;

/** Host y base de la conexión, sin usuario ni contraseña: se puede mostrar en consola */
export const destinoDeLaBase = () =>
  env.MONGODB_URI.replace(/^mongodb(\+srv)?:\/\//, "")
    .replace(/^.*@/, "")
    .split("?")[0];

/** MongoDB no respondió a tiempo. El mensaje ya explica qué revisar, así que alcanza con mostrarlo tal cual */
export class MongoSinRespuestaError extends Error {
  constructor(cause: unknown) {
    const destino = destinoDeLaBase();
    const pista = destino.includes(".mongodb.net")
      ? [
          "Lo más probable es que tu IP pública no esté autorizada en Atlas (tu proveedor de internet puede cambiarla).",
          'Agregala en cloud.mongodb.com → Security → Network Access → Add IP Address → "Add Current IP Address",',
          'esperá a que figure "Active" y volvé a arrancar.',
        ]
      : [
          "Fijate que MongoDB esté corriendo (servicio mongod o tu contenedor de Docker)",
          "y que MONGODB_URI en .env apunte al host y puerto correctos.",
        ];
    super([`MongoDB no respondió en ${ESPERA_MS / 1000} s (${destino}).`, ...pista].join("\n   "), { cause });
    this.name = "MongoSinRespuestaError";
  }
}

export async function connectDatabase(): Promise<void> {
  console.log(`⏳ Conectando a MongoDB (${destinoDeLaBase()})...`);
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: ESPERA_MS });
  } catch (err) {
    if (err instanceof mongoose.Error.MongooseServerSelectionError) throw new MongoSinRespuestaError(err);
    throw err;
  }
  console.log("✅ MongoDB conectado");

  // Recién ahora: si se registran antes, un primer intento fallido también avisa "desconectado" y confunde
  mongoose.connection.on("disconnected", () => console.warn("⚠️  MongoDB desconectado"));
  mongoose.connection.on("error", (err) => console.error("❌ Error de MongoDB:", err));
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
