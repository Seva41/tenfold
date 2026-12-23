// Textos de la interfaz del motor (componentes, menús y escena de combate) en español y en inglés. Un juego elige el
// idioma con `setLocale('en')` antes de abrir el primer menú, o cambia solo algunos textos con
// `setLocale('es', { yes: 'Vale' })`. Los textos del combate (mensajes y estados) están en las reglas
// (`battle/rules.ts`: `DEFAULT_RULES.text` y `EN_BATTLE_TEXT`). Sin Phaser.

export interface UiText {
  yes: string;
  no: string;
  back: string;
  close: string;
  nothing: string;
  /** Cantidad de un objeto (`x3`). */
  count(n: number): string;
  level(n: number): string;
  life: string;
  magic: string;
  gold: string;
  /** Moneda con su cantidad (`Oro: 120`). */
  goldAmount(n: number): string;

  /** Menú de opciones. */
  options: {
    title: string;
    reset: string;
    resetHelp: string;
    resetAsk: string;
    back: string;
  };
  /** Ranuras de guardado. */
  slots: {
    autosave: string;
    slot(n: number): string;
    empty: string;
    save: string;
    saveHint: string;
    overwrite(n: number): string;
    saved(n: number): string;
    saveFailed: string;
    load: string;
    loadHint: string;
    emptySlot: string;
    whatToDo: string;
    actions: [load: string, remove: string, back: string];
    removeAsk(name: string): string;
    removeYes: string;
    removed: string;
    removeFailed: string;
    /** Cómo se nombra una ranura en una pregunta («el autoguardado», «la partida de la Ranura 2»). */
    named(n: number): string;
  };
  shop: {
    owned(n: number): string;
    leave: string;
    leaveHelp: string;
    noGold: string;
  };
  name: {
    ask: string;
    typeHint: string;
    padHint: string;
    /** Acciones del teclado en pantalla: mayúsculas, espacio, borrar, listo. */
    actions: [caseKey: string, space: string, erase: string, done: string];
  };
  items: {
    hint(ok: string): string;
    combat: string;
    item: string;
    key: string;
  };
  equip: {
    hintMembers: string;
    hintSlots: string;
    worn: string;
    noneFor: string;
    reserve: string;
    clear: string;
    empty(slot: string): string;
  };
  formation: {
    active: string;
    activeNote: string;
    reserve: string;
    noReserve: string;
    empty: string;
    alone: string;
    always: string;
    pickedTag: string;
    hint: string;
    hintPicked(name: string): string;
    fixed: string;
    /** Al elegir una tarjeta, si el juego tiene ficha: cambiar de lugar, ver la ficha, volver. */
    actions: [swap: string, sheet: string, back: string];
    hintSheet: string;
  };
  member: {
    skills: string;
    noSkills: string;
    /** Etiqueta de una habilidad aprendida hace poco. */
    fresh: string;
    exp: string;
    toNext(n: number): string;
    nothing: string;
    hint: string;
    hintAlone: string;
  };
  bestiary: {
    title: string;
    progress(seen: number, total: number, complete: number): string;
    hint: string;
    unknown: string;
    unknownText: string;
    knowledge: string;
  };
  travel: {
    title: string;
    here(place: string): string;
    places(n: number): string;
    hint: string;
  };
  /** Teclas y botones escritos en un texto (`keyText`) y el aviso de L3 (input/gamepad.ts). */
  pad: {
    run: string;
    walk: string;
    /** Todas las teclas de aceptar. */
    okKeys: string;
    moveKeys: string;
    movePad: string;
    /** Apretar la palanca izquierda, donde no se llama L3. */
    stick: string;
    or(a: string, b: string): string;
  };
  tutorial: {
    chip: string;
    next: string;
  };
  credits: {
    skip: string;
  };
  zone: {
    unknown: string;
  };
  /** El sello del motor en la presentación (scenes/splash.ts), con su nombre. */
  splash: { madeWith(engine: string): string };
  /** Menú del título y la salida al título (ui/menus/title.ts). */
  title: {
    continue: string;
    newGame: string;
    options: string;
    credits: string;
    quit: string;
    /** El autoguardado tiene avance que no está en ninguna ranura y se perdería. */
    autosaveAtRisk: string;
    loadFailed(slot: number): string;
    /** Versión bajo el nombre del juego. */
    version(v: string): string;
    leaveAsk: string;
    leave: [save: string, leave: string, cancel: string];
  };
  /** Menú de depuración (ui/menus/debug.ts). */
  debug: {
    title: string;
    close: string;
    on: string;
    off: string;
    done: string;
    noScene: string;
    buttons: string;
    buttonNames: Record<'auto' | 'keys' | 'xbox' | 'ps' | 'nintendo', string>;
    fps: string;
    teleport: string;
    flags: string;
  };
  /** Nombres de los elementos (los que el juego sume, también). */
  elements: Record<string, string>;
  /** Escena de combate (scenes/battle.ts). */
  battle: BattleUiText;
}

