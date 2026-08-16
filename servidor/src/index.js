/**
 * ============================================================================
 *  SERVIDOR EXPRESS — LA API DE NUESTRA POKÉDEX
 * ============================================================================
 *
 * Express es la librería más usada para hacer servidores web en Node.js.
 * La idea es sencilla: definimos RUTAS (direcciones), y cada ruta tiene una
 * función que se ejecuta cuando alguien la visita.
 *
 *     app.get('/api/pokemon', (peticion, respuesta) => { ... })
 *          ▲        ▲              ▲          ▲
 *          |        |              |          └─ lo que devolvemos
 *          |        |              └─ lo que nos piden (parámetros, etc.)
 *          |        └─ la dirección
 *          └─ el método HTTP (GET = pedir datos, POST = enviar datos)
 *
 * Arrancar:  npm run dev     (se reinicia solo al guardar cambios)
 */

import express from 'express'
import cors from 'cors'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

import { estadisticas, listaPaginada } from './pokeapi.js'
import { aUrlPropia, buscar, evoluciones, ficha, filtrar, tarjeta } from './servicios.js'
import {
  estaBloqueado,
  limpiarIntentos,
  registrarFallo,
  validarEntrada,
  verificar,
} from './auth.js'

const app = express()

// El puerto es la "puerta" por la que escucha el servidor. El frontend usa el
// 5173 (Vite), así que nosotros usamos otro distinto para no chocar.
const PUERTO = process.env.PORT || 3100

// --------------------------------------------------------------------------
//  MIDDLEWARE: funciones que se ejecutan ANTES de llegar a las rutas
// --------------------------------------------------------------------------
// CORS da permiso al navegador para llamar a este servidor desde otra
// dirección (en desarrollo el frontend está en el 5173 y nosotros en el 3100).
app.use(cors())

// Al publicar con un túnel (Cloudflare), las peticiones nos llegan reenviadas
// desde el propio ordenador, así que TODAS parecerían venir de la misma IP.
// Con esto Express lee la cabecera X-Forwarded-For y averigua la IP real de
// cada visitante. Importa porque el bloqueo del login cuenta intentos por IP:
// sin esto, si alguien fallara 3 veces, bloquearía a todo el mundo.
//
// Ponemos 'loopback' y no `true` a propósito: así solo nos fiamos de esa
// cabecera cuando la petición entra desde nuestro propio ordenador (que es
// por donde llega el túnel). Con `true` nos fiaríamos de cualquiera, y
// alguien podría inventarse una IP falsa para esquivar el bloqueo del login.
app.set('trust proxy', 'loopback')

// Permite leer el JSON que envía el formulario de login en el cuerpo (body)
app.use(express.json())

// Registro sencillo por consola: así ves en la terminal cada petición que
// llega. Muy útil para enseñar en clase que el navegador ya no llama a la
// PokéAPI, sino a este servidor.
app.use((peticion, _respuesta, siguiente) => {
  console.log(`${peticion.method} ${peticion.originalUrl}`)
  siguiente() // sin esto la petición se quedaría colgada aquí
})

/**
 * Envuelve las funciones de ruta para no repetir try/catch en todas.
 * Si algo falla, responde con el código de error adecuado.
 */
function ruta(manejador) {
  return async (peticion, respuesta) => {
    try {
      const datos = await manejador(peticion)
      respuesta.json(datos)
    } catch (error) {
      const codigo = error.status || 500
      console.error(`  ✗ Error ${codigo}: ${error.message}`)
      respuesta.status(codigo).json({
        error:
          codigo === 404
            ? 'No se encontró lo que buscabas.'
            : 'No se pudieron obtener los datos.',
      })
    }
  }
}

// ==========================================================================
//  RUTAS DE POKÉMON
// ==========================================================================

// GET /api/pokemon?limite=20&desde=0  -> lista paginada
app.get(
  '/api/pokemon',
  ruta(async (peticion) => {
    const limite = Number(peticion.query.limite) || 20
    const desde = Number(peticion.query.desde) || 0
    const datos = await listaPaginada(limite, desde)
    return {
      total: datos.count,
      resultados: datos.results.map(aUrlPropia),
    }
  }),
)

