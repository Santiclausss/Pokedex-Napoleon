/**
 * ============================================================================
 *  AUTENTICACIÓN EN EL SERVIDOR
 * ============================================================================
 *
 * ESTE ES EL CAMBIO MÁS IMPORTANTE DEL BACKEND, Y MERECE CONTARSE EN CLASE.
 *
 * Antes, el usuario y la contraseña estaban escritos en el código del
 * navegador. Cualquiera podía pulsar F12, mirar el código y leerlos. Era un
 * ejercicio de validación, pero no protegía nada.
 *
 * Ahora las credenciales viven AQUÍ, en el servidor. Este archivo nunca se
 * descarga al navegador: solo se ejecuta en la máquina que sirve la app. El
 * navegador manda lo que el usuario escribió, el servidor comprueba y
 * responde "sí" o "no". Nunca llega a saber cuál era la contraseña correcta.
 *
 * QUÉ FALTARÍA PARA UNA APP DE VERDAD (bueno saberlo si te preguntan):
 *   · Guardar los usuarios en una base de datos, no en una constante.
 *   · Guardar la contraseña "hasheada" (con bcrypt), nunca en texto plano,
 *     para que ni el propio administrador pueda leerla.
 *   · Devolver un token firmado (JWT) con caducidad, en vez de un simple ok.
 *   · Usar HTTPS, para que nadie pueda espiar los datos por el camino.
 */

// En un proyecto real esto vendría de una base de datos y de variables de
// entorno (process.env), nunca escrito directamente en el código.
const USUARIOS = [{ usuario: 'napoleon', clave: '12345678' }]

// Mismas reglas que valida el formulario del navegador. Se comprueban en los
// DOS sitios a propósito: en el navegador para avisar rápido al usuario, y
// aquí porque alguien podría saltarse el formulario y llamar a la API
// directamente. Nunca te fíes solo de la validación del navegador.
export function validarEntrada(usuario, clave) {
  if (!usuario || !usuario.trim()) return 'El usuario es obligatorio.'
  if (usuario.trim().length < 3) return 'El usuario debe tener al menos 3 caracteres.'
  if (!/^[a-zA-Z0-9._]+$/.test(usuario.trim())) {
    return 'El usuario solo puede tener letras, números, punto y guion bajo.'
  }
  if (!clave) return 'La contraseña es obligatoria.'
  if (clave.length < 8) return 'La contraseña debe tener al menos 8 caracteres.'
  return null
}

/**
 * Comprueba las credenciales.
 *
 * El mensaje de error es genérico a propósito: no decimos si falló el usuario
 * o la contraseña. Si dijéramos "ese usuario no existe", alguien podría ir
 * probando nombres hasta averiguar cuáles son válidos.
 */
export function verificar(usuario, clave) {
  const nombre = String(usuario).trim().toLowerCase()
  const encontrado = USUARIOS.find((u) => u.usuario === nombre && u.clave === clave)

  if (!encontrado) {
    return { ok: false, mensaje: 'Usuario o contraseña incorrectos.' }
  }

  return { ok: true, usuario: encontrado.usuario }
}

// --------------------------------------------------------------------------
//  BLOQUEO POR INTENTOS FALLIDOS
// --------------------------------------------------------------------------
// Antes el bloqueo vivía en el navegador, así que bastaba con recargar la
// página para saltárselo. Al llevarlo al servidor ya no se puede esquivar:
// el contador lo lleva el servidor por cada dirección IP.
const intentos = new Map()

const MAXIMO_INTENTOS = 3
const BLOQUEO_MS = 15 * 1000

export function estaBloqueado(ip) {
  const registro = intentos.get(ip)
  if (!registro || registro.fallos < MAXIMO_INTENTOS) return 0

  const transcurrido = Date.now() - registro.ultimoFallo
  if (transcurrido >= BLOQUEO_MS) {
    intentos.delete(ip) // se acabó el castigo, borrón y cuenta nueva
    return 0
  }

  // Segundos que le quedan de bloqueo, redondeando hacia arriba
  return Math.ceil((BLOQUEO_MS - transcurrido) / 1000)
}

export function registrarFallo(ip) {
  const registro = intentos.get(ip) || { fallos: 0, ultimoFallo: 0 }
  registro.fallos++
  registro.ultimoFallo = Date.now()
  intentos.set(ip, registro)
  return Math.max(0, MAXIMO_INTENTOS - registro.fallos)
}

export function limpiarIntentos(ip) {
  intentos.delete(ip)
}
