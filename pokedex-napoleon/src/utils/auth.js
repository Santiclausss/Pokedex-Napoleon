/**
 * ============================================================================
 *  AUTENTICACIÓN — VALIDACIONES Y SESIÓN
 * ============================================================================
 *
 * ⚠️ FÍJATE EN LO QUE **YA NO** HAY EN ESTE ARCHIVO:
 *
 * Antes aquí estaban escritos el usuario y la contraseña correctos, y
 * cualquiera podía verlos pulsando F12 en el navegador. Ahora ESAS
 * CREDENCIALES VIVEN EN EL SERVIDOR (servidor/src/auth.js), un archivo que
 * nunca se descarga al navegador.
 *
 * Lo que queda aquí son solo las validaciones de FORMATO (campo vacío,
 * longitud mínima...). Sirven para avisar al usuario al instante, sin
 * esperar a la respuesta del servidor.
 *
 * IMPORTANTE: el servidor repite estas mismas comprobaciones. No es código
 * duplicado por descuido, es a propósito:
 *   · En el navegador, para que el aviso sea inmediato y cómodo.
 *   · En el servidor, porque alguien podría saltarse el formulario y llamar
 *     a la API directamente. NUNCA te fíes solo de lo que valida el navegador.
 */

// Dirección de nuestro backend (el proxy de Vite la reenvía al puerto 3100)
const API = '/api'

// Clave con la que se guarda la sesión en el navegador
const SESION_KEY = 'pokedex-sesion'

// Reglas de validación, en un solo sitio para no repetir números por el código.
// El servidor usa estas mismas cifras (ver servidor/src/auth.js).
export const REGLAS = {
  usuarioMinimo: 3,
  claveMinima: 8,
}

/**
 * Valida el campo de usuario y devuelve el mensaje de error, o null si es
 * correcto. Devolver null cuando todo está bien permite escribir después
 * `if (error)` de forma muy legible.
 */
export function validarUsuario(usuario) {
  const valor = usuario.trim()
  if (!valor) return 'El usuario es obligatorio.'
  if (valor.length < REGLAS.usuarioMinimo) {
    return `El usuario debe tener al menos ${REGLAS.usuarioMinimo} caracteres.`
  }
  // Solo letras, números, punto y guion bajo: evita caracteres raros
  if (!/^[a-zA-Z0-9._]+$/.test(valor)) {
    return 'El usuario solo puede tener letras, números, punto y guion bajo.'
  }
  return null
}

/**
 * Valida el campo de contraseña. Fíjate en que aquí NO comprobamos si la
 * contraseña es la correcta: eso es un paso distinto. Primero se valida el
 * FORMATO, y solo después se comprueban las CREDENCIALES.
 */
export function validarClave(clave) {
  if (!clave) return 'La contraseña es obligatoria.'
  if (clave.length < REGLAS.claveMinima) {
    return `La contraseña debe tener al menos ${REGLAS.claveMinima} caracteres.`
  }
  return null
}

/**
 * ============================================================================
 *  AQUÍ SUCEDE LA MAGIA: PREGUNTARLE AL SERVIDOR
 * ============================================================================
 * Esta función ya NO sabe cuál es la contraseña correcta. Lo único que hace
 * es mandarle al servidor lo que el usuario escribió y esperar su veredicto.
 *
 * Usamos POST y no GET porque enviamos datos sensibles: los parámetros de un
 * GET van en la URL, y las URLs quedan guardadas en el historial del
 * navegador y en los registros del servidor. Una contraseña ahí sería un
 * fallo grave. En un POST los datos viajan en el "cuerpo" de la petición.
 */
export async function verificarCredenciales(usuario, clave) {
  try {
    const respuesta = await fetch(`${API}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // El cuerpo tiene que ir como texto, por eso JSON.stringify
      body: JSON.stringify({ usuario: usuario.trim(), clave }),
    })

    const datos = await respuesta.json()

    // El servidor decide todo: si es correcto, cuántos intentos quedan y si
    // hay que bloquear. Nosotros solo transmitimos su respuesta.
    return {
      ok: datos.ok === true,
      usuario: datos.usuario,
      mensaje: datos.mensaje,
      bloqueado: datos.bloqueado === true,
      segundos: datos.segundos || 0,
    }
  } catch {
    // Si falla el fetch es que el servidor no responde (no está arrancado,
    // o se ha caído la red). Conviene distinguirlo de "clave incorrecta".
    return {
      ok: false,
      mensaje: 'No se pudo conectar con el servidor. ¿Está arrancado?',
      bloqueado: false,
      segundos: 0,
    }
  }
}

// --------------------------------------------------------------------------
//  SESIÓN: recordar que el usuario ya entró
// --------------------------------------------------------------------------
// Igual que con los favoritos, usamos localStorage. Así, si recargas la página
// no tienes que volver a escribir la contraseña.

export function guardarSesion(usuario) {
  try {
    localStorage.setItem(
      SESION_KEY,
      JSON.stringify({ usuario, fecha: new Date().toISOString() }),
    )
  } catch {
    // Si el navegador bloquea el almacenamiento, la sesión durará solo
    // mientras la página esté abierta. No es motivo para romper la app.
  }
}

export function cargarSesion() {
  try {
    const raw = localStorage.getItem(SESION_KEY)
    if (!raw) return null
    const sesion = JSON.parse(raw)
    // Comprobación defensiva por si el dato guardado está corrupto
    return sesion?.usuario ? sesion : null
  } catch {
    return null
  }
}

export function borrarSesion() {
  try {
    localStorage.removeItem(SESION_KEY)
  } catch {
    // ignorar
  }
}
