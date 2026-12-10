// Puntero del mouse: el juego se juega con teclado o mando, así que el puntero se esconde al abrir la ventana y cuando
// el mouse queda quieto un rato. Vuelve a aparecer apenas se mueve. Se esconde con la clase `sin-puntero` en <html>,
// que el CSS del juego tiene que definir (`html.sin-puntero, html.sin-puntero * { cursor: none }`): la
// política de contenido del build no deja estilos en línea en el HTML, pero sí clases.

/** Cuánto tiempo quieto (ms) antes de esconderlo. */
export const POINTER_IDLE_MS = 2000;

const root = typeof document !== 'undefined' ? document.documentElement : null;
let timer: ReturnType<typeof setTimeout> | undefined;

const hide = () => { clearTimeout(timer); root?.classList.add('sin-puntero'); };

function moved(e: MouseEvent) {
  // Chromium manda movimientos falsos (sin desplazamiento) cuando cambia lo que hay bajo el puntero: no cuentan, o el
  // puntero reaparecería solo al cambiar de pantalla.
  if (!e.movementX && !e.movementY) return;
  root?.classList.remove('sin-puntero');
  clearTimeout(timer);
  timer = setTimeout(hide, POINTER_IDLE_MS);
}

if (root) {
  hide();
  window.addEventListener('mousemove', moved, { passive: true });
}
