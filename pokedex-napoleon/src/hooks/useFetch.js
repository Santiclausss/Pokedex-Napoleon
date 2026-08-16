import { useEffect, useState } from 'react'

/**
 * ============================================================================
 *  useFetch — EL CORAZÓN DE TODA LA COMUNICACIÓN CON LA API
 * ============================================================================
 *
 * Este es un "custom hook" (hook personalizado): una función reutilizable que
 * encapsula lógica con estado de React. TODAS las peticiones de la aplicación
 * pasan por aquí, sin excepción.
 *
 * Se usa así desde cualquier componente:
 *
 *     const { data, loading, error } = useFetch('/api/pokemon/25')
 *
 * Devuelve 3 valores que representan los 3 estados posibles de una petición:
 *   - loading: true mientras la respuesta viaja por la red
 *   - data:    el JSON ya convertido a objeto de JavaScript
 *   - error:   el fallo, si algo salió mal
 *
 * REGLA DE ORO: si le pasas `null` en vez de una URL, NO hace ninguna petición.
 * Ese detalle es el que permite "encender y apagar" llamadas desde App.jsx.
 */
export default function useFetch(url) {
  // Los 3 estados que devolvemos. `loading` arranca en true solo si hay URL:
  // el !! convierte la URL (un string o null) en booleano.
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(!!url)
  const [error, setError] = useState(null)

  useEffect(() => {
    // ---------------------------------------------------------------------
    // CASO 1: no hay URL → no pedimos nada y limpiamos lo que hubiera antes.
    // Aquí es donde el hook "se apaga". App.jsx aprovecha esto para tener
    // 4 peticiones declaradas pero que solo se ejecute la que toca.
    // ---------------------------------------------------------------------
    if (!url) {
      setData(null)
      setLoading(false)
      setError(null)
      return undefined
    }

    // ---------------------------------------------------------------------
    // CASO 2: sí hay URL → lanzamos la petición.
    //
    // El AbortController y la bandera `active` sirven para EVITAR UNA RACE
    // CONDITION (condición de carrera). El problema que resuelven:
    //
    //   Escribes "pika" → sale la petición A
    //   Escribes "pikachu" → sale la petición B
    //   Si A tarda más que B, A llegaría DESPUÉS y pisaría el resultado
    //   correcto de B. Verías los datos de "pika" con "pikachu" escrito.
    //
    // Con esto, al cambiar la URL cancelamos la petición anterior y además
    // ignoramos su respuesta si ya venía en camino.
    // ---------------------------------------------------------------------
    const controller = new AbortController()
    let active = true

    setLoading(true)
    setError(null)

    // fetch() es la función nativa del navegador para pedir datos por HTTP.
    // Devuelve una Promise, por eso encadenamos .then()
    fetch(url, { signal: controller.signal })
      .then((res) => {
        // OJO, ERROR CLÁSICO: fetch NO lanza excepción con un 404 o un 500.
        // Solo falla si se cae la red. Por eso hay que revisar `res.ok`
        // (que es true solo con códigos 200-299) y lanzar el error a mano.
        if (!res.ok) {
          const err = new Error(`HTTP ${res.status}`)
          err.status = res.status
          throw err
        }
        // res.json() convierte el cuerpo de la respuesta (texto JSON) en un
        // objeto de JavaScript. También devuelve una Promise, de ahí el 2º .then
        return res.json()
      })
      .then((json) => {
        // Solo guardamos si esta petición sigue siendo la vigente
        if (active) {
          setData(json)
          setLoading(false)
        }
      })
      .catch((err) => {
        // Si cancelamos nosotros mismos (AbortError), no es un fallo real:
        // lo ignoramos para no pintar un mensaje de error falso en pantalla.
        if (active && err.name !== 'AbortError') {
          setError(err)
          setLoading(false)
        }
      })

    // FUNCIÓN DE LIMPIEZA: React la ejecuta automáticamente antes de repetir
    // el efecto (porque cambió la URL) o al desmontar el componente.
    //
    // NOTA SI MIRAS LA PESTAÑA "RED" DEL NAVEGADOR (F12):
    // Verás cada petición DOS veces, la primera con un error 503. No es un
    // fallo: es <StrictMode>, que en desarrollo monta cada componente dos
    // veces a propósito para detectar efectos mal limpiados. La primera
    // petición se cancela aquí mismo (controller.abort()) y el 503 lo pone
    // el proxy al ver la conexión cortada; la segunda devuelve 200 y es la
    // que se pinta. En la versión compilada (npm run build) no ocurre.
    return () => {
      active = false
      controller.abort()
    }

    // El array de dependencias [url] es la clave de todo el diseño:
    // CADA VEZ QUE LA URL CAMBIA, ESTE EFECTO SE VUELVE A EJECUTAR SOLO.
    // Nunca llamamos a la API "a mano": cambiamos el estado, cambia la URL,
    // y la petición sale automáticamente.
  }, [url])

  return { data, loading, error }
}
