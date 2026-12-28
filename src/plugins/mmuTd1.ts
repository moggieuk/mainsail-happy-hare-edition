export type MmuTd1Action =
    'measure' | 'measureMoves' | 'read' | 'applyColor' | 'autoOn' | 'autoOff' | 'enable' | 'disable'

export interface MmuTd1Unit {
    firstGate: number
    hasBypass: boolean
    devices: (string | null | undefined)[]
}

export interface MmuTd1Readings {
    colors: (string | null | undefined)[]
    tds: (number | null | undefined)[]
    modes: (string | null | undefined)[]
}

export interface MmuTd1Scanner {
    gate: number
    serial: string
    shared: boolean
    bypass: boolean
    color: string | null
    td: number | null
    mode: string
}

export interface MmuTd1MenuStatus {
    loaded: boolean
    unloaded: boolean
    gateEmpty: boolean
}

export interface MmuTd1MenuEntry {
    action: MmuTd1Action
    command: string
    disabled: boolean
}

export type MmuTd1TooltipLine =
    | { text: 'scanner'; serial: string }
    | { text: 'gate' | 'sharedBowdenGate'; gate: number }
    | { text: 'sharedBowden' }
    | { text: 'color'; color: string }
    | { text: 'noReading' }
    | { text: 'td'; td: string }
    | { text: 'enabled' | 'auto' | 'disabled' }

const hexColor = (color: string | null | undefined) => {
    if (!color || !/^#?[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(color)) return null

    return color.replace(/^#/, '').slice(0, 6).toLowerCase()
}

function sharedGate(unit: MmuTd1Unit) {
    const index = unit.devices.findIndex((serial, gate) => !!serial && unit.devices.indexOf(serial) !== gate)

    return index < 0 ? -1 : unit.devices.indexOf(unit.devices[index])
}

// the scanner in the path of the selected gate, the bypass only meets one in the shared bowden
export function mmuTd1Scanner(units: MmuTd1Unit[], gate: number, bypass: boolean, readings: MmuTd1Readings) {
    const scanner = (unit: MmuTd1Unit, index: number, onBypass: boolean): MmuTd1Scanner | null => {
        const serial = unit.devices[index]
        if (!serial) return null

        const gateIndex = unit.firstGate + index
        const td = onBypass ? null : readings.tds[gateIndex]

        return {
            gate: onBypass ? gate : gateIndex,
            serial,
            shared: unit.devices.some((other, otherIndex) => otherIndex !== index && other === serial),
            bypass: onBypass,
            color: onBypass ? null : hexColor(readings.colors[gateIndex]),
            td: typeof td === 'number' && Number.isFinite(td) ? td : null,
            mode: readings.modes[gateIndex] ?? '',
        }
    }

    if (bypass) {
        for (const unit of units) {
            const index = unit.hasBypass ? sharedGate(unit) : -1
            if (index >= 0) return scanner(unit, index, true)
        }

        return null
    }

    const unit = units.find((unit) => gate >= unit.firstGate && gate < unit.firstGate + unit.devices.length)

    return unit ? scanner(unit, gate - unit.firstGate, false) : null
}

export function mmuTd1Tooltip(scanner: MmuTd1Scanner): MmuTd1TooltipLine[] {
    const lines: MmuTd1TooltipLine[] = [{ text: 'scanner', serial: scanner.serial }]
    if (scanner.bypass) lines.push({ text: 'sharedBowden' })
    else lines.push({ text: scanner.shared ? 'sharedBowdenGate' : 'gate', gate: scanner.gate })
    lines.push(scanner.color ? { text: 'color', color: scanner.color } : { text: 'noReading' })
    if (scanner.td !== null) lines.push({ text: 'td', td: scanner.td.toFixed(2) })
    if (scanner.mode === 'enabled' || scanner.mode === 'auto' || scanner.mode === 'disabled') {
        lines.push({ text: scanner.mode })
    }

    return lines
}

const entry = (action: MmuTd1Action, command: string, disabled = false): MmuTd1MenuEntry => ({
    action,
    command,
    disabled,
})

export function mmuTd1Menu(scanner: MmuTd1Scanner, status: MmuTd1MenuStatus): MmuTd1MenuEntry[] {
    // a reading belongs to a gate, the bypass has none, so its scanner is addressed by its serial
    const target = scanner.bypass ? `SERIAL=${scanner.serial}` : `GATE=${scanner.gate}`
    if (scanner.mode === 'disabled') return [entry('enable', `MMU_TD1 ${target} ENABLE=1`)]

    const disable = entry('disable', `MMU_TD1 ${target} ENABLE=0`)
    if (scanner.bypass) return [entry('read', `MMU_TD1 ${target} READ=1`), disable]

    // a loaded filament is in the scanner already, any other is driven down the bowden past it and back
    const measure = status.loaded
        ? entry('measure', `MMU_TD1 ${target} REGISTER=1`)
        : entry('measureMoves', `MMU_CHECK_GATE ${target} TD1_UPDATE=1`, status.gateEmpty || !status.unloaded)

    return [
        measure,
        entry('applyColor', `MMU_TD1 ${target} SET_COLOR=1`, scanner.color === null),
        scanner.mode === 'auto'
            ? entry('autoOff', `MMU_TD1 ${target} AUTO=0`)
            : entry('autoOn', `MMU_TD1 ${target} AUTO=1`),
        disable,
    ]
}
