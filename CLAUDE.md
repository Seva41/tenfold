# CLAUDE.md

Tenfold Engine: motor de RPG por turnos en 2D (TypeScript + Phaser 4). Todo (código, comentarios, documentación) va en
español. Guía de uso en `README.md`.

- Nada de `src/` importa de afuera salvo Phaser y otros archivos del motor (`tests/limite.test.ts`). Lo que cambia de
  un juego a otro entra por configuración o parámetro, nunca por una importación. Los comentarios no nombran un juego
  en particular: el repo es público y los juegos que lo usan pueden ser privados.
- Se publica como TypeScript sin build: `exports` en `package.json` lleva `tenfold/<ruta>` a `src/<ruta>.ts`. Un juego
  lo instala desde GitHub fijado a una etiqueta; cada cambio que un juego necesite sube `version` y lleva su etiqueta
  `v<versión>`.
- El combate es determinista con semilla: un cambio que no debería tocar el balance tiene que dejar idéntica la salida
  de los simuladores del juego.
- Verificar: `npx tsc --noEmit && npx vitest run`. Logo: `npx tsx tools/logo.ts [--preview=<png>]`.
