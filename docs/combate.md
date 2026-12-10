# Combate

- `setBattleCatalog({ enemies, skills, item, enemyStats, enemyExp, enemyGold, statuses?, rules? })` fija el catálogo
  por defecto, una vez, antes del primer combate. `skills` tiene que traer `attack`, el ataque básico. Un combate
  también puede traer su propio catálogo (`catalog`), por ejemplo en las pruebas.
- `new Battle({ party, enemies, rng, items?, canEscape?, known?, bench?, sizeFactor?, zoneLevel?, catalog?, rules? })`
  arma un combate (también acepta la forma de antes, con parámetros en orden). Los integrantes los arma tu juego como
  `Combatant`; los enemigos, `makeEnemy(id, nivelDeZona, índice, etiqueta?, nivelMínimo?)`.
- `runBattle(combate, io)` lo juega entero. `io.choose` pide la acción de un integrante, `io.show` recibe los eventos
  (`BEvent`) para dibujarlos, y `io.round` e `io.turn` (opcionales) avisan cada ronda y cada turno.
- Con `bench` (una lista de reemplazos), los caídos no se levantan solos: salen y entra el primero de la banca.
- `known` es el bestiario. Se modifica en el lugar, así que puedes guardarlo con la partida.

**Reglas.** Cada número de balance (daño de los enemigos, crítico, debilidad, magia que se recupera, rondas para
levantarse, probabilidad de robar o de huir, capas de mejoras, escudo por rango…) y cada texto que el combate escribe
está en `DEFAULT_RULES` (`tenfold/battle/rules`). Cambia los que quieras en el catálogo (`rules`, para todos los
combates) o en un combate (`rules`, solo ese); lo que no cambies queda igual. `combate.rules` y `battleRules()` dan las
vigentes. La fórmula del daño (`damageBase`) y el escudo por defecto (`shieldOf`) también son reglas.

```ts
setBattleCatalog({ ...datos, rules: { critChance: 0.1, enemyDamage: 0.8, text: { escapeFailed: 'Cannot escape!' } } });
```

**Elementos y estados propios.** Los de fábrica son físico, fuego, hielo, rayo y oscuridad, y veneno, sueño, mudez y
aturdimiento. Un juego suma los suyos ampliando los registros de tipos y describe cada estado nuevo con un
`StatusDef` (pierde el turno, no deja usar magia, daño por turno, se quita con un golpe, interrumpe una carga…):

```ts
declare module 'tenfold/battle/types' {
  interface ElementRegistry { water: true }
  interface StatusRegistry { burn: true }
}

setBattleCatalog({ ...datos, statuses: { burn: { name: 'quemadura', dot: { pct: 0.08 } } } });
```

`statusName(id)` da el nombre de un estado para mostrarlo.

**Catálogo vigente e idiomas.** `battleCatalog()` devuelve el catálogo que fijó `setBattleCatalog` (lo usan, por
ejemplo, el bestiario y tus herramientas). Los mensajes y estados de fábrica están en español; `EN_TEXT` y
`EN_STATUSES` (`tenfold/battle/rules`) son los mismos en inglés (mira [Idiomas](idiomas.md)).

Para dibujar el combate, mira [Escena de combate](escena-de-combate.md); para simularlo y llevar la cuenta de los
enemigos, [Sistemas de juego](sistemas.md).
