# Idiomas

El motor trae sus textos en español y en inglés. Hay tres grupos, porque viven en capas distintas:

| Qué | Dónde | En inglés |
| --- | --- | --- |
| Interfaz: menús, ranuras, opciones, tienda, fichas, la escena de combate, nombres de los elementos | `uiText` (`tenfold/text/locale`) | `setLocale('en')` |
| Mensajes del combate (huir, robar, levantarse…) y estados | `rules.text` y `statuses` del catálogo (`tenfold/battle/rules`) | `EN_TEXT`, `EN_STATUSES` |
| Combate por menús | `menuBattleIO(kit, { text, describe })` (`tenfold/ui/battle`) | `MENU_BATTLE_TEXT_EN`, `describeEventEn` |

Los textos del combate no están en `uiText` porque el combate no depende de la interfaz: corre en Node, en simuladores
y bots.

```ts
import { setLocale } from 'tenfold/text/locale';
import { EN_STATUSES, EN_TEXT } from 'tenfold/battle/rules';

setLocale('en');
setBattleCatalog({ ...catalogo, rules: { text: EN_TEXT }, statuses: EN_STATUSES });
```

## Cambiar algunos textos

`setLocale(base, cambios)` parte de una tabla (`'es'`, `'en'` o una tuya entera, de tipo `UiText`) y aplica los cambios
encima. Los grupos (`options`, `slots`, `battle`…) se mezclan clave por clave, así que basta con lo que cambia:

```ts
setLocale('es', {
  gold: 'Monedas',
  goldAmount: n => `Monedas: ${n}`,
  battle: { missing: n => `Faltan ${n} por descubrir.` },
  elements: { dark: 'Sombra', water: 'Agua' },   // los demás quedan como estaban
});
```

Llámalo una vez al arrancar, antes de crear las escenas. `uiText` es un objeto único que los menús leen cada vez que se
abren, así que cambiar de idioma con el juego abierto afecta a lo que se abra después.

Los textos de tu juego (diálogos, nombres de objetos) no pasan por aquí: son tus datos.