export interface BattleUiText {
  /** Comandos, en orden: atacar, habilidad, objeto, defender, huir y estado. */
  commands: [string, string, string, string, string, string];
  /** Ayuda de cada comando (la de huir cambia si no se puede). */
  help: [string, string, string, string, string, string];
  noEscape: string;
  turnOf(name: string): string;
  skillsOf(name: string, mp: number, max: number): string;
  items: string;
  noSkills: string;
  noItems: string;
  nobodyFallen: string;
  allEnemies: string;
  allParty: string;
  /** Costo en magia y cantidad de un objeto. */
  mpCost(n: number): string;
  level(n: number): string;
  life: string;
  magic: string;
  round(n: number): string;
  /** Etiquetas de las tarjetas. */
  ko: string;
  koBack(round: number): string;
  koLeaves(round: number): string;
  charging: string;
  guarding: string;
  broken: string;
  noGuard: string;
  /** Etiquetas de rango. */
  rank: { mini: string; boss: string; final: string };
  /** Estadísticas: corta (sobre un combatiente) y larga (pantalla de estado). */
  statShort: Record<string, string>;
  statLong: Record<string, string>;
  /** Estados en tres letras para las tarjetas y placas. */
  statusTag: Record<string, string>;
  /** Etiquetas de un golpe. */
  weakHit: string;
  critHit: string;
  resistHit: string;
  brokenHit: string;
  max: string;
  /** Hay más filas abajo en una lista. */
  more: string;
  /** Etiquetas de las listas. */
  weakTag: string;
  breakTag: string;
  chargeTag: string;
  allTag: string;
  weakTo(el: string): string;
  resists(el: string): string;
  resistsList(list: string): string;
  isWeak(el: string): string;
  brokenNote: string;
  falls(name: string): string;
  guards(name: string): string;
  recovers(name: string): string;
  prepares(name: string, skill: string): string;
  chargeAlly: string;
  chargeFoe: string;
  interrupted: string;
  standUp: string;
  enters: string;
  arrive(names: string[]): string;
  breakBanner: string;
  encounter(names: string[], count: number): string;
  victory: string;
  exp(n: number): string;
  gold(n: number): string;
  obtain(item: string): string;
  /** Tabla de quienes subieron: título, nivel de antes y de ahora, y habilidades aprendidas. */
  levelUps(n: number): string;
  levelRange(from: number, to: number): string;
  learned(skills: string[]): string;
  defeat(alone: boolean): string;
  /** Pantalla de estado. */
  statusTitle: string;
  statusHint(round: number): string;
  enemies: string;
  out(round: number): string;
  outNow: string;
  stats: string;
  state: string;
  normal: string;
  fixedTurns: string;
  turns(n: number): string;
  maxed: string;
  plain: string;
  defending: string;
  taunting(n: number): string;
  chargingSkill(skill: string): string;
  brokenState: string;
  skillCount(n: number, attack: string): string;
  attackOf(el: string): string;
  discovered: string;
  shield(state: string): string;
  shieldBroken: string;
  shieldOf(n: number, max: number): string;
  weakList(list: string): string;
  resistList(list: string): string;
  immuneList(list: string): string;
  missing(n: number): string;
  allKnown: string;
  noElements: string;
  phases(n: number, at: number): string;
  lifePct(n: number): string;
  /** Recorrido de los comandos. */
  tourStep(k: number, n: number): string;
  tourNext(first: boolean): string;
  tourLast: string;
}

