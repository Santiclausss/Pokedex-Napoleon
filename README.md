# Pokédex Napoleón

Aplicación web para explorar Pokémon: búsqueda, filtros combinables por tipo y
generación, ficha completa, comparador de estadísticas, cadenas de evolución y
favoritos. Los datos vienen de la [PokéAPI](https://pokeapi.co).

> **Origen del proyecto.** Parte de una estructura base vista en clase como
> guía (una rejilla de tarjetas en React consumiendo la PokéAPI). Sobre ella se
> ha desarrollado el proyecto actual: **un backend propio en Node + Express**
> con caché y autenticación, el rediseño completo de la interfaz, el sistema de
> login con validaciones, la ficha detallada con cálculo de efectividad de
> tipos, los filtros combinables y los scripts de despliegue.

El proyecto tiene **dos partes** que funcionan a la vez:

```
   Navegador  ──►  FRONTEND (React + Vite, puerto 5173)
                        │
                        ▼   el proxy reenvía todo lo que empieza por /api
                   BACKEND (Node + Express, puerto 3100)
                        │      · guarda los datos en caché
                        │      · combina y calcula
                        ▼      · comprueba el login
                   pokeapi.co
```

**El navegador nunca llama a la PokéAPI directamente.** Siempre le pide los
datos a nuestro backend, y es el backend quien sale a internet.

## Arrancar el proyecto

```bash
./iniciar.sh
```

Ese script instala lo que falte, levanta los dos servidores y los para juntos
con `Ctrl+C`. Después abre **http://localhost:5173**.

Si prefieres hacerlo a mano, hacen falta dos terminales:

```bash
# Terminal 1 — backend
cd servidor && npm install && npm run dev

# Terminal 2 — frontend
cd pokedex-napoleon && npm install && npm run dev
```

## Acceso

| Campo | Valor |
|---|---|
| Usuario | `napoleon` |
| Contraseña | `12345678` |

Las credenciales se comprueban **en el servidor** (`servidor/src/auth.js`), un
archivo que nunca se descarga al navegador. El navegador solo envía lo que
escribió el usuario y recibe un sí o un no.

Validaciones: campos obligatorios, longitud mínima (3 el usuario, 8 la
contraseña), caracteres permitidos, mensajes por campo, mostrar/ocultar
contraseña y **bloqueo de 15 segundos tras 3 intentos fallidos**. El formato se
valida en el navegador (aviso instantáneo) y **también** en el servidor, porque
alguien podría saltarse el formulario y llamar a la API directamente.

## Por qué hay un backend

| Sin backend (antes) | Con backend (ahora) |
|---|---|
| El navegador llamaba a pokeapi.co | Solo el servidor sale a internet |
| Sin caché: cada visita repetía todo | Caché de 1 hora en el servidor |
| La ficha eran **4 peticiones** | **1 petición** |
| Las evoluciones, **5 o 6 peticiones** | **1 petición** |
| Buscar descargaba los 1300 Pokémon | Llegan solo los resultados |
| El filtro tipo+generación se cruzaba en el navegador | Lo cruza el servidor |
| La contraseña estaba visible con F12 | Vive en el servidor |
| El bloqueo por intentos se saltaba recargando | Lo controla el servidor por IP |

Para ver cuánto ahorra la caché: **http://localhost:3100/api/estado**

## La API del backend

| Ruta | Qué hace |
|---|---|
| `GET /api/pokemon?limite=20&desde=0` | Lista paginada |
| `GET /api/pokemon/:id` | Datos justos para pintar una tarjeta |
| `GET /api/pokemon/:id/ficha` | Ficha completa (junta 4 endpoints y calcula debilidades) |
| `GET /api/pokemon/:id/evoluciones` | Cadena de evolución ya resuelta |
| `GET /api/buscar?q=pika` | Búsqueda por nombre o número |
| `GET /api/filtrar?tipo=fire&generacion=5` | Los dos filtros combinados |
| `POST /api/login` | Comprueba las credenciales |
| `GET /api/estado` | Comprobar que vive + estadísticas de la caché |

## Estructura

```
pokedex-wtf/
├── iniciar.sh              Arranca backend y frontend juntos
├── compartir.sh            Túnel con Cloudflare
├── tunel.sh                Túnel con localhost.run
├── render.yaml             Configuración para desplegar en Render
├── subir-a-github.sh       Sube el proyecto a GitHub paso a paso
│
├── servidor/               ── BACKEND ──
│   └── src/
│       ├── index.js          Rutas de Express
│       ├── pokeapi.js        Cliente de la PokéAPI + caché
│       ├── servicios.js      Combina peticiones y calcula
│       └── auth.js           Credenciales y bloqueo por intentos
│
└── pokedex-napoleon/       ── FRONTEND ──
    └── src/
        ├── App.jsx             Decide QUÉ se le pide al backend
        ├── hooks/useFetch.js   El hook por el que pasan TODAS las peticiones
        ├── components/         Login, tarjetas, ficha, comparador, filtros
        ├── constants/types.js  Colores y traducción de los 18 tipos
        └── utils/              Sesión y favoritos del navegador
```

## Dónde está lo importante

Busca el comentario `AQUÍ SUCEDE LA MAGIA`:

| Archivo | Qué explica |
|---|---|
| `pokedex-napoleon/src/hooks/useFetch.js` | Cómo se hace una petición y se evitan condiciones de carrera |
| `pokedex-napoleon/src/App.jsx` | Las URLs condicionales (`null` = no pedir nada) |
| `pokedex-napoleon/src/components/PokemonCard.jsx` | Carga en dos niveles |
| `pokedex-napoleon/src/components/PokemonDetailModal.jsx` | Una petición en vez de cuatro |
| `pokedex-napoleon/src/utils/auth.js` | El login le pregunta al servidor |
| `servidor/src/pokeapi.js` | La caché y por qué merece la pena |
| `servidor/src/servicios.js` | Intersección de filtros, cálculo de debilidades |
| `servidor/src/auth.js` | Por qué las credenciales viven aquí |

Compara `EvolutionChain.jsx` con lo que hacía antes: pasó de 80 líneas y 6
peticiones a 30 líneas y 1. El trabajo no desapareció, se mudó al servidor.

## Un detalle al mirar la pestaña Red (F12)

Cada petición aparece **dos veces**, la primera con un 503. No es un fallo: es
`<StrictMode>`, que en desarrollo monta los componentes dos veces a propósito
para detectar efectos mal limpiados. `useFetch` cancela la primera y el proxy
la marca como cortada; la segunda devuelve 200 y es la que se usa. Con
`npm run build` no ocurre.

## Compartir la app por internet

Para que otras personas la vean desde su móvil u ordenador, sin desplegar
nada ni pagar:

```bash
./compartir.sh
```

Compila la web, la sirve desde el backend y abre un **túnel de Cloudflare**,
que te da un enlace público del tipo
`https://algo-aleatorio.trycloudflare.com`.

Cómo funciona: tu ordenador **no** se abre a internet. Es al revés —
`cloudflared` crea una conexión de salida hacia Cloudflare, y Cloudflare le
pasa las visitas por ahí. Por eso no hay que tocar el router ni abrir puertos,
y tu IP real queda oculta detrás de Cloudflare.

```
Visitante ──► Cloudflare ──► túnel ──► tu ordenador (puerto 3100)
```

**Ten en cuenta:**

- Mientras el script esté abierto, **cualquiera con el enlace entra**. Se
  corta con `Ctrl+C` y el enlace deja de funcionar al instante.
- El enlace **cambia cada vez** que ejecutas el script (los túneles rápidos
  son gratis y sin cuenta, a cambio la dirección es aleatoria).
- Tu ordenador es el servidor: si lo apagas o pierdes la wifi, se cae.
- No lo uses para nada con datos personales de verdad. Este login es un
  ejercicio de clase, no protege información sensible.

Requiere `cloudflared` (una vez):

```bash
mkdir -p ~/.local/bin && wget -O ~/.local/bin/cloudflared \
  https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
chmod +x ~/.local/bin/cloudflared
```

## Publicarla de verdad (recomendado)

Los túneles sirven la web **desde tu ordenador**: si lo apagas se cae, y si tu
red bloquea ese tipo de servicios no llegan ni a abrirse. Para que cualquiera
pueda verla siempre, lo suyo es desplegarla en un servidor de internet.

El proyecto ya está preparado: como el backend sirve también la web compilada,
todo es **un solo servicio**. La configuración está en `render.yaml`.

Pasos (unos 5 minutos, gratis):

1. Sube el proyecto a GitHub con `./subir-a-github.sh`
2. Entra en [render.com](https://render.com) y crea una cuenta con GitHub
3. **New → Web Service** y elige tu repositorio
4. Render detecta `render.yaml` solo. Deja el plan **Free** y pulsa **Create**
5. En 2–3 minutos te da una dirección fija tipo
   `https://pokedex-napoleon.onrender.com`

Esa dirección **no cambia nunca** y funciona aunque tengas el ordenador
apagado. Cada vez que subas cambios a GitHub, Render vuelve a desplegar solo.

> El plan gratuito duerme el servicio tras 15 minutos sin visitas: la primera
> carga después de un rato tarda unos 30 segundos en despertar. A partir de
> ahí va normal.

## Compartir sobre la marcha (túnel)

Si solo quieres enseñarla un momento y tu red lo permite:

```bash
./tunel.sh        # localhost.run
./compartir.sh    # Cloudflare
```

Comprueba antes que tu red no los bloquee:

```bash
getent hosts api.trycloudflare.com
```

Si responde `127.0.0.1`, tu DNS está bloqueando los túneles y tendrás que
desplegar (arriba) o cambiar de DNS.

## Subir a GitHub

```bash
./subir-a-github.sh
```

## Tecnologías

**Frontend:** React 19 · Vite 8 · Tailwind CSS 4 · lucide-react · Oxlint
**Backend:** Node 24 · Express 5 · fetch nativo
