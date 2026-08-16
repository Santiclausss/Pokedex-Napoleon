#!/usr/bin/env bash
# ============================================================================
#  SUBIR EL PROYECTO A GITHUB
# ============================================================================
#  Uso:   ./subir-a-github.sh
#
#  Este script hace por ti todos los pasos de git: preparar los archivos,
#  crear el commit, crear el repositorio en GitHub y subirlo.
#  Te va preguntando antes de cada paso importante, así que puedes cancelar
#  en cualquier momento con Ctrl+C.
# ============================================================================

set -euo pipefail   # -e: parar si algo falla | -u: error si falta una variable
                    # -o pipefail: detectar fallos dentro de tuberías (|)

# --- Colores para que la salida se lea mejor --------------------------------
VERDE='\033[0;32m'; ROJO='\033[0;31m'; AZUL='\033[0;36m'
AMARILLO='\033[0;33m'; NEGRITA='\033[1m'; FIN='\033[0m'

titulo()  { echo -e "\n${NEGRITA}${AZUL}==> $1${FIN}"; }
ok()      { echo -e "${VERDE}✓${FIN} $1"; }
aviso()   { echo -e "${AMARILLO}!${FIN} $1"; }
error()   { echo -e "${ROJO}✗${FIN} $1" >&2; }

# Pregunta sí/no. Devuelve 0 si el usuario responde que sí.
confirmar() {
    local respuesta
    read -r -p "$(echo -e "${AMARILLO}?${FIN} $1 [s/N] ")" respuesta
    [[ "$respuesta" =~ ^([sS]|[yY])$ ]]
}

# Nos colocamos en la carpeta donde está este script
cd "$(dirname "${BASH_SOURCE[0]}")"

echo -e "${NEGRITA}"
echo "  ┌────────────────────────────────────────────┐"
echo "  │   SUBIR POKÉDEX NAPOLEÓN A GITHUB          │"
echo "  └────────────────────────────────────────────┘"
echo -e "${FIN}"

# ----------------------------------------------------------------------------
# PASO 1: comprobar que tenemos las herramientas necesarias
# ----------------------------------------------------------------------------
titulo "PASO 1 · Comprobando herramientas"

if ! command -v git &> /dev/null; then
    error "git no está instalado. Instálalo con: sudo apt install git"
    exit 1
fi
ok "git encontrado"

USAR_GH=false
if command -v gh &> /dev/null && gh auth status &> /dev/null; then
    USAR_GH=true
    CUENTA=$(gh api user --jq .login 2>/dev/null || echo "desconocida")
    ok "GitHub CLI encontrado (conectado como: ${NEGRITA}${CUENTA}${FIN})"
else
    aviso "GitHub CLI (gh) no disponible o sin sesión iniciada."
    aviso "Podrás subir igualmente, pero tendrás que crear el repositorio a mano en github.com"
    CUENTA=""
fi

# ----------------------------------------------------------------------------
# PASO 2: comprobar que estamos en un repositorio git
# ----------------------------------------------------------------------------
titulo "PASO 2 · Comprobando el repositorio"

if ! git rev-parse --is-inside-work-tree &> /dev/null; then
    aviso "Esta carpeta todavía no es un repositorio de git."
    if confirmar "¿Quieres inicializarlo ahora?"; then
        git init
        git branch -M main
        ok "Repositorio creado en la rama 'main'"
    else
        error "Sin repositorio no se puede continuar."
        exit 1
    fi
else
    ok "Repositorio git detectado"
fi

RAMA=$(git branch --show-current 2>/dev/null || echo "main")
if [[ -z "$RAMA" ]]; then
    git branch -M main
    RAMA="main"
fi
ok "Rama actual: ${NEGRITA}${RAMA}${FIN}"

# ----------------------------------------------------------------------------
# PASO 3: revisar el remoto (¡importante!)
# ----------------------------------------------------------------------------
# El "remoto" es la dirección de GitHub a la que se sube el código.
# Si apunta al repositorio de otra persona, no tendrás permiso para subir.
titulo "PASO 3 · Revisando el destino (remoto)"

REMOTO_ACTUAL=$(git remote get-url origin 2>/dev/null || echo "")

if [[ -n "$REMOTO_ACTUAL" ]]; then
    echo "   Remoto actual: $REMOTO_ACTUAL"

    # Si conocemos la cuenta y el remoto NO es suyo, avisamos
    if [[ -n "$CUENTA" ]] && [[ "$REMOTO_ACTUAL" != *"$CUENTA"* ]]; then
        echo
        aviso "${NEGRITA}Ese repositorio parece de OTRA cuenta, no de la tuya (${CUENTA}).${FIN}"
        aviso "Si intentas subir ahí, GitHub te rechazará por falta de permisos."
        echo
        if confirmar "¿Quieres crear un repositorio NUEVO en tu cuenta y usar ese?"; then
            CREAR_NUEVO=true
        else
            CREAR_NUEVO=false
            aviso "Se mantendrá el remoto actual. Puede que el push falle."
        fi
    else
        ok "El remoto pertenece a tu cuenta"
        CREAR_NUEVO=false
    fi
else
    aviso "No hay ningún remoto configurado todavía."
    CREAR_NUEVO=true
fi

