import { useEffect, useRef, useState } from 'react'
import { CircleAlert, Eye, EyeOff, Loader2, Lock, LogIn, User, Zap } from 'lucide-react'
import {
  guardarSesion,
  validarClave,
  validarUsuario,
  verificarCredenciales,
} from '../utils/auth'

/**
 * ============================================================================
 *  PANTALLA DE LOGIN CON VALIDACIONES
 * ============================================================================
 *
 * Tres niveles de comprobación, y fíjate en DÓNDE ocurre cada uno:
 *
 *   1. VALIDACIÓN DE FORMATO   → aquí, en el navegador (aviso instantáneo)
 *   2. CREDENCIALES CORRECTAS  → en el SERVIDOR
 *   3. BLOQUEO POR INTENTOS    → en el SERVIDOR
 *
 * Que el bloqueo esté en el servidor es importante: antes lo llevaba el
 * navegador y bastaba con recargar la página para saltárselo. Ahora el
 * contador lo lleva el servidor por dirección IP, así que no se puede
 * esquivar. Eso es lo que de verdad frena a quien intenta adivinar la
 * contraseña probando miles de combinaciones (un "ataque de fuerza bruta").
 */
export default function Login({ onEntrar }) {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')

  // Guardamos un error por campo. Si vale null, ese campo está correcto.
  const [errores, setErrores] = useState({ usuario: null, clave: null, general: null })

  // `tocado` recuerda qué campos ha visitado ya el usuario. Sirve para NO
  // mostrar "el usuario es obligatorio" nada más abrir la página, cuando
  // todavía no ha tenido ocasión de escribir nada.
  const [tocado, setTocado] = useState({ usuario: false, clave: false })

  const [verClave, setVerClave] = useState(false)
  const [enviando, setEnviando] = useState(false)
  // Los segundos de bloqueo ya no los decidimos aquí: nos los dice el servidor
  const [segundosBloqueo, setSegundosBloqueo] = useState(0)

  const inputUsuarioRef = useRef(null)

  // Al cargar la pantalla, ponemos el cursor en el primer campo
  useEffect(() => {
    inputUsuarioRef.current?.focus()
  }, [])

  // ------------------------------------------------------------------------
  // CUENTA ATRÁS DEL BLOQUEO
  // ------------------------------------------------------------------------
  // setInterval repite una función cada segundo. La función de limpieza
  // (el return) es OBLIGATORIA: sin ella el temporizador seguiría corriendo
  // para siempre aunque el componente desapareciera de la pantalla.
  useEffect(() => {
    if (segundosBloqueo <= 0) return undefined

    const temporizador = setInterval(() => {
      setSegundosBloqueo((s) => (s <= 1 ? 0 : s - 1))
    }, 1000)

    return () => clearInterval(temporizador)
  }, [segundosBloqueo])

  const bloqueado = segundosBloqueo > 0

  // Validación en vivo: se llama cuando el usuario sale de un campo (onBlur)
  function validarCampo(campo, valor) {
    const error = campo === 'usuario' ? validarUsuario(valor) : validarClave(valor)
    setErrores((prev) => ({ ...prev, [campo]: error }))
    return error
  }

  // `async` porque ahora hay que ESPERAR la respuesta del servidor
  async function handleSubmit(e) {
    // Sin esto el formulario recargaría la página entera
    e.preventDefault()
    if (bloqueado || enviando) return

    // PASO 1: validar el formato aquí mismo, sin molestar al servidor.
    // Validamos SIEMPRE los dos campos (no cortamos en el primero que falle)
    // para que el usuario vea de una vez todo lo que tiene que corregir.
    const errorUsuario = validarUsuario(usuario)
    const errorClave = validarClave(clave)
    setTocado({ usuario: true, clave: true })
    setErrores({ usuario: errorUsuario, clave: errorClave, general: null })

    if (errorUsuario || errorClave) return

    // PASO 2: el formato es correcto, así que ahora sí preguntamos al
    // servidor. `await` pausa aquí hasta que llegue la respuesta; mientras
    // tanto el botón muestra "Entrando…".
    setEnviando(true)
    const resultado = await verificarCredenciales(usuario, clave)

    if (resultado.ok) {
      guardarSesion(resultado.usuario)
      onEntrar(resultado.usuario)
      return
    }

    // PASO 3: el servidor dice que no. Él lleva la cuenta de los intentos y
    // decide cuándo bloquear, así que aquí solo mostramos lo que nos manda.
    setEnviando(false)
    setClave('')
    setSegundosBloqueo(resultado.segundos || 0)
    setErrores({ usuario: null, clave: null, general: resultado.mensaje })
  }

  // Clases del input: el borde se pinta de rojo si ese campo tiene error
  function claseInput(campo) {
    const hayError = tocado[campo] && errores[campo]
    return `w-full rounded-2xl border bg-void-900/60 py-3.5 pl-11 pr-11 text-sm font-medium text-white outline-none transition placeholder:text-white/30 ${
      hayError
        ? 'border-neon-magenta/70 focus:border-neon-magenta'
        : 'border-white/12 focus:border-neon-cyan/70 focus:shadow-[0_0_30px_-10px_rgba(34,211,238,0.9)]'
    }`
  }

  return (
    <div className="aurora relative flex min-h-screen items-center justify-center p-4">
      <div className="relative z-10 w-full max-w-md">
        {/* ------------------------- LOGOTIPO ------------------------- */}
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-neon-cyan to-neon-magenta shadow-[0_0_40px_-6px_rgba(34,211,238,0.9)]">
            <Zap className="h-8 w-8 text-void-950" fill="currentColor" />
          </span>
          <h1 className="mt-4 bg-gradient-to-r from-neon-cyan via-white to-neon-magenta bg-clip-text text-4xl font-extrabold tracking-tight text-transparent">
            POKÉDEX
          </h1>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.35em] text-white/35">
            Neo Arcade
          </p>
        </div>

        {/* ------------------------ FORMULARIO ------------------------ */}
        <form onSubmit={handleSubmit} noValidate className="glass rounded-3xl p-6 sm:p-7">
          <h2 className="text-xl font-bold text-white">Iniciar sesión</h2>
          <p className="mt-1 text-sm text-white/45">
            Introduce tus credenciales para acceder a la Pokédex.
          </p>

          {/* ------------------------- USUARIO ------------------------- */}
          <div className="mt-6">
            <label
              htmlFor="usuario"
              className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/40"
            >
              Usuario
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neon-cyan" />
              <input
                id="usuario"
                ref={inputUsuarioRef}
                type="text"
                value={usuario}
                autoComplete="username"
                disabled={bloqueado}
                placeholder="tu usuario"
                onChange={(e) => {
                  setUsuario(e.target.value)
                  // Si ya había un error, lo revalidamos mientras escribe para
                  // que el mensaje desaparezca en cuanto lo corrige
                  if (tocado.usuario) validarCampo('usuario', e.target.value)
                }}
                onBlur={(e) => {
                  setTocado((t) => ({ ...t, usuario: true }))
                  validarCampo('usuario', e.target.value)
                }}
                className={claseInput('usuario')}
              />
            </div>
            {tocado.usuario && errores.usuario && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-neon-magenta">
                <CircleAlert className="h-3.5 w-3.5 shrink-0" />
                {errores.usuario}
              </p>
            )}
          </div>

          {/* ------------------------ CONTRASEÑA ------------------------ */}
          <div className="mt-4">
            <label
              htmlFor="clave"
              className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/40"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neon-cyan" />
              <input
                id="clave"
                // El tipo cambia entre "password" y "text" según el ojito
                type={verClave ? 'text' : 'password'}
                value={clave}
                autoComplete="current-password"
                disabled={bloqueado}
                placeholder="••••••••"
                onChange={(e) => {
                  setClave(e.target.value)
                  if (tocado.clave) validarCampo('clave', e.target.value)
                }}
                onBlur={(e) => {
                  setTocado((t) => ({ ...t, clave: true }))
                  validarCampo('clave', e.target.value)
                }}
                className={claseInput('clave')}
              />
              <button
                type="button"
                onClick={() => setVerClave((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-white/40 transition hover:bg-white/10 hover:text-neon-cyan"
                aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {verClave ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {tocado.clave && errores.clave && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-neon-magenta">
                <CircleAlert className="h-3.5 w-3.5 shrink-0" />
                {errores.clave}
              </p>
            )}
          </div>

          {/* ------------------ ERROR GENERAL / BLOQUEO ------------------ */}
          {errores.general && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-neon-magenta/40 bg-neon-magenta/10 px-3 py-2.5">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-neon-magenta" />
              <p className="text-xs font-medium text-white/80">
                {errores.general}
                {bloqueado && (
                  <span className="ml-1 font-mono font-bold text-neon-magenta">
                    ({segundosBloqueo}s)
                  </span>
                )}
              </p>
            </div>
          )}

          {/* --------------------------- BOTÓN --------------------------- */}
          <button
            type="submit"
            disabled={enviando || bloqueado}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-neon-cyan to-neon-violet py-3.5 text-sm font-bold text-void-950 shadow-[0_0_30px_-8px_rgba(34,211,238,0.9)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            {enviando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Entrando…
              </>
            ) : bloqueado ? (
              `Bloqueado (${segundosBloqueo}s)`
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                Entrar
              </>
            )}
          </button>
        </form>

        <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-white/25">
          Proyecto académico · Datos de PokéAPI
        </p>
      </div>
    </div>
  )
}
