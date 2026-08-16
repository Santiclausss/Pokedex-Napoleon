#!/usr/bin/env bash
# ============================================================================
#  PUBLICAR LA POKÉDEX EN INTERNET CON UN TÚNEL DE CLOUDFLARE
# ============================================================================
#  Uso:   ./compartir.sh
#
#  Genera un enlace público (https://algo-aleatorio.trycloudflare.com) para
#  que cualquiera pueda ver la aplicación desde su móvil u ordenador.
#
#  CÓMO FUNCIONA
#  Tu ordenador NO se abre a internet. Es al revés: cloudflared crea una
#  conexión de SALIDA hacia Cloudflare, y Cloudflare le pasa por ahí las
#  visitas. Por eso no hay que tocar el router ni abrir puertos.
#
#      Visitante ──► Cloudflare ──► túnel ──► tu ordenador (puerto 3100)
#
#  ⚠️ MIENTRAS EL TÚNEL ESTÉ ABIERTO, CUALQUIERA CON EL ENLACE ENTRA.
#     Se corta con Ctrl+C, y el enlace deja de funcionar al instante.
#     El enlace es distinto cada vez que ejecutas el script.
# ============================================================================

set -uo pipefail

VERDE='\033[0;32m'; AZUL='\033[0;36m'; AMARILLO='\033[0;33m'
ROJO='\033[0;31m'; NEGRITA='\033[1m'; FIN='\033[0m'

cd "$(dirname "${BASH_SOURCE[0]}")"
RAIZ="$(pwd)"
SERVIDOR="$RAIZ/servidor"
FRONTEND="$RAIZ/pokedex-napoleon"
PUERTO=3100

# cloudflared puede estar en el PATH o en ~/.local/bin
CLOUDFLARED="$(command -v cloudflared || echo "$HOME/.local/bin/cloudflared")"

echo -e "${NEGRITA}"
echo "  ┌────────────────────────────────────────────┐"
echo "  │   COMPARTIR LA POKÉDEX EN INTERNET         │"
echo "  └────────────────────────────────────────────┘"
echo -e "${FIN}"

# --- Comprobaciones previas -------------------------------------------------
if [[ ! -x "$CLOUDFLARED" ]]; then
    echo -e "${ROJO}✗${FIN} No se encuentra cloudflared."
    echo "   Descárgalo con:"
    echo "     mkdir -p ~/.local/bin && wget -O ~/.local/bin/cloudflared \\"
    echo "       https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64"
    echo "     chmod +x ~/.local/bin/cloudflared"
    exit 1
fi

if [[ ! -d "$SERVIDOR/node_modules" ]]; then
    echo -e "${AMARILLO}!${FIN} Instalando dependencias del servidor..."
    (cd "$SERVIDOR" && npm install) || exit 1
fi

# --- Compilar la web --------------------------------------------------------
# Para compartirla NO usamos el servidor de desarrollo (Vite), sino la versión
# compilada: pesa mucho menos, va más rápido y la sirve el propio backend.
# Así solo hay UN puerto que publicar.
echo -e "${AZUL}▸${FIN} Compilando la web..."
if [[ ! -d "$FRONTEND/node_modules" ]]; then
    (cd "$FRONTEND" && npm install) || exit 1
fi
(cd "$FRONTEND" && npm run build) > /dev/null 2>&1 || {
    echo -e "${ROJO}✗${FIN} Falló la compilación. Ejecuta 'npm run build' en pokedex-napoleon para ver el error."
    exit 1
}
echo -e "${VERDE}✓${FIN} Web compilada"

# --- Parar todo limpiamente con Ctrl+C --------------------------------------
PID_SERVIDOR=""
PID_TUNEL=""
LOG_TUNEL="$(mktemp)"