export const ES: UiText = {
  yes: 'Sí', no: 'No', back: 'Volver', close: 'Cerrar', nothing: 'Nada',
  count: n => `x${n}`,
  level: n => `Nv.${n}`,
  life: 'Vida', magic: 'Magia', gold: 'Oro',
  goldAmount: n => `Oro: ${n}`,
  options: {
    title: 'Opciones', reset: 'Restablecer', resetHelp: 'Vuelve todas las opciones a como venían.',
    resetAsk: '¿Volver todas las opciones a como venían?', back: 'Volver',
  },
  slots: {
    autosave: 'Autoguardado', slot: n => `Ranura ${n}`, empty: '(vacía)',
    save: 'Guardar', saveHint: 'Elige una ranura. {cancel} para volver.',
    overwrite: n => `¿Sobrescribir la partida de la Ranura ${n}?`,
    saved: n => `Partida guardada en la ranura ${n}`, saveFailed: 'No se pudo guardar',
    load: 'Continuar', loadHint: 'Elige una partida. {cancel} para volver.', emptySlot: 'Esta ranura está vacía',
    whatToDo: '¿Qué hacer con esta partida?', actions: ['Cargar', 'Borrar', 'Volver'],
    removeAsk: name => `¿Borrar ${name}? No se puede deshacer.`, removeYes: 'Sí, borrar',
    removed: 'Partida borrada', removeFailed: 'No se pudo borrar',
    named: n => (n === 0 ? 'el autoguardado' : `la partida de la Ranura ${n}`),
  },
  shop: {
    owned: n => `(tienes ${n})`, leave: 'Salir', leaveHelp: 'Volver al mapa.', noGold: 'No tienes suficiente Oro',
  },
  name: {
    ask: '¿Cómo te llamas?', typeHint: 'Escribe tu nombre y pulsa {ok}',
    padHint: '{ok}: poner   {cancel}: borrar   {start}: listo',
    actions: ['aA', 'Espacio', 'Borrar', 'Listo'],
  },
  items: {
    hint: ok => `{lr} pestaña    {ok}: ${ok}    {cancel}: volver`,
    combat: 'Objeto de combate', item: 'Objeto', key: 'Objeto clave',
  },
  equip: {
    hintMembers: '{lr} integrante    {down} equipamiento    {cancel}: volver',
    hintSlots: '{lr} elegir    {ud} espacio    {ok}: ponérselo    {cancel}: volver',
    worn: 'puesto', noneFor: 'No tienes nada para este espacio.', reserve: 'reserva',
    clear: 'Deja el espacio vacío. Lo que tenía puesto vuelve a la mochila.',
    empty: slot => `No lleva ${slot.toLowerCase()}.`,
  },
  formation: {
    active: 'Equipo activo', activeNote: 'pelean en los combates', reserve: 'Reserva',
    noReserve: 'Nadie en la reserva todavía.', empty: 'Vacío', alone: 'Todavía no viaja nadie contigo',
    always: 'siempre va', pickedTag: '¿con quién?',
    hint: '{dirs} moverse    {ok}: elegir para cambiar    {cancel}: volver',
    hintPicked: name => `Elige con quién cambiar a ${name}    {cancel}: soltar`,
    fixed: 'Tú siempre vas en el equipo',
    actions: ['Cambiar de lugar', 'Ver ficha', 'Volver'],
    hintSheet: '{dirs} moverse    {ok}: cambiar o ver ficha    {cancel}: volver',
  },
  member: {
    skills: 'Habilidades', noSkills: 'Aún no conoce habilidades.', fresh: 'NUEVA',
    exp: 'Exp.', toNext: n => `faltan ${n}`, nothing: 'Nada',
    hint: '{lr} integrante    {ud} habilidad    {cancel}: volver',
    hintAlone: '{ud} habilidad    {cancel}: volver',
  },
  bestiary: {
    title: 'Compendio de enemigos',
    progress: (seen, total, complete) => `Registrados ${seen}/${total}    Completos ${complete}`,
    hint: '{ud} elegir    {lr} página    {cancel}: volver',
    unknown: '???',
    unknownText: 'Todavía no lo has enfrentado. Las páginas se escriben solas cuando lo encuentres.',
    knowledge: 'Conocimiento',
  },
  travel: {
    title: 'Mapa de viaje', here: place => `Estás en: ${place}`, places: n => `Lugares descubiertos: ${n}`,
    hint: 'Rojo: dónde estás.  {ok} o {cancel} para cerrar',
  },
  pad: {
    run: 'Correr', walk: 'Caminar', okKeys: 'Enter, Z o Espacio', moveKeys: 'Flechas o WASD',
    movePad: 'Cruceta o palanca izquierda', stick: 'Palanca L', or: (a, b) => `${a} o ${b}`,
  },
  tutorial: { chip: 'TUTORIAL', next: '{ok} para seguir' },
  credits: { skip: '{ok} acelera   {cancel} salta' },
  zone: { unknown: '—' },
  splash: { madeWith: e => `hecho con ${e}` },
  title: {
    continue: 'Continuar', newGame: 'Nueva partida', options: 'Opciones', credits: 'Créditos', quit: 'Salir del juego',
    autosaveAtRisk: 'El autoguardado tiene avance sin guardar en una ranura. ¿Reemplazarlo?',
    loadFailed: n => `No se pudo cargar ${n === 0 ? 'el autoguardado' : `la partida de la ranura ${n}`}`,
    version: v => `versión ${v}`,
    leaveAsk: '¿Guardar la partida antes de volver al título?',
    leave: ['Guardar', 'Salir sin guardar', 'Cancelar'],
  },
  debug: {
    title: 'Depuración', close: 'Cerrar', on: 'SÍ', off: 'no', done: 'Listo', noScene: 'No se encontró esa escena',
    buttons: 'Botones en pantalla',
    buttonNames: { auto: 'automático', keys: 'teclado', xbox: 'mando Xbox', ps: 'mando PlayStation', nintendo: 'mando Nintendo' },
    fps: 'Contador de fps', teleport: 'Teletransporte a un mapa', flags: 'Interruptores',
  },
  elements: { phys: 'Físico', fire: 'Fuego', ice: 'Hielo', bolt: 'Rayo', dark: 'Oscuridad' },
  battle: {
    commands: ['Atacar', 'Habilidad', 'Objeto', 'Defender', 'Huir', 'Estado'],
    help: [
      'Golpe con el arma. Recupera un poco de magia. Rompe guardias si el enemigo es débil al físico.',
      'Técnicas y magia. Las de su debilidad quitan escudo.',
      'Usar un objeto del inventario.',
      'Recibe la mitad de daño y recupera bastante magia.',
      'Intentar escapar del combate.',
      'Ver vida, mejoras, estados y lo descubierto de aliados y enemigos. No gasta el turno.',
    ],
    noEscape: 'No se puede huir de este combate.',
    turnOf: name => `Turno de ${name}`,
    skillsOf: (name, mp, max) => `Habilidades de ${name}  ·  Magia ${mp}/${max}`,
    items: 'Objetos', noSkills: 'Aún no conoce habilidades', noItems: 'No tienes objetos que usar',
    nobodyFallen: 'Nadie ha caído', allEnemies: 'Todos los enemigos', allParty: 'Todo el equipo',
    mpCost: n => `${n} Magia`, level: n => `Nv ${n}`, life: 'Vida', magic: 'Magia',
    round: n => `RONDA ${n}`,
    ko: 'K.O.', koBack: r => `K.O. → ronda ${r}`, koLeaves: r => `Sale en ronda ${r}`,
    charging: 'CARGANDO', guarding: 'DEF', broken: 'ROTO', noGuard: 'SIN GUARDIA',
    rank: { mini: 'MINI-JEFE', boss: 'JEFE', final: 'JEFE FINAL' },
    statShort: { atk: 'ATQ', def: 'DEF', mag: 'MAG', res: 'RES', agi: 'VEL' },
    statLong: { atk: 'Ataque', def: 'Defensa', mag: 'Poder mágico', res: 'Resistencia', agi: 'Velocidad' },
    statusTag: { poison: 'VEN', sleep: 'ZZZ', mute: 'MUD', stun: 'ATU' },
    weakHit: '¡DÉBIL!', critHit: '¡CRÍTICO!', resistHit: 'RESISTE', brokenHit: 'SIN GUARDIA', max: 'MÁX', more: '▼ más',
    weakTag: '★ DÉBIL', breakTag: 'QUIEBRE', chargeTag: 'CARGA', allTag: 'TODOS',
    weakTo: el => `Débil a ${el.toLowerCase()}`, resists: el => `Resiste ${el.toLowerCase()}`,
    resistsList: list => `Resiste: ${list}`, isWeak: el => `★ Es débil a ${el.toLowerCase()}`,
    brokenNote: 'Sin guardia: recibe más daño',
    falls: name => `${name} cae`, guards: name => `${name} se defiende`, recovers: name => `${name} recupera la guardia`,
    prepares: (name, skill) => `${name} prepara ${skill}`,
    chargeAlly: 'Sale en su próximo turno. Si lo aturden, lo duermen o cae, se interrumpe',
    chargeFoe: 'Defiéndete o rompe su guardia para interrumpirlo',
    interrupted: '¡INTERRUMPIDO!', standUp: '¡DE PIE!', enters: '¡ENTRA!',
    arrive: names => `¡Llegan ${names.join(' y ')}!`, breakBanner: '¡RUPTURA!',
    encounter: (names, count) => (names.length !== 1 ? `¡${names.join(' y ')}!` : `¡${names[0]}${count > 1 ? ` x${count}` : ''}!`),
    victory: '¡VICTORIA!', exp: n => `+${n} de experiencia`, gold: n => `+${n} de Oro`, obtain: item => `Obtienes ${item}`,
    levelUps: n => (n === 1 ? '¡SUBE DE NIVEL!' : '¡SUBEN DE NIVEL!'), levelRange: (a, b) => `Nv ${a} → ${b}`, learned: skills => `★ ${skills.join(', ')}`,
    defeat: alone => (alone ? 'Has caído...' : 'El equipo ha caído...'),
    statusTitle: 'ESTADO DEL COMBATE', statusHint: round => `{ud} elegir  ·  {cancel} volver  ·  Ronda ${round}`,
    enemies: 'ENEMIGOS', out: r => `Fuera de combate. Se levanta solo al empezar la ronda ${r}.`, outNow: 'Fuera de combate.',
    stats: 'ESTADÍSTICAS', state: 'ESTADO', normal: 'normal', fixedTurns: 'fijo', turns: n => `${n} t`, maxed: '   (máx.)',
    plain: 'Normal.', defending: 'defendiéndose', taunting: n => `provocando (${n} t)`, chargingSkill: skill => `cargando ${skill}`,
    brokenState: 'sin guardia: recibe más daño y pierde su turno',
    skillCount: (n, attack) => `${n} habilidades${attack}`, attackOf: el => `  ·  ataque de ${el.toLowerCase()}`,
    discovered: 'DESCUBIERTO',
    shield: state => `Escudo: ${state}. Cada golpe a una debilidad, cada crítico y cada quiebre le quitan uno.`,
    shieldBroken: 'roto', shieldOf: (n, max) => `${n} de ${max}`,
    weakList: list => `Débil a: ${list}`, resistList: list => `Resiste: ${list}`, immuneList: list => `Inmune a: ${list}`,
    missing: n => `Falta descubrir ${n === 1 ? 'un elemento' : `${n} elementos`}: prueba otros elementos.`,
    allKnown: 'Ya conoces todos sus puntos débiles y resistencias.', noElements: 'No tiene debilidades ni resistencias.',
    phases: (n, at) => `Cambia de forma ${n === 1 ? 'una vez' : `${n} veces`} al perder vida (${at} de ${n}).`,
    lifePct: n => `${n}% de vida`,
    tourStep: (k, n) => `${k} / ${n}`,
    tourNext: first => `{ok} siguiente${first ? '' : '  ·  {left} volver'}  ·  {cancel} saltar`,
    tourLast: '{ok} ¡a pelear!  ·  {left} volver',
  },
};