// GET /api/buscar?q=pika  -> búsqueda por nombre o número
app.get(
  '/api/buscar',
  ruta((peticion) => buscar(String(peticion.query.q || ''))),
)

// GET /api/filtrar?tipo=fire&generacion=5  -> ¡los dos filtros combinados!
app.get(
  '/api/filtrar',
  ruta(async (peticion) => {
    const tipo = peticion.query.tipo || null
    const generacion = peticion.query.generacion || null
    const resultados = await filtrar({ tipo, generacion })
    return { total: resultados.length, resultados }
  }),
)

// GET /api/pokemon/25/ficha  -> ficha completa (junta 4 endpoints)
app.get(
  '/api/pokemon/:id/ficha',
  ruta((peticion) => ficha(peticion.params.id)),
)

// GET /api/pokemon/pikachu/evoluciones  -> cadena ya resuelta
app.get(
  '/api/pokemon/:id/evoluciones',
  ruta(async (peticion) => ({ evoluciones: await evoluciones(peticion.params.id) })),
)

// GET /api/pokemon/25  -> datos justos para pintar una tarjeta
// OJO con el orden: esta ruta va DESPUÉS de las dos anteriores. Express prueba
// las rutas de arriba abajo, y ":id" encajaría también con "25/ficha".
app.get(
  '/api/pokemon/:id',
  ruta((peticion) => tarjeta(peticion.params.id)),
)

// ==========================================================================
//  PROXY DE IMÁGENES
// ==========================================================================
// Los sprites no están en pokeapi.co, sino en los servidores de GitHub. Si
// el navegador los pidiera allí directamente, seguiría saliendo a internet
// por su cuenta. Con esta ruta también las imágenes pasan por nosotros.
//
// ⚠️ LA LISTA BLANCA ES IMPRESCINDIBLE, Y ES LO MÁS IMPORTANTE DE AQUÍ:
// sin ella tendríamos un "proxy abierto", es decir, cualquiera podría usar
// nuestro servidor para descargar CUALQUIER dirección de internet
// escondiéndose detrás de él. Por eso solo dejamos pasar los dominios donde
// la PokéAPI guarda sus imágenes.
const DOMINIOS_DE_IMAGENES = new Set([
  'raw.githubusercontent.com',
  'assets.pokemon.com',
])

app.get('/api/imagen', async (peticion, respuesta) => {
  const direccion = peticion.query.u

  if (!direccion) {
    return respuesta.status(400).json({ error: 'Falta el parámetro u.' })
  }

  let url
  try {
    url = new URL(direccion)
  } catch {
    return respuesta.status(400).json({ error: 'La dirección no es válida.' })
  }

  // Aquí se aplica la lista blanca
  if (!DOMINIOS_DE_IMAGENES.has(url.hostname)) {
    return respuesta.status(403).json({ error: 'Ese dominio no está permitido.' })
  }

  try {
    const original = await fetch(url)
    if (!original.ok) {
      return respuesta.status(original.status).json({ error: 'No se pudo obtener la imagen.' })
    }

    // Le decimos al navegador que puede guardarse la imagen un día entero.
    // Así, aunque el visitante recargue, no vuelve a pedírnosla.
    respuesta.set('Content-Type', original.headers.get('content-type') || 'image/png')
    respuesta.set('Cache-Control', 'public, max-age=86400')

    // Convertimos la respuesta en bytes y se los mandamos tal cual
    const bytes = Buffer.from(await original.arrayBuffer())
    respuesta.send(bytes)
  } catch {
    respuesta.status(502).json({ error: 'No se pudo contactar con el servidor de imágenes.' })
  }
})

