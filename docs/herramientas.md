# Herramientas

Módulos para tus herramientas de desarrollo, no para el juego: corren en Node y no leen archivos. Tu script lee los
datos (PNG, JSON) y se los pasa.

## Recorrido automático de la historia

`Walker` (`tenfold/dev/walker`) juega la historia sin gráficos:

1. Camina casilla a casilla respetando la colisión y los eventos que bloquean.
2. Prueba los eventos que hacen avanzar la partida, con cada respuesta posible a sus preguntas.
3. Elige el siguiente paso.

Si nada avanza, prueba otra formación y después una búsqueda corta, para los puzzles que piden varias acciones sin
premio inmediato. Los combates se dan por ganados y los bloques por resueltos en cuanto su sala se alcanza. Sirve para
comprobar que la historia se puede terminar después de cada cambio, y para guardar puntos de control desde los que
probar.

```ts
import { Walker } from 'tenfold/dev/walker';

const w = new Walker({
  events: EVENTOS,                         // Map<mapa, MapEvent[]>
  meta: id => leerMeta(id),                // tamaño, colisión y mostradores
  create: () => { const s = new Partida(); s.join('ana'); return s; },
  clone: s => Partida.fromJSON(s.toJSON()), toJSON: s => s.toJSON(), fromJSON: d => Partida.fromJSON(d),
  run, activePage,                         // tu intérprete
  fixed: ['ana'],                          // quien no sale de la formación
}, linea => console.log(linea));

while (!terminada(w.s)) if (!(await w.step())) throw new Error('La historia se trabó');
fs.writeFileSync('punto.json', JSON.stringify(w.toJSON()));   // y después: w.load(JSON.parse(...))
```

`headlessHost` es el anfitrión sin gráficos que usa por defecto. Si tu juego tiene comandos propios, pasa uno tuyo
(`host`) que les responda. `progress(s)` resume lo que cuenta como avance (interruptores, variables, objetos y
equipo).

## Revisión de mapas

`lintMap` (`tenfold/dev/lint`) revisa un mapa desde sus llegadas: transferencias y eventos con comandos a los que no
se llega caminando, transferencias o eventos de contacto que no se pueden pisar, y bordes abiertos sin
transferencia. `arrivalsOf(eventos, inicio)` junta desde dónde se entra a
cada mapa (inicio y destinos de las transferencias) y `reachable(colisión, ancho, alto, desde)` marca lo que se
alcanza a pie.

```ts
const llegadas = arrivalsOf(EVENTOS, { map: 1, x: 5, y: 5 });
const problemas = [...EVENTOS.keys()].flatMap(id =>
  lintMap({ id, ...leerMeta(id), events: EVENTOS.get(id)!, arrivals: llegadas.get(id) ?? [] }));
```

## Autotile

`tenfold/dev/autotile` lee plantillas de autotile de 47 piezas (blob) de los píxeles de un tileset y elige la pieza de
cada casilla según sus vecinos. `signature` da la forma de una pieza, `readTemplate` lee una plantilla y
`pickBlob(plantilla, máscara)` elige. `seamError` mide cuánto se nota la unión entre dos piezas. Recibe imágenes como
`{ width, height, data }` (lo que da `pngjs` o un `ImageData`).

## Música por código

`tenfold/audio/synth` es un sintetizador sin dependencias: ondas (pulso, sierra, triángulo, supersierra, coro, FM y
ruido), filtros, batería, reverberación, eco y reducción de bits. `wav16` pasa un canal a WAV mono de 16 bits. `tenfold/audio/compose` arma
un tema entero a partir de una partitura: melodía, acordes y estilo por sección. El bajo, la batería, los arpegios y
el colchón salen del estilo, y un `Kit` elige los timbres (el mismo tema en 8 bits o en alta definición). `render`
devuelve los dos canales con `loopStart` y `loopEnd`, y lo que suena después del fin del loop se suma al comienzo, así
que el loop no tiene costura.

```ts
import { render, type Song, type Kit } from 'tenfold/audio/compose';
import { wav16 } from 'tenfold/audio/synth';

const { L, R, loopStart, loopEnd } = render(TEMA, KIT);
fs.writeFileSync('izq.wav', wav16(L));   // y 'der.wav' con R; ffmpeg los junta y los comprime
```