export const EN: UiText = {
  yes: 'Yes', no: 'No', back: 'Back', close: 'Close', nothing: 'Nothing',
  count: n => `x${n}`,
  level: n => `Lv.${n}`,
  life: 'HP', magic: 'MP', gold: 'Gold',
  goldAmount: n => `Gold: ${n}`,
  options: {
    title: 'Options', reset: 'Reset', resetHelp: 'Puts every option back as it came.',
    resetAsk: 'Put every option back as it came?', back: 'Back',
  },
  slots: {
    autosave: 'Autosave', slot: n => `Slot ${n}`, empty: '(empty)',
    save: 'Save', saveHint: 'Pick a slot. {cancel} to go back.',
    overwrite: n => `Overwrite the game in Slot ${n}?`,
    saved: n => `Game saved in slot ${n}`, saveFailed: 'Could not save',
    load: 'Continue', loadHint: 'Pick a game. {cancel} to go back.', emptySlot: 'This slot is empty',
    whatToDo: 'What to do with this game?', actions: ['Load', 'Delete', 'Back'],
    removeAsk: name => `Delete ${name}? This cannot be undone.`, removeYes: 'Yes, delete',
    removed: 'Game deleted', removeFailed: 'Could not delete',
    named: n => (n === 0 ? 'the autosave' : `the game in Slot ${n}`),
  },
  shop: {
    owned: n => `(you have ${n})`, leave: 'Leave', leaveHelp: 'Back to the map.', noGold: 'Not enough Gold',
  },
  name: {
    ask: 'What is your name?', typeHint: 'Type your name and press {ok}',
    padHint: '{ok}: add   {cancel}: erase   {start}: done',
    actions: ['aA', 'Space', 'Erase', 'Done'],
  },
  items: {
    hint: ok => `{lr} tab    {ok}: ${ok}    {cancel}: back`,
    combat: 'Battle item', item: 'Item', key: 'Key item',
  },
  equip: {
    hintMembers: '{lr} member    {down} equipment    {cancel}: back',
    hintSlots: '{lr} choose    {ud} slot    {ok}: equip    {cancel}: back',
    worn: 'worn', noneFor: 'Nothing for this slot.', reserve: 'reserve',
    clear: 'Leaves the slot empty. What was worn goes back to the bag.',
    empty: slot => `No ${slot.toLowerCase()}.`,
  },
  formation: {
    active: 'Active party', activeNote: 'they fight in battles', reserve: 'Reserve',
    noReserve: 'No one in reserve yet.', empty: 'Empty', alone: 'No one travels with you yet',
    always: 'always in', pickedTag: 'swap with?',
    hint: '{dirs} move    {ok}: pick to swap    {cancel}: back',
    hintPicked: name => `Pick who swaps with ${name}    {cancel}: drop`,
    fixed: 'You always stay in the party',
    actions: ['Swap', 'View sheet', 'Back'],
    hintSheet: '{dirs} move    {ok}: swap or view sheet    {cancel}: back',
  },
  member: {
    skills: 'Skills', noSkills: 'Knows no skills yet.', fresh: 'NEW',
    exp: 'Exp', toNext: n => `${n} to go`, nothing: 'Nothing',
    hint: '{lr} member    {ud} skill    {cancel}: back',
    hintAlone: '{ud} skill    {cancel}: back',
  },
  bestiary: {
    title: 'Bestiary',
    progress: (seen, total, complete) => `Recorded ${seen}/${total}    Complete ${complete}`,
    hint: '{ud} choose    {lr} page    {cancel}: back',
    unknown: '???',
    unknownText: 'You have not faced it yet. The pages fill in by themselves when you meet it.',
    knowledge: 'Knowledge',
  },
  travel: {
    title: 'Travel map', here: place => `You are in: ${place}`, places: n => `Places found: ${n}`,
    hint: 'Red: where you are.  {ok} or {cancel} to close',
  },
  pad: {
    run: 'Run', walk: 'Walk', okKeys: 'Enter, Z or Space', moveKeys: 'Arrows or WASD',
    movePad: 'D-pad or left stick', stick: 'L stick', or: (a, b) => `${a} or ${b}`,
  },
  tutorial: { chip: 'TUTORIAL', next: '{ok} to continue' },
  credits: { skip: '{ok} faster   {cancel} skip' },
  zone: { unknown: '—' },
  splash: { madeWith: e => `made with ${e}` },
  title: {
    continue: 'Continue', newGame: 'New game', options: 'Options', credits: 'Credits', quit: 'Quit game',
    autosaveAtRisk: 'The autosave has progress that is not in any slot. Replace it?',
    loadFailed: n => `Could not load ${n === 0 ? 'the autosave' : `the game in slot ${n}`}`,
    version: v => `version ${v}`,
    leaveAsk: 'Save the game before returning to the title?',
    leave: ['Save', 'Leave without saving', 'Cancel'],
  },
  debug: {
    title: 'Debug', close: 'Close', on: 'ON', off: 'off', done: 'Done', noScene: 'Scene not found',
    buttons: 'On-screen buttons',
    buttonNames: { auto: 'automatic', keys: 'keyboard', xbox: 'Xbox controller', ps: 'PlayStation controller', nintendo: 'Nintendo controller' },
    fps: 'FPS counter', teleport: 'Teleport to a map', flags: 'Switches',
  },
  elements: { phys: 'Physical', fire: 'Fire', ice: 'Ice', bolt: 'Bolt', dark: 'Dark' },
  battle: {
    commands: ['Attack', 'Skill', 'Item', 'Guard', 'Flee', 'Status'],
    help: [
      'Strike with the weapon. Restores a little MP. Breaks guards if the foe is weak to physical.',
      'Techniques and magic. Those that hit a weakness take shield away.',
      'Use an item from the bag.',
      'Takes half damage and restores plenty of MP.',
      'Try to run from the battle.',
      'See HP, buffs, ailments and what is known of allies and foes. Does not use the turn.',
    ],
    noEscape: 'There is no running from this battle.',
    turnOf: name => `${name}'s turn`,
    skillsOf: (name, mp, max) => `${name}'s skills  ·  MP ${mp}/${max}`,
    items: 'Items', noSkills: 'No skills learned yet', noItems: 'No items to use',
    nobodyFallen: 'No one has fallen', allEnemies: 'All enemies', allParty: 'Whole party',
    mpCost: n => `${n} MP`, level: n => `Lv ${n}`, life: 'HP', magic: 'MP',
    round: n => `ROUND ${n}`,
    ko: 'K.O.', koBack: r => `K.O. → round ${r}`, koLeaves: r => `Leaves round ${r}`,
    charging: 'CHARGING', guarding: 'DEF', broken: 'BROKEN', noGuard: 'NO GUARD',
    rank: { mini: 'MINIBOSS', boss: 'BOSS', final: 'FINAL BOSS' },
    statShort: { atk: 'ATK', def: 'DEF', mag: 'MAG', res: 'RES', agi: 'SPD' },
    statLong: { atk: 'Attack', def: 'Defense', mag: 'Magic', res: 'Resistance', agi: 'Speed' },
    statusTag: { poison: 'PSN', sleep: 'ZZZ', mute: 'MUT', stun: 'STN' },
    weakHit: 'WEAK!', critHit: 'CRITICAL!', resistHit: 'RESIST', brokenHit: 'NO GUARD', max: 'MAX', more: '▼ more',
    weakTag: '★ WEAK', breakTag: 'BREAK', chargeTag: 'CHARGE', allTag: 'ALL',
    weakTo: el => `Weak to ${el.toLowerCase()}`, resists: el => `Resists ${el.toLowerCase()}`,
    resistsList: list => `Resists: ${list}`, isWeak: el => `★ Weak to ${el.toLowerCase()}`,
    brokenNote: 'No guard: takes more damage',
    falls: name => `${name} falls`, guards: name => `${name} guards`, recovers: name => `${name} recovers its guard`,
    prepares: (name, skill) => `${name} readies ${skill}`,
    chargeAlly: 'Fires on its next turn. Stun, sleep or a fall cancels it',
    chargeFoe: 'Guard, or break its guard to cancel it',
    interrupted: 'INTERRUPTED!', standUp: 'BACK UP!', enters: 'IN!',
    arrive: names => `${names.join(' and ')} arrive!`, breakBanner: 'BREAK!',
    encounter: (names, count) => (names.length !== 1 ? `${names.join(' and ')}!` : `${names[0]}${count > 1 ? ` x${count}` : ''}!`),
    victory: 'VICTORY!', exp: n => `+${n} experience`, gold: n => `+${n} Gold`, obtain: item => `You get ${item}`,
    levelUps: () => 'LEVEL UP!', levelRange: (a, b) => `Lv ${a} → ${b}`, learned: skills => `★ ${skills.join(', ')}`,
    defeat: alone => (alone ? 'You have fallen...' : 'The party has fallen...'),
    statusTitle: 'BATTLE STATUS', statusHint: round => `{ud} choose  ·  {cancel} back  ·  Round ${round}`,
    enemies: 'ENEMIES', out: r => `Knocked out. Gets back up at the start of round ${r}.`, outNow: 'Knocked out.',
    stats: 'STATS', state: 'STATUS', normal: 'normal', fixedTurns: 'fixed', turns: n => `${n} t`, maxed: '   (max)',
    plain: 'Normal.', defending: 'guarding', taunting: n => `taunting (${n} t)`, chargingSkill: skill => `charging ${skill}`,
    brokenState: 'no guard: takes more damage and loses its turn',
    skillCount: (n, attack) => `${n} skills${attack}`, attackOf: el => `  ·  ${el.toLowerCase()} attack`,
    discovered: 'DISCOVERED',
    shield: state => `Shield: ${state}. Each hit on a weakness, each critical and each break takes one away.`,
    shieldBroken: 'broken', shieldOf: (n, max) => `${n} of ${max}`,
    weakList: list => `Weak to: ${list}`, resistList: list => `Resists: ${list}`, immuneList: list => `Immune to: ${list}`,
    missing: n => `${n === 1 ? 'One element' : `${n} elements`} left to find: try other elements.`,
    allKnown: 'You know all its weaknesses and resistances.', noElements: 'It has no weaknesses or resistances.',
    phases: (n, at) => `Changes form ${n === 1 ? 'once' : `${n} times`} as it loses HP (${at} of ${n}).`,
    lifePct: n => `${n}% HP`,
    tourStep: (k, n) => `${k} / ${n}`,
    tourNext: first => `{ok} next${first ? '' : '  ·  {left} back'}  ·  {cancel} skip`,
    tourLast: '{ok} let\'s fight!  ·  {left} back',
  },
};

