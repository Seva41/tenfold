# Interfaz: diálogos, listas y elecciones

`UiKit` (`tenfold/ui/kit`) dibuja los componentes de interfaz en una escena de Phaser. Cada uno devuelve una promesa
que se cumple cuando el jugador termina, y deja la escena como estaba.

```ts
import { UiKit } from 'tenfold/ui/kit';

class Interfaz extends Phaser.Scene {
  kit!: UiKit;
  create() {
    this.kit = new UiKit(this, {
      theme: { size: 24, colors: { accent: '#7fd4ff' }, sound: id => sonido.se(id) },
      hero: () => partida.heroName,
    });
  }
}

// `ui`: la escena de interfaz, ya creada (por ejemplo, desde el host de los eventos).
await ui.kit.say({ who: 'Guardia', face: (x, y) => ui.add.sprite(x, y, 'caras', 3), text: 'Hola, \\N[1]. ¿Traes la llave?', hold: true });
const i = await ui.kit.choice(['Sí', 'No'], 1);   // cancelar elige «No»
if (await ui.kit.confirm('¿Guardar la partida?')) guardar();
const elegido = await ui.kit.list(nombres, { x: 40, bottom: 600, width: 400, allowCancel: true, onMove: i => describir(i) });
void ui.kit.toast('Partida guardada');
```

- `say` parte el texto en líneas y en cuadros (`dialog.lines` por cuadro), con códigos (`\C[n]`, `\N[1]`) y marcas
  de botones (`{ok}`). `pos` lo lleva arriba o al medio y `dim` oscurece detrás. Con `hold`, el último cuadro queda a
  la vista mientras se elige.
- `list` crece hacia arriba desde `bottom` y se desplaza con más de `list.rows` opciones. `cancel` es el índice que
  devuelve cancelar (o -1 con `allowCancel`); `dim` apaga opciones; `initial` elige la resaltada al abrir.
- `panel` y `label` dan las piezas con el mismo aspecto, para armar tus propios menús. `kit.key()` espera la próxima
  tecla de menú (`ok`, `cancel` o una dirección) y `kit.input.raw()` la próxima tecla cualquiera (para escribir).
- El tema (`resolveTheme`, `DEFAULT_THEME` en `tenfold/ui/theme`): letra (`font`, `size`, `lineH`), panel (fondo,
  borde, radio), colores (`text`, `dim`, `accent`, `hint`), cursor, medidas del diálogo y de las listas, duración de
  los avisos y `sound(id)`, que se llama con `cursor`, `ok`, `cancel` y `advance` (pasar un cuadro).
- Las teclas son las de `MENU_KEYS` (Enter, Z y Espacio aceptan; Escape y X cancelan; flechas y WASD); pásale tu
  propio `MenuInput` para cambiarlas. Aceptar y cancelar no repiten al mantenerlos; las flechas sí.
- Para armar tus menús, el kit también trae `ask` (una pregunta con varias respuestas), `okOrCancel` (espera aceptar o
  cancelar para cerrar una vista), `wait`, `shade` (oscurece detrás), `keyLabel` (una línea con botones dibujados),
  `rich` (texto con color y botones, partido a lo ancho), `para` (un párrafo), `bar` (una barra redondeada que se
  llena) y `sound(id)`. Los textos de fábrica (sí, no, volver…) salen de `uiText` (mira [Idiomas](idiomas.md)).
- El tema tiene además colores de texto (`faint`, `body`, `soft`, `good`, `bad`, `info`), rellenos (`fill`: selección,
  tarjetas, líneas, bordes, fondo de las barras) y cuánto oscurece `shade`. Los sonidos son `cursor`, `ok`, `cancel`,
  `advance`, `error` (algo que no se puede) y `done` (algo que se completó).

**Fichas y nombre de la zona.** `infoCard(escena, tecla, { title, lines, chip?, foot? })` (`tenfold/ui/card`) muestra
una ficha centrada (un tutorial, una explicación) y espera a que el jugador la cierre. `new ZoneBanner(kit).show(nombre)`
(`tenfold/ui/zone`) desliza el nombre de la zona arriba a la izquierda unos segundos; `hide()` lo quita de una vez
(por ejemplo, al empezar un combate).

Los menús completos (objetos, equipo, formación, tienda, ranuras, opciones, nombre, bestiario, mapa de viaje,
créditos) están en [Menús](menus.md).
