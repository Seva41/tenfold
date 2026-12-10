# Events and custom commands

- The common commands come in `CoreCmd`. Your game's commands are added as a type parameter:
  `type Cmd = T.Cmd<MyCmd>`, and likewise `EventPage<MyCmd>` and `MapEvent<MyCmd>`.
- Your save state implements `EventState`: switches, variables, each event's self switches, items and the party.
- Your visible layer implements `Host`: dialogue, choices, transfers, battles, shops, and so on.
- `checkCond(cond, state, map, event)` resolves every engine condition: your `check` is usually just that. If a
  variable is computed instead of stored, give your state a `varValue(name)`.
- Conditions:
  - `flag`, `self`, `var` and `gold` (with `==`, `>=`, `<=`, `>`, `<`, `!=`);
  - `item`, `actor` and `active`;
  - the compound forms `{ k: 'all' | 'any', of: [...] }` and `{ k: 'not', c }`.
- Variables: `set`, `add`, `sub`, `mul`, `div` (integer), `mod` and `rand` (from `v` to `max`; the randomness comes from
  `ctx.rng`).
- `{ t: 'loop', cmds }` repeats until a `{ t: 'break' }` (with a cap on iterations, `max`).
- `{ t: 'battle', troop, canEscape, canLose, win?, lose?, escape? }` follows the branch for the result the host returned.
- `createInterpreter` builds `run` and `activePage` with your commands, your state and your host already typed, one
  handler per command. If a handler returns `true`, the event exits.
- `walkCmds(cmds, f)` visits every command, including those inside branches, choices, loops and battle results (to find
  transfers or battles in your data).
- `tutorialFlag(id)` is the switch for a tutorial already seen.
- `framesToMs` converts event frames (60 per second) to milliseconds.

```ts
import { checkCond, createInterpreter, type Host } from 'tenfold-engine/events/interp';

type Fishing = { t: 'fish'; spot: string };
interface MyHost extends Host { fish(spot: string): Promise<number> }

class Save implements EventState {
  /* … */
  check(c: Cond, map: number, event: number) { return checkCond(c, this, map, event); }
}

export const { run, activePage } = createInterpreter<Fishing, Save, MyHost>({
  fish: async (cmd, { state, host }) => { state.addItem('fish', await host.fish(cmd.spot)); },
});
```

To find switches, arrival tiles and scenes in your events for a debug menu, see [Debug menu](debug.md).