/** Una parte de los textos: cada grupo se puede cambiar entero o solo en algunos de sus textos. */
export type UiTextPatch = { [K in keyof UiText]?: UiText[K] extends (...a: never[]) => unknown ? UiText[K] : UiText[K] extends readonly unknown[] ? UiText[K] : UiText[K] extends object ? Partial<UiText[K]> : UiText[K] };

const clone = (t: UiText): UiText => {
  const out = { ...t } as Record<string, unknown>;
  for (const [k, v] of Object.entries(t)) if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = { ...v };
  return out as unknown as UiText;
};

/** Los textos vigentes (no reemplazar el objeto: se cambian con `setLocale`). */
export const uiText: UiText = clone(ES);

/** Elige el idioma de los textos del motor (`es`, `en` o una tabla propia) y aplica los cambios de `patch`. */
export function setLocale(base: 'es' | 'en' | UiText, patch: UiTextPatch = {}) {
  const t = clone(base === 'es' ? ES : base === 'en' ? EN : base);
  for (const [k, v] of Object.entries(patch)) {
    const cur = (t as unknown as Record<string, unknown>)[k];
    (t as unknown as Record<string, unknown>)[k] = cur && typeof cur === 'object' && !Array.isArray(cur) && v && typeof v === 'object' && !Array.isArray(v) ? { ...cur, ...v } : v;
  }
  Object.assign(uiText, t);
}
