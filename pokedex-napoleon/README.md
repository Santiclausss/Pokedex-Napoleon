# Pokédex Napoleón

Aplicación web hecha con **React + Vite** que consume la [PokéAPI](https://pokeapi.co)
para explorar Pokémon: búsqueda, filtros por tipo y generación, comparador de
estadísticas, cadenas de evolución y favoritos guardados en el navegador.

> **Este es solo el FRONTEND.** El proyecto necesita también el backend, que
> está en la carpeta `servidor/`. Lee el README de la raíz del repositorio
> para la explicación completa de la arquitectura.

## Cómo ejecutarla

Lo más cómodo es arrancar los dos a la vez desde la carpeta padre:

```bash
cd .. && ./iniciar.sh
```

O solo el frontend (necesita el backend corriendo en el puerto 3100):

```bash
npm install     # instalar dependencias (solo la primera vez)
npm run dev     # arrancar en http://localhost:5173
```

## Acceso

La aplicación pide iniciar sesión:

| Campo | Valor |
|---|---|
| Usuario | `napoleon` |
| Contraseña | `12345678` |

Las credenciales se comprueban **en el servidor** (`servidor/src/auth.js`),
un archivo que nunca se descarga al navegador. Aquí, en `src/utils/auth.js`,
solo quedan las validaciones de formato y la petición al backend.

Validaciones implementadas: campos obligatorios, longitud mínima (3 el
usuario, 8 la contraseña), caracteres permitidos, mensajes de error por campo,
mostrar/ocultar contraseña, y **bloqueo de 15 segundos tras 3 intentos
fallidos**. La sesión se guarda en el navegador, así que sobrevive a recargas.

Otros comandos: `npm run build` (compilar para producción), `npm run preview`
(ver la versión compilada) y `npm run lint` (revisar el código).

## Estructura del proyecto

```
src/
├── App.jsx                     Componente principal: decide QUÉ se pide a la API
├── hooks/
│   └── useFetch.js             El hook por el que pasan TODAS las peticiones
├── components/
│   ├── Login.jsx               Pantalla de acceso con validaciones
│   ├── Navbar.jsx              Barra superior (favoritos, comparar, salir)
│   ├── SearchAndFilter.jsx     Buscador + filtros de tipo y generación
│   ├── PokemonGrid.jsx         Rejilla de tarjetas
│   ├── PokemonCard.jsx         Tarjeta individual (pide su propio detalle)
│   ├── PokemonDetailModal.jsx  Ficha completa al pulsar una tarjeta
│   ├── EvolutionChain.jsx      Cadena de evolución (3 peticiones encadenadas)
│   ├── CompareView.jsx         Comparador de dos Pokémon
│   └── UI/SkeletonCard.jsx     Esqueleto de carga
├── constants/
│   └── types.js                Colores y traducción de los 18 tipos
└── utils/
    ├── auth.js                 Credenciales, validaciones y sesión
    └── localStorage.js         Guardado de favoritos en el navegador
```

## Subir a GitHub

Desde la carpeta padre del proyecto:

```bash
./subir-a-github.sh
```

El script comprueba las herramientas, crea el commit, crea el repositorio en
GitHub y lo sube, pidiendo confirmación en cada paso importante.

## Dónde está la lógica de la API

Los archivos marcados con el comentario `AQUÍ SUCEDE LA MAGIA`:

| Archivo | Qué hace |
|---|---|
| `src/hooks/useFetch.js` | Hace la petición, controla carga/error y evita condiciones de carrera |
| `src/App.jsx` | Construye las URLs condicionales y adapta cada respuesta |
| `src/components/PokemonCard.jsx` | Carga en dos niveles: cada tarjeta pide su detalle |
| `src/components/EvolutionChain.jsx` | Tres peticiones encadenadas + recursividad |
| `src/components/PokemonDetailModal.jsx` | Combina 4 endpoints y calcula debilidades |
| `src/components/CompareView.jsx` | Búsqueda bajo demanda al enviar el formulario |

## Endpoints usados

Base: `https://pokeapi.co/api/v2`

| Endpoint | Para qué |
|---|---|
| `/pokemon?limit=20&offset=N` | Lista paginada |
| `/pokemon?limit=100000` | Lista completa (para buscar por nombre o ID) |
| `/pokemon/{nombre-o-id}` | Detalle: imágenes, tipos, estadísticas, habilidades |
| `/type/{tipo}` | Pokémon de un tipo concreto |
| `/generation/{n}` | Especies de una generación |
| `/pokemon-species/{nombre}` | Enlace a la cadena evolutiva |
| `/evolution-chain/{id}` | Árbol de evoluciones |

> Los tipos se manejan internamente en inglés (`fire`) porque así los espera la
> API, y se traducen al español (`Fuego`) solo al mostrarlos en pantalla.
> La traducción está en `src/constants/types.js`.

## Tecnologías

React 19 · Vite 8 · Tailwind CSS 4 · lucide-react (iconos) · Oxlint