// ==========================================================================
//  RUTA DE LOGIN
// ==========================================================================
// Es POST y no GET porque enviamos datos sensibles. Los parámetros de un GET
// van en la URL, y las URLs quedan guardadas en el historial del navegador y
// en los registros del servidor: una contraseña ahí sería un fallo grave.
app.post('/api/login', (peticion, respuesta) => {
  const ip = peticion.ip
  const { usuario, clave } = peticion.body || {}

  // 1) ¿Está bloqueado por intentos fallidos?
  const segundosRestantes = estaBloqueado(ip)
  if (segundosRestantes > 0) {
    return respuesta.status(429).json({
      ok: false,
      bloqueado: true,
      segundos: segundosRestantes,
      mensaje: `Demasiados intentos fallidos. Espera ${segundosRestantes} segundos.`,
    })
  }

  // 2) ¿Los campos tienen el formato correcto?
  const errorDeFormato = validarEntrada(usuario, clave)
  if (errorDeFormato) {
    return respuesta.status(400).json({ ok: false, mensaje: errorDeFormato })
  }

  // 3) ¿Las credenciales son correctas?
  const resultado = verificar(usuario, clave)

  if (!resultado.ok) {
    const intentosRestantes = registrarFallo(ip)
    const bloqueo = estaBloqueado(ip)

    if (bloqueo > 0) {
      return respuesta.status(429).json({
        ok: false,
        bloqueado: true,
        segundos: bloqueo,
        mensaje: `Demasiados intentos fallidos. Espera ${bloqueo} segundos.`,
      })
    }

    return respuesta.status(401).json({
      ok: false,
      intentosRestantes,
      mensaje: `${resultado.mensaje} Te ${intentosRestantes === 1 ? 'queda' : 'quedan'} ${intentosRestantes} ${intentosRestantes === 1 ? 'intento' : 'intentos'}.`,
    })
  }

  // 4) Todo correcto: se perdonan los fallos anteriores
  limpiarIntentos(ip)
  respuesta.json({ ok: true, usuario: resultado.usuario })
})

// ==========================================================================
//  RUTAS DE APOYO
// ==========================================================================

// Para comprobar de un vistazo que el servidor está vivo y cuánto ahorra la caché
app.get('/api/estado', (_peticion, respuesta) => {
  const { peticionesRecibidas, aciertosDeCache, llamadasAPokeApi } = estadisticas
  const porcentaje =
    peticionesRecibidas > 0 ? Math.round((aciertosDeCache / peticionesRecibidas) * 100) : 0

  respuesta.json({
    estado: 'funcionando',
    cache: {
      peticionesRecibidas,
      aciertosDeCache,
      llamadasAPokeApi,
      ahorro: `${porcentaje}% servido desde la caché`,
    },
  })
})

// ==========================================================================
//  SERVIR LA WEB YA COMPILADA
// ==========================================================================
// En DESARROLLO son dos programas: Vite sirve la web en el 5173 y nos reenvía
// las peticiones /api. Eso está muy bien para programar (recarga al guardar),
// pero para PUBLICAR la app conviene tener un único servidor.
//
// Si existe la carpeta "dist" (la que crea `npm run build` en el frontend),
// este servidor la sirve también. Así todo sale por el mismo puerto:
//
//     http://localhost:3100/          -> la web
//     http://localhost:3100/api/...   -> los datos
//
// Eso es justo lo que hace falta para compartirla por un túnel: solo hay que
// exponer un puerto, no dos.
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CARPETA_WEB = path.resolve(__dirname, '../../pokedex-napoleon/dist')
const HAY_WEB = fs.existsSync(path.join(CARPETA_WEB, 'index.html'))

if (HAY_WEB) {
  app.use(express.static(CARPETA_WEB))
}

// Si nadie ha respondido hasta aquí...
app.use((peticion, respuesta) => {
  // ...y pedían algo de la API, es que esa dirección no existe
  if (peticion.path.startsWith('/api')) {
    return respuesta.status(404).json({ error: 'Esa dirección no existe en esta API.' })
  }

  // ...y pedían una página, le devolvemos la web. Esto es necesario porque
  // React maneja la navegación por su cuenta: el servidor siempre entrega el
  // mismo index.html y es la app la que decide qué mostrar.
  if (HAY_WEB) {
    return respuesta.sendFile(path.join(CARPETA_WEB, 'index.html'))
  }

  respuesta.status(404).send('La web no está compilada. Ejecuta: npm run build')
})

app.listen(PUERTO, () => {
  console.log('')
  console.log('  ⚡ Servidor de la Pokédex funcionando')
  console.log(`     http://localhost:${PUERTO}`)
  console.log(`     Estado y caché: http://localhost:${PUERTO}/api/estado`)
  console.log(
    HAY_WEB
      ? '     Sirviendo también la web compilada (dist)'
      : '     Solo API (no hay dist: compila el frontend para servir la web)',
  )
  console.log('')
})
