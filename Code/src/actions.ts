/**
 * The actions a robot's run(myData) can return. Advolition's actions keep
 * their names; Descend, Send and Wait are new.
 */
class Action {
    command: string = '';
    target: Vector | null = null;
    item: string = '';
    index: number = -1;     // which copy of the item: its place in the list, or -1 for the default choice
    message: string = '';
    ticks: number = 0;
}

class Move extends Action {
    constructor(destination: Vector) { super(); this.command = 'move'; this.target = destination; }
}
class Scan extends Action {
    constructor() { super(); this.command = 'scan'; }
}
class Take extends Action {
    constructor(item: string, index?: number) { super(); this.command = 'take'; this.item = item; if (index !== undefined) this.index = index; }
}
class Drop extends Action {
    constructor(item: string, index?: number) { super(); this.command = 'drop'; this.item = item; if (index !== undefined) this.index = index; }
}
class Equip extends Action {
    constructor(item: string, index?: number) { super(); this.command = 'equip'; this.item = item; if (index !== undefined) this.index = index; }
}
class Unequip extends Action {
    constructor(item: string, index?: number) { super(); this.command = 'unequip'; this.item = item; if (index !== undefined) this.index = index; }
}
class Attack extends Action {
    constructor(target: Vector) { super(); this.command = 'attack'; this.target = target; }
}
class Say extends Action {
    constructor(message: string) { super(); this.command = 'say'; this.message = message; }
}
/** The calls a robot can make to its team: every robot understands these. */
const CALL_KINDS = ['heal', 'charge', 'attack', 'scout', 'unlock'];
/** A call to the team. Programs make one with heal, charge, attack, scout or unlock (helpers.ts). */
class Call extends Action {
    kind: string; priority: number;
    constructor(kind: string, pos: Vector | { x: number, y: number }, priority: number = 2) {
        super(); this.command = 'call'; this.kind = kind; this.priority = priority; this.target = new Vector(pos.x, pos.y);
    }
}
class Descend extends Action {
    constructor() { super(); this.command = 'descend'; }
}
class Send extends Action {
    constructor(item: string, index?: number) { super(); this.command = 'send'; this.item = item; if (index !== undefined) this.index = index; }
}
class Wait extends Action {
    constructor(ticks: number) { super(); this.command = 'wait'; this.ticks = ticks; }
}

/** At a Shop: sells an item you carry (not equipped) for credits. */
class Sell extends Action {
    constructor(item: string, index?: number) { super(); this.command = 'sell'; this.item = item; if (index !== undefined) this.index = index; }
}
/** At a Shop: buys an item on sale, with credits. */
class Buy extends Action {
    constructor(item: string) { super(); this.command = 'buy'; this.item = item; }
}

/** Uses a device: a consumable (used up) or an active device. Some take a target position. */
class Use extends Action {
    constructor(item: string, target?: Vector | { x: number, y: number } | null, index?: number) {
        super(); this.command = 'use'; this.item = item;
        if (target) this.target = new Vector(target.x, target.y);
        if (index !== undefined) this.index = index;
    }
}

/** A monster's special move, such as Ability('snatch', target). Monsters only. */
class Ability extends Action {
    constructor(name: string, target?: Vector) { super(); this.command = 'ability'; this.message = name; if (target) this.target = target; }
}

/** The base class for a robot written as a class (a plain run function works too). */
class Program {
    shown: { target: { x: number, y: number } | null, note: string } | null = null;

    run(myData: any): Action { return new Scan(); }

    // Shows the robot's plan in the arena: its route to `target` and `note`
    // above the robot. It stays until changed; show(null) clears it.
    show(target: { x: number, y: number } | null, note: string = '') {
        this.shown = { target: target ? { x: target.x, y: target.y } : null, note: String(note).slice(0, 40) };
    }
}
