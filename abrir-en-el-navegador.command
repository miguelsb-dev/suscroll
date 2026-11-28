#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Hace falta Node.js. Descárgalo en https://nodejs.org y vuelve a abrir este archivo."
  read -r
  exit 1
fi
if [ ! -d node_modules ]; then
  npm install
fi
node scripts/abrir.mjs
echo
read -r -p "Pulsa Intro para cerrar. La web sigue abierta en el navegador."
