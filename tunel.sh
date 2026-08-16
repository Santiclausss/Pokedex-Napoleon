#!/usr/bin/env bash
# ============================================================================
#  TÚNEL CON RECONEXIÓN AUTOMÁTICA (localhost.run)
# ============================================================================
#  Uso:   ./tunel.sh
#
#  Igual que compartir.sh, pero usando localhost.run en vez de Cloudflare.
#
#  ¿POR QUÉ ESTA ALTERNATIVA?
#  Muchos servidores DNS con filtro (AdGuard, NextDNS, algunos de operadora)
#  bloquean *.trycloudflare.com, porque los túneles rápidos y anónimos de
#  Cloudflare se usan a menudo para páginas de phishing. Si tu DNS lo bloquea,
#  cloudflared no puede ni conectarse. localhost.run funciona por SSH normal,
#  así que no le afecta ese filtro y no hay que instalar nada.
#
#  Los túneles gratuitos se cortan de vez en cuando, así que este script los
#  vuelve a abrir solo. Ojo: al reconectar, el enlace CAMBIA (en el modo
#  gratuito la dirección es aleatoria). Cuando eso pasa, el script imprime el
#  enlace nuevo en pantalla.
# ============================================================================

set -uo pipefail

VERDE='\033[0;32m'; AZUL='\033[0;36m'; AMARILLO='\033[0;33m'
ROJO='\033[0;31m'; NEGRITA='\033[1m'; FIN='\033[0m'

cd "$(dirname "${BASH_SOURCE[0]}")"
RAIZ="$(pwd)"
SERVIDOR="$RAIZ/servidor"
FRONTEND="$RAIZ/pokedex-napoleon"
PUERTO=3100

echo -e "${NEGRITA}"
echo "  ┌────────────────────────────────────────────┐"
echo "  │   COMPARTIR LA POKÉDEX (localhost.run)     │"
echo "  └────────────────────────────────────────────┘"
echo -e "${FIN}"

# --- Compilar la web --------------------------------------------------------
echo -e "${AZUL}▸${FIN} Compilando la web..."
[[ -d "$FRONTEND/node_modules" ]] || (cd "$FRONTEND" && npm install) || exit 1
(cd "$FRONTEND" && npm run build) > /dev/null 2>&1 || {
    echo -e "${ROJO}✗${FIN} Falló la compilación."
    exit 1
}
echo -e "${VERDE}✓${FIN} Web compilada"

# --- Limpieza al salir ------------------------------------------------------
PID_SERVIDOR=""
PID_TUNEL=""
LOG_TUNEL="$(mktemp)"
SIGUE=true

limpiar() {
    SIGUE=false
    echo -e "\n${AMARILLO}Cerrando el túnel y el servidor...${FIN}"
    [[ -n "$PID_TUNEL" ]] && kill "$PID_TUNEL" 2>/dev/null
    [[ -n "$PID_SERVIDOR" ]] && kill "$PID_SERVIDOR" 2>/dev/null
    rm -f "$LOG_TUNEL"
    echo -e "${VERDE}✓${FIN} El enlace ya no funciona. Nadie puede entrar."
    exit 0
}
trap limpiar INT TERM

# --- Arrancar el servidor ---------------------------------------------------
if curl -s --max-time 3 "http://localhost:$PUERTO/api/estado" > /dev/null 2>&1; then
    echo -e "${VERDE}✓${FIN} El servidor ya estaba en marcha"
else
    echo -e "${AZUL}▸${FIN} Arrancando el servidor (puerto $PUERTO)..."
    [[ -d "$SERVIDOR/node_modules" ]] || (cd "$SERVIDOR" && npm install) || exit 1
    (cd "$SERVIDOR" && npm start) > /dev/null 2>&1 &
    PID_SERVIDOR=$!
    sleep 3
    curl -s --max-time 5 "http://localhost:$PUERTO/api/estado" > /dev/null || {
        echo -e "${ROJO}✗${FIN} El servidor no responde. ¿Puerto $PUERTO ocupado?"
        limpiar
    }
    echo -e "${VERDE}✓${FIN} Servidor listo"
fi

# --- Abrir el túnel, y reabrirlo si se cae ----------------------------------
# Los túneles gratuitos se cortan de vez en cuando ("Broken pipe"). Este bucle
# vuelve a levantarlo solo, para no quedarte sin enlace a mitad de una demo.
ENLACE_MOSTRADO=""

abrir_tunel() {
    : > "$LOG_TUNEL"

    # Nos conectamos como "nokey": el modo de localhost.run que no necesita
    # clave SSH. Si intentáramos usar tu clave y estuviera protegida con
    # contraseña, ssh se quedaría esperando a que la escribieras y el túnel
    # nunca llegaría a abrirse.
    #
    # -R 80:localhost:3100  reenvía el puerto 80 remoto a nuestro 3100 local
    # ServerAliveInterval   manda un latido cada 20 s para que no se corte
    # ExitOnForwardFailure  si el reenvío falla, que salga en vez de fingir
    # BatchMode             que nunca pida nada por teclado
    ssh -o StrictHostKeyChecking=accept-new \
        -o ServerAliveInterval=20 \
        -o ServerAliveCountMax=3 \
        -o ExitOnForwardFailure=yes \
        -o BatchMode=yes \
        -R 80:localhost:$PUERTO nokey@localhost.run > "$LOG_TUNEL" 2>&1 &
    PID_TUNEL=$!

    local enlace=""
    for _ in $(seq 1 25); do
        sleep 1
        enlace=$(grep -aoE 'https://[a-z0-9.-]+\.lhr\.life' "$LOG_TUNEL" | head -1)
        [[ -n "$enlace" ]] && break
    done
    echo "$enlace"
}

while $SIGUE; do
    ENLACE="$(abrir_tunel)"

    if [[ -z "$ENLACE" ]]; then
        echo -e "${ROJO}✗${FIN} No se pudo abrir el túnel. Detalles:"
        grep -aiE "denied|error|refused" "$LOG_TUNEL" | tail -3 | sed 's/^/     /'
        limpiar
    fi

    # Solo imprimimos el cartel la primera vez: al reconectar el enlace es el
    # mismo (va asociado a tu clave SSH), así que no hace falta repetirlo.
    if [[ "$ENLACE" != "$ENLACE_MOSTRADO" ]]; then
        ENLACE_MOSTRADO="$ENLACE"
        echo ""
        echo -e "  ${VERDE}${NEGRITA}¡LISTO! Pasa este enlace a quien quieras:${FIN}"
        echo ""
        echo -e "     ${AZUL}${NEGRITA}${ENLACE}${FIN}"
        echo ""
        echo -e "  Credenciales para entrar:"
        echo -e "     Usuario: ${NEGRITA}napoleon${FIN}    Contraseña: ${NEGRITA}12345678${FIN}"
        echo ""
        echo -e "  ${AMARILLO}Mientras esta ventana esté abierta, cualquiera con el enlace"
        echo -e "  puede entrar. Pulsa Ctrl+C para cerrarlo todo.${FIN}"
        echo ""
    fi

    # Nos quedamos esperando a que el túnel muera; si muere, el bucle lo reabre
    wait "$PID_TUNEL" 2>/dev/null
    $SIGUE || break
    echo -e "${AMARILLO}!${FIN} Se cortó la conexión. Reconectando..."
    sleep 3
done
