// Aspecto de los componentes de interfaz (ui/kit.ts): letra, colores, paneles, medidas y sonidos. Un juego cambia lo
// que quiera con `resolveTheme({ ... })`; lo demás queda como el de fábrica. Sin Phaser.

/**
 * Momentos en que la interfaz pide un sonido: mover el cursor, aceptar, cancelar, pasar un cuadro de diálogo, algo que
 * no se puede hacer (`error`) y algo que se hizo (`done`: equiparse, guardar, cambiar de lugar).
 */
export type UiSound = 'cursor' | 'ok' | 'cancel' | 'advance' | 'error' | 'done';

export interface PanelStyle {
  fill: number;
  alpha: number;
  stroke: number;
  strokeWidth: number;
  radius: number;
}

export interface UiTheme {
  /** Fuente de los textos (por defecto, la de `richTextConfig`). */
  font?: string;
  /** Tamaño de la letra de diálogos y listas. */
  size: number;
  /** Alto de cada línea de diálogos y listas. */
  lineH: number;
  panel: PanelStyle;
  colors: {
    /** Texto común. */
    text: string;
    /** Opción que no se puede elegir. */
    dim: string;
    /** Cursor y nombre de quien habla. */
    accent: string;
    /** Marcas de que hay más (▲ ▼) y líneas de ayuda. */
    hint: string;
    /** Notas al margen: etiquetas, cantidades secundarias. */
    faint: string;
    /** Texto de descripciones y detalles. */
    body: string;
    /** Rótulos de lo que no está resaltado (pestañas, espacios). */
    soft: string;
    /** Algo que mejora y algo que empeora. */
    good: string;
    bad: string;
    /** Lo elegido para un cambio (Formación). */
    info: string;
  };
  /** Rellenos y bordes de los menús (números de color). */
  fill: {
    /** Fila o tarjeta resaltada. */
    select: number;
    /** Tarjeta resaltada cuando el foco está en otra parte. */
    selectIdle: number;
    /** Tarjeta sin resaltar. */
    card: number;
    /** Separadores y bordes apagados. */
    line: number;
    /** Borde de una pestaña apagada. */
    edge: number;
    /** Fondo de las barras. */
    track: number;
    /** Borde de lo puesto (Equipo) y de lo elegido (Formación). */
    good: number;
    info: number;
  };
  /** Opacidad del oscurecido detrás de un menú. */
  shade: number;
  cursor: string;
  /** Flecha de «sigue» al pie de un cuadro de diálogo. */
  more: string;
  dialog: {
    /** Alto del cuadro. */
    height: number;
    /** Margen a los bordes de la pantalla. */
    margin: number;
    /** Líneas por cuadro: lo que no cabe pasa al cuadro siguiente. */
    lines: number;
    /** Ancho reservado para la cara. */
    faceWidth: number;
    /** Opacidad del oscurecido de `dim`. */
    shade: number;
  };
  list: {
    /** Filas a la vista: con más opciones, la lista se desplaza. */
    rows: number;
    /** Ancho mínimo de una lista de elección. */
    minWidth: number;
  };
  /** Cuánto se ve un aviso (ms). */
  toastMs: number;
  /** Toca un sonido (por defecto, ninguno). */
  sound?(id: UiSound): void;
}

export const DEFAULT_THEME: Readonly<UiTheme> = {
  size: 26,
  lineH: 36,
  panel: { fill: 0x10182c, alpha: 0.93, stroke: 0xe8ecf4, strokeWidth: 3, radius: 10 },
  colors: {
    text: '#ffffff', dim: '#6f7a90', accent: '#ffe066', hint: '#9aa4b8', faint: '#7d89a6', body: '#e8ecf4', soft: '#c8d0e0',
    good: '#7be37b', bad: '#ff8a8a', info: '#7fe0ff',
  },
  fill: { select: 0x2a3f6e, selectIdle: 0x1c2a48, card: 0x172238, line: 0x34405a, edge: 0x5a6a8a, track: 0x0a1020, good: 0x7be37b, info: 0x7fe0ff },
  shade: 0.45,
  cursor: '▶',
  more: '▼',
  dialog: { height: 176, margin: 24, lines: 4, faceWidth: 150, shade: 0.55 },
  list: { rows: 9, minWidth: 240 },
  toastMs: 1100,
};

/** Lo que se puede cambiar de un tema: cualquier parte, también solo un color o una medida. */
export type ThemePatch = Partial<Omit<UiTheme, 'panel' | 'colors' | 'fill' | 'dialog' | 'list'>> & {
  panel?: Partial<PanelStyle>;
  colors?: Partial<UiTheme['colors']>;
  fill?: Partial<UiTheme['fill']>;
  dialog?: Partial<UiTheme['dialog']>;
  list?: Partial<UiTheme['list']>;
};

/** El tema de fábrica con los cambios aplicados en orden. */
export function resolveTheme(...patches: (ThemePatch | undefined)[]): UiTheme {
  const t: UiTheme = {
    ...DEFAULT_THEME,
    panel: { ...DEFAULT_THEME.panel }, colors: { ...DEFAULT_THEME.colors }, fill: { ...DEFAULT_THEME.fill },
    dialog: { ...DEFAULT_THEME.dialog }, list: { ...DEFAULT_THEME.list },
  };
  for (const p of patches) {
    if (!p) continue;
    const { panel, colors, fill, dialog, list, ...rest } = p;
    Object.assign(t, rest);
    if (panel) Object.assign(t.panel, panel);
    if (colors) Object.assign(t.colors, colors);
    if (fill) Object.assign(t.fill, fill);
    if (dialog) Object.assign(t.dialog, dialog);
    if (list) Object.assign(t.list, list);
  }
  return t;
}

/** Marca de una lista que se desplaza: hay más abajo (▼), solo más arriba (▲) o nada. */
export function scrollHint(top: number, visible: number, total: number): string {
  if (top + visible < total) return '▼';
  return top > 0 ? '▲' : '';
}

/** Primera fila a la vista para que `sel` se vea, moviendo la ventana lo menos posible. */
export function scrollTop(sel: number, top: number, visible: number): number {
  if (sel < top) return sel;
  if (sel >= top + visible) return sel - visible + 1;
  return top;
}

/** Parte una lista en páginas de `size`. */
export function pages<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out.length ? out : [[]];
}
