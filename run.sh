#!/usr/bin/env bash
# Levanta la API del portafolio.
#   ./run.sh          modo desarrollo, con recarga (npm run dev)
#   ./run.sh start    compila a dist/ y corre lo compilado (npm run build && npm start)
set -euo pipefail

cd "$(dirname "$0")"

modo="${1:-dev}"
case "$modo" in
  dev | start) ;;
  *)
    echo "Uso: ./run.sh [dev|start]"
    exit 1
    ;;
esac

# 1. Node.js 20 o superior
if ! command -v node >/dev/null 2>&1; then
  echo "❌ No encontré Node.js: instalá la versión 20 o superior."
  exit 1
fi
if (($(node -p 'process.versions.node.split(".")[0]') < 20)); then
  echo "❌ Hace falta Node.js 20 o superior (tenés $(node -v))."
  exit 1
fi

# 2. Dependencias: se instalan si faltan o si cambió package-lock.json
if [[ ! -d node_modules || package-lock.json -nt node_modules/.package-lock.json ]]; then
  echo "📦 Instalando dependencias..."
  npm ci
fi

# 3. .env: si no existe o está vacío, se crea desde .env.example con un JWT_SECRET propio
if [[ ! -s .env ]]; then
  secreto="$(node -e 'console.log(require("crypto").randomBytes(48).toString("hex"))')"
  sed "s|^JWT_SECRET=.*|JWT_SECRET=${secreto}|" .env.example >.env
  echo "📝 Creé .env a partir de .env.example, con un JWT_SECRET nuevo."
  echo "   Completá MONGODB_URI y ADMIN_CORREO (y Cloudinary si vas a subir archivos) y volvé a correr ./run.sh"
  exit 1
fi

# 4. Si la base es local, avisar antes de arrancar si MongoDB no está corriendo
uri="$(grep -E '^MONGODB_URI=' .env | head -n1 | cut -d= -f2- | tr -d "\"'\r")"
if [[ "$uri" =~ ^mongodb://(127\.0\.0\.1|localhost)(:([0-9]+))? ]]; then
  puerto="${BASH_REMATCH[3]:-27017}"
  if ! timeout 2 bash -c "exec 3<>/dev/tcp/127.0.0.1/${puerto}" 2>/dev/null; then
    echo "❌ MongoDB no responde en 127.0.0.1:${puerto}."
    echo "   Levantalo (servicio mongod o tu contenedor de Docker) o usá una URI de Atlas en .env"
    exit 1
  fi
fi

# 5. Arranque
if [[ "$modo" == "start" ]]; then
  npm run build
  exec npm start
else
  exec npm run dev
fi