limpiar() {
    echo -e "\n${AMARILLO}Cerrando el túnel y el servidor...${FIN}"
    [[ -n "$PID_TUNEL" ]] && kill "$PID_TUNEL" 2>/dev/null
    [[ -n "$PID_SERVIDOR" ]] && kill "$PID_SERVIDOR" 2>/dev/null
    rm -f "$LOG_TUNEL"
    wait 2>/dev/null
    echo -e "${VERDE}✓${FIN} El enlace ya no funciona. Nadie puede entrar."
    exit 0
}
trap limpiar INT TERM

# --- Arrancar el servidor ---------------------------------------------------
echo -e "${AZUL}▸${FIN} Arrancando el servidor (puerto $PUERTO)..."
(cd "$SERVIDOR" && npm start) > /dev/null 2>&1 &
PID_SERVIDOR=$!
sleep 3

if ! curl -s "http://localhost:$PUERTO/api/estado" > /dev/null; then
    echo -e "${ROJO}✗${FIN} El servidor no responde. ¿Está el puerto $PUERTO ocupado?"
    echo "   Compruébalo con:  ss -ltn | grep $PUERTO"
    limpiar
fi
echo -e "${VERDE}✓${FIN} Servidor listo"

# --- Abrir el túnel ---------------------------------------------------------
# "quick tunnel": gratis y sin cuenta de Cloudflare. A cambio, la dirección es
# aleatoria y cambia cada vez.
echo -e "${AZUL}▸${FIN} Abriendo el túnel..."
"$CLOUDFLARED" tunnel --url "http://localhost:$PUERTO" --no-autoupdate > "$LOG_TUNEL" 2>&1 &
PID_TUNEL=$!

# Cloudflare tarda unos segundos en darnos la dirección; la buscamos en su log.
#
# OJO CON LA EXPRESIÓN REGULAR: el enlace bueno son varias palabras unidas por
# guiones (ej. halifax-worldwide-roberts-php.trycloudflare.com). En el log
# también aparece "api.trycloudflare.com", que es una dirección interna de
# Cloudflare y NO sirve para compartir. Por eso exigimos al menos un guion
# — (-[a-z0-9]+)+ — y descartamos expresamente "api.".
ENLACE=""
for _ in $(seq 1 30); do
    sleep 1

    # Si Cloudflare ha rechazado la petición, no tiene sentido seguir esperando
    if grep -q "failed to request quick Tunnel" "$LOG_TUNEL"; then
        break
    fi

    ENLACE=$(grep -oE 'https://[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com' "$LOG_TUNEL" \
             | grep -v '^https://api\.' | head -1)
    [[ -n "$ENLACE" ]] && break
done

if [[ -z "$ENLACE" ]]; then
    echo -e "${ROJO}✗${FIN} No se pudo abrir el túnel."
    echo ""
    echo "   Causa según Cloudflare:"
    grep -E "failed|error|ERR" "$LOG_TUNEL" | tail -5 | sed 's/^/     /'
    echo ""
    echo -e "   ${AMARILLO}Lo más habitual:${FIN}"
    echo "     · Sin conexión a internet, o un cortafuegos bloqueando la salida."
    echo "     · Una VPN o un proxy interceptando el tráfico."
    echo "     · Cloudflare rechazando temporalmente túneles rápidos: espera un poco."
    echo ""
    echo "   Comprueba la conexión con:  curl -sI https://api.trycloudflare.com"
    limpiar
fi

echo ""
echo -e "  ${VERDE}${NEGRITA}¡LISTO! Pasa este enlace a quien quieras:${FIN}"
echo ""
echo -e "     ${AZUL}${NEGRITA}${ENLACE}${FIN}"
echo ""
echo -e "  Y estas credenciales para que puedan entrar:"
echo -e "     Usuario: ${NEGRITA}napoleon${FIN}    Contraseña: ${NEGRITA}12345678${FIN}"
echo ""
echo -e "  ${AMARILLO}Mientras esta ventana esté abierta, cualquiera con el enlace"
echo -e "  puede entrar. Pulsa Ctrl+C para cerrarlo todo.${FIN}"
echo ""

wait
