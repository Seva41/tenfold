# Menús

`tenfold/ui/menus/*` trae los menús que casi todo RPG necesita, armados con el `UiKit` y su tema. Cada uno es una
función que recibe el kit y un **store**: un objeto con lo que el menú lee de tu juego y lo que hace en él. El menú no
sabe cómo guardas la partida; tu store se lo cuenta. Todos devuelven una promesa que se cumple cuando el jugador lo
cierra, y dejan la escena como estaba.

| Ruta | Función | Qué hace |
| --- | --- | --- |
| `ui/menus/items` | `inventoryMenu(kit, store, { tab?, onTab? })` | Objetos en pestañas, con ícono, cantidad, etiqueta y detalle a la derecha. |
| `ui/menus/equip` | `equipMenu(kit, store, quiero?)` | Equipo: caras del grupo arriba y un carrusel de tarjetas por espacio, con la diferencia en las estadísticas al pasar por cada una. |
| `ui/menus/formation` | `formationMenu(kit, store)` | Formación: tarjetas del equipo activo y de la reserva; se elige una y después otra para cambiarlas de lugar. |
| `ui/menus/shop` | `shopMenu(kit, productos, store)` | Tienda: lista con precio y cuántos tienes, el detalle y el oro; cada aceptar compra uno. |
| `ui/menus/slots` | `saveMenu(kit, store)`, `loadMenu(kit, store)` | Ranuras de guardado (con confirmación al pisar una ocupada) y de carga (cargar o borrar). |
| `ui/menus/options` | `optionsMenu(kit, filas, { title? })` | Ajustes en filas: barras, interruptores, valores que rotan y acciones. |
| `ui/menus/name` | `nameInput(kit, { initial?, max? })` | El nombre del protagonista: con teclado se escribe; con mando, con un teclado en pantalla. |
| `ui/menus/bestiary` | `bestiaryView(kit, store, { at? })` | Bestiario: lista con el avance, retrato y ficha de lo que se sabe. |
| `ui/menus/travel` | `travelMap(kit, opciones)` | El mapa del mundo con niebla sobre lo no recorrido, los lugares visitados y dónde está el equipo. |
| `ui/menus/credits` | `rollCredits(kit, líneas, { style })` | Créditos que suben solos; aceptar los acelera y cancelar los corta. |

## Objetos

```ts
import { inventoryMenu } from 'tenfold/ui/menus/items';

await inventoryMenu(ui.kit, {
  tabs: [
    { name: 'Objetos', ids: () => consumibles(), empty: 'No tienes objetos.', ok: 'usar' },
    { name: 'Clave', ids: () => clave(), empty: 'Nada por ahora.', ok: 'ver' },
  ],
  count: id => partida.items[id] ?? 0,
  name: id => OBJETOS[id].name,
  color: id => (OBJETOS[id].key ? '#ffd25e' : '#ffffff'),
  detail: id => ({ kind: 'Consumible', text: OBJETOS[id].desc }),
  use: async id => { /* elegir a quién y aplicarlo */ },
});
```

Opcionales: `dim` (apagado), `tag` (etiqueta corta a la derecha), `showCount` e `icon(id, x, y, escala)`. Al volver
de `use` el menú se rehace, porque lo que hay puede haber cambiado.

## Equipo y formación

`equipMenu` necesita saber quién se equipa (`members`), los espacios (`slots`), qué estadísticas se muestran
(`stats`), qué cabe en cada espacio (`options`, con `null` para «Nada»), qué lleva puesto (`worn`), cómo quedan sus
estadísticas con otro objeto (`statsOf(quién, { slot, item })`), cuánto vale un objeto para la flecha ▲/▼ (`score`) y
cómo se pone (`equip`). Textos, caras, íconos y colores se pasan aparte. El tercer argumento abre con un objeto ya
resaltado, para ir al equipo desde el inventario.

`formationMenu` cambia en el lugar las listas `party` y `reserve` del store. `fixed` dice quién no se mueve (el
protagonista) y `hidden`, quién no se lista. `formationSwap` es la regla del cambio sin Phaser, por si la quieres
probar.

## Tienda y ranuras

```ts
await shopMenu(ui.kit, [{ id: 'pocion', price: 30 }, { id: 'espada', price: 120 }], {
  gold: () => partida.gold, name: id => OBJETOS[id].name, owned: id => partida.items[id] ?? 0,
  detail: id => OBJETOS[id].desc, buy: (id, precio) => { partida.gold -= precio; partida.gainItem(id, 1); },
});

const n = await saveMenu(ui.kit, {
  manual: [1, 2, 3], autosave: 0,
  info: n => ranuras.info(n),       // { label } o null si está vacía
  latest: () => ranuras.latest(),
  save: n => ranuras.save(n, partida.toJSON()),
});
```

`loadMenu` usa el mismo store con `remove` para borrar; devuelve la ranura elegida o -1.

## Opciones

Las filas se arman con ayudantes y el menú solo las recorre:

```ts
import { optionsMenu, rangeRow, toggleRow, cycleRow, resetRow, backRow } from 'tenfold/ui/menus/options';

await optionsMenu(ui.kit, [
  rangeRow(ui.kit, 'Música', 'Volumen de la música.', () => ajustes.data.music, v => ajustes.set('music', v)),
  toggleRow(ui.kit, 'Correr siempre', '{run} hace caminar.', () => ajustes.data.run, v => ajustes.set('run', v)),
  cycleRow(ui.kit, 'Límite de fps', '', [0, 30, 60], () => ajustes.data.fps, v => ajustes.set('fps', v), v => (v ? String(v) : 'Libre')),
  resetRow(ui.kit, () => ajustes.reset()),
  backRow(),
]);
```

`actionRow(nombre, ayuda, ok, valor?)` es una fila que hace algo al aceptar; si `ok` devuelve `true`, el menú se cierra.

## Nombre, bestiario, mapa de viaje y créditos

- `nameInput` devuelve el nombre escrito. `typing(on)` avisa al empezar y terminar, para que tus atajos (silenciar con
  M, por ejemplo) no cuenten mientras se escribe. `NAME_ROWS` son las filas del teclado en pantalla.
- `bestiaryView` lee un `BestiaryStore`: cuántas entradas hay, cada fila (`entry`), el avance (`progress`) y la ficha
  del resaltado (`detail`: líneas junto al retrato y filas a todo el ancho). [`createBestiary`](sistemas.md#bestiario)
  lleva la cuenta; el store solo la traduce a texto.
- `travelMap` dibuja una textura del mapa del mundo (`mapTexture` la arma desde un mapa de Tiled) con niebla sobre lo
  que no está en `seen`. `nearestWalkable` y `revealed` descubren también las casillas que no se pisan (agua,
  montañas) junto a las que sí. `under` y `over` dibujan lo propio de tu juego (una estrella en un lugar, un islote).
- `rollCredits` recibe líneas `[estilo, texto]` o `'gap'`, y `style(estilo)` da el tamaño y el color de cada estilo.
