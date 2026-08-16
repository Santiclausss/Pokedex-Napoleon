#!/usr/bin/env bash
# ============================================================================
#  ARRANCAR LA POKÉDEX COMPLETA (backend + frontend)
# ============================================================================
#  Uso:   ./iniciar.sh
#
#  La aplicación son DOS programas que funcionan a la vez:
#
#     Navegador  ──►  Frontend (React, puerto 5173)
#                          │
#                          ▼  el proxy reenvía todo lo que empieza por /api
#                     Backend (Express, puerto 3100)
#                          │
#                          ▼
#                     pokeapi.co
#
#  Este script los arranca los dos y los para juntos con Ctrl+C, para no
#  tener que abrir dos terminales.
# ============================================================================

set -uo pipefail

VERDE='\033[0;32m'; AZUL='\033[0;36m'; AMARILLO='\033[0;33m'
ROJO='\033[0;31m'; NEGRITA='\033[1m'; FIN='\033[0m'

cd "$(dirname "${BASH_SOURCE[0]}")"

RAIZ="$(pwd)"
SERVIDOR="$RAIZ/servidor"
FRONTEND="$RAIZ/pokedex-napoleon"

echo -e "${NEGRITA}"
echo "  ┌────────────────────────────────────────────┐"
echo "  │   POKÉDEX NAPOLEÓN                         │"
echo "  └────────────────────────────────────────────┘"
echo -e "${FIN}"

# --- Comprobar que las dependencias están instaladas ------------------------
for carpeta in "$SERVIDOR" "$FRONTEND"; do
    if [[ ! -d "$carpeta/node_modules" ]]; then
        echo -e "${AMARILLO}!${FIN} Faltan dependencias en $(basename "$carpeta"), instalando..."
        (cd "$carpeta" && npm install) || {
            echo -e "${ROJO}✗${FIN} No se pudieron instalar las dependencias."
            exit 1
        }
    fi
done

# --- Parar los dos procesos al pulsar Ctrl+C --------------------------------
# 'trap' captura la señal de interrupción y ejecuta la función de limpieza.
# Sin esto, al cortar el script el servidor seguiría corriendo por detrás y
# el puerto quedaría ocupado la próxima vez.
PID_BACKEND=""
PID_FRONTEND=""

limpiar() {
    echo -e "\n${AMARILLO}Parando los servidores...${FIN}"
    [[ -n "$PID_BACKEND" ]] && kill "$PID_BACKEND" 2>/dev/null
    [[ -n "$PID_FRONTEND" ]] && kill "$PID_FRONTEND" 2>/dev/null
    wait 2>/dev/null
    echo -e "${VERDE}✓${FIN} Listo."
    exit 0
}
trap limpiar INT TERM

# --- Arrancar el backend ----------------------------------------------------
echo -e "${AZUL}▸${FIN} Arrancando el backend (puerto 3100)..."
(cd "$SERVIDOR" && npm run dev) &
PID_BACKEND=$!

# Le damos un margen para que esté listo antes de levantar el frontend
sleep 2

if ! kill -0 "$PID_BACKEND" 2>/dev/null; then
    echo -e "${ROJO}✗${FIN} El backend no arrancó. ¿Está el puerto 3100 ocupado?"
    echo "   Compruébalo con:  ss -ltn | grep 3100"
    exit 1
fi

# --- Arrancar el frontend ---------------------------------------------------
echo -e "${AZUL}▸${FIN} Arrancando el frontend (puerto 5173)..."
(cd "$FRONTEND" && npm run dev) &
PID_FRONTEND=$!

sleep 3
echo ""
echo -e "  ${VERDE}${NEGRITA}Todo listo${FIN}"
echo -e "  Abre en el navegador:  ${AZUL}${NEGRITA}http://localhost:5173${FIN}"
echo ""
echo -e "  Usuario: ${NEGRITA}napoleon${FIN}   Contraseña: ${NEGRITA}12345678${FIN}"
echo ""
echo -e "  Estado del backend y de la caché:"
echo -e "  ${AZUL}http://localhost:3100/api/estado${FIN}"
echo ""
echo -e "  ${AMARILLO}Pulsa Ctrl+C para parar los dos servidores.${FIN}"
echo ""

# 'wait' deja el script esperando aquí mientras los dos procesos viven
wait