# ----------------------------------------------------------------------------
# PASO 4: preparar los archivos y crear el commit
# ----------------------------------------------------------------------------
titulo "PASO 4 · Preparando los archivos"

# git add -A añade todos los cambios respetando el .gitignore
git add -A

if git diff --cached --quiet; then
    aviso "No hay cambios nuevos que guardar (ya estaba todo en un commit)."
else
    echo "   Archivos que se van a guardar:"
    git diff --cached --name-status | head -40 | sed 's/^/     /'
    TOTAL=$(git diff --cached --name-only | wc -l)
    [[ "$TOTAL" -gt 40 ]] && echo "     ... y $((TOTAL - 40)) archivos más"
    echo

    # Comprobación de seguridad: node_modules NUNCA debe subirse
    if git diff --cached --name-only | grep -q "node_modules/"; then
        error "¡ALTO! Se ha colado node_modules. Revisa el archivo .gitignore."
        exit 1
    fi
    ok "node_modules correctamente excluido"

    read -r -p "$(echo -e "${AMARILLO}?${FIN} Mensaje del commit [Pokédex Napoleón: interfaz, login y ficha completa]: ")" MENSAJE
    MENSAJE=${MENSAJE:-"Pokédex Napoleón: interfaz, login y ficha completa"}

    git commit -m "$MENSAJE"
    ok "Commit creado"
fi

# ----------------------------------------------------------------------------
# PASO 5: crear el repositorio en GitHub (si hace falta)
# ----------------------------------------------------------------------------
if [[ "$CREAR_NUEVO" == true ]]; then
    titulo "PASO 5 · Creando el repositorio en GitHub"

    read -r -p "$(echo -e "${AMARILLO}?${FIN} Nombre del repositorio [pokedex-napoleon]: ")" NOMBRE_REPO
    NOMBRE_REPO=${NOMBRE_REPO:-pokedex-napoleon}

    if [[ "$USAR_GH" == true ]]; then
        VISIBILIDAD="--public"
        if ! confirmar "¿Quieres que el repositorio sea PÚBLICO? (No = privado)"; then
            VISIBILIDAD="--private"
        fi

        echo "   Creando ${CUENTA}/${NOMBRE_REPO}..."
        # --source=. lo enlaza con esta carpeta y configura 'origin' solo
        if gh repo create "$NOMBRE_REPO" $VISIBILIDAD --source=. --remote=origin_nuevo 2>/dev/null; then
            git remote remove origin 2>/dev/null || true
            git remote rename origin_nuevo origin
            ok "Repositorio creado y remoto configurado"
        else
            aviso "No se pudo crear automáticamente (quizá ya existe)."
            git remote remove origin 2>/dev/null || true
            git remote add origin "https://github.com/${CUENTA}/${NOMBRE_REPO}.git"
            ok "Remoto apuntado a ${CUENTA}/${NOMBRE_REPO}"
        fi
    else
        echo
        aviso "Sin GitHub CLI tienes que crear el repositorio a mano:"
        echo "     1. Abre ${NEGRITA}https://github.com/new${FIN}"
        echo "     2. Ponle de nombre: ${NEGRITA}${NOMBRE_REPO}${FIN}"
        echo "     3. NO marques 'Add a README file' (ya tenemos uno)"
        echo "     4. Pulsa 'Create repository'"
        echo
        read -r -p "$(echo -e "${AMARILLO}?${FIN} Pega aquí la URL del repositorio: ")" URL_REPO
        if [[ -z "$URL_REPO" ]]; then
            error "No has puesto ninguna URL. Cancelado."
            exit 1
        fi
        git remote remove origin 2>/dev/null || true
        git remote add origin "$URL_REPO"
        ok "Remoto configurado"
    fi
fi

# ----------------------------------------------------------------------------
# PASO 6: subir
# ----------------------------------------------------------------------------
titulo "PASO 6 · Subiendo a GitHub"

DESTINO=$(git remote get-url origin)
echo "   Destino: ${NEGRITA}${DESTINO}${FIN}"
echo "   Rama:    ${NEGRITA}${RAMA}${FIN}"
echo

if ! confirmar "¿Subimos el proyecto?"; then
    aviso "Cancelado. No se ha subido nada."
    echo "   Cuando quieras, ejecuta: ${NEGRITA}git push -u origin ${RAMA}${FIN}"
    exit 0
fi

# -u deja guardado el destino, para que las próximas veces baste "git push"
if git push -u origin "$RAMA"; then
    echo
    ok "${NEGRITA}¡Proyecto subido correctamente!${FIN}"

    URL_WEB=$(echo "$DESTINO" | sed -e 's/\.git$//' -e 's#git@github.com:#https://github.com/#')
    echo -e "\n   Míralo aquí: ${AZUL}${NEGRITA}${URL_WEB}${FIN}\n"
else
    echo
    error "El push ha fallado. Causas más habituales:"
    echo "     · No tienes permiso en ese repositorio (¿es de otra persona?)"
    echo "     · El repositorio remoto tiene commits que tú no tienes."
    echo "       Solución:  git pull --rebase origin ${RAMA}   y vuelve a ejecutar este script"
    echo "     · Falta iniciar sesión:  gh auth login"
    exit 1
fi
