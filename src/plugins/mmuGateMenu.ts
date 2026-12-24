export type MmuGateMenuAction =
    | 'select'
    | 'preload'
    | 'load'
    | 'unload'
    | 'eject'
    | 'changeTool'
    | 'checkGate'
    | 'scanNfc'
    | 'td1Measure'
    | 'td1MeasureMoves'
    | 'td1ApplyColor'
    | 'td1AutoOn'
    | 'td1AutoOff'
    | 'td1Enable'
    | 'td1Disable'

export interface MmuGateMenuStatus {
    gate: number
    bypass: boolean
    selected: boolean
    loaded: boolean
    unloaded: boolean
    gateEmpty: boolean
    canCrossload: boolean
    selectedOnSameUnit: boolean
    hasNfcReader: boolean
    nfcReaderDisabled: boolean
    td1: string
    hasTd1Color: boolean
}

export interface MmuGateMenuEntry {
    action: MmuGateMenuAction
    command: string
    disabled: boolean
}

const entry = (action: MmuGateMenuAction, command: string, disabled = false): MmuGateMenuEntry => ({
    action,
    command,
    disabled,
})

/** The commands a gate (or the bypass) offers, in display order. */
export function mmuGateMenu(status: MmuGateMenuStatus): MmuGateMenuEntry[] {
    const { gate, selected, loaded, unloaded, canCrossload } = status
    const load = entry('load', 'MMU_LOAD', !selected || !unloaded)
    const unload = entry('unload', 'MMU_UNLOAD', !selected || unloaded)

    if (status.bypass) return [entry('select', 'MMU_SELECT BYPASS=1', selected || !unloaded), load, unload]

    const entries = [
        entry('select', `MMU_SELECT GATE=${gate}`, selected || loaded),
        entry('preload', `MMU_PRELOAD GATE=${gate}`, selected ? loaded : !canCrossload),
        // loading another gate first unloads the selected one
        selected ? load : entry('changeTool', `MMU_CHANGE_TOOL GATE=${gate}`),
        unload,
        entry('eject', `MMU_EJECT GATE=${gate}`, !selected && !canCrossload),
        entry('checkGate', `MMU_CHECK_GATE GATE=${gate}`),
    ]

    if (status.hasNfcReader) {
        // a scan moves the filament of the gate past its reader
        const reachable = selected ? !loaded : unloaded || !status.selectedOnSameUnit || canCrossload
        const blocked = status.nfcReaderDisabled || status.gateEmpty || !reachable
        entries.push(entry('scanNfc', `MMU_NFC_SCAN GATE=${gate}`, blocked))
    }

    return entries
}

/** The commands of the TD-1 in the filament path of a gate, in display order. */
export function mmuTd1Menu(status: MmuGateMenuStatus): MmuGateMenuEntry[] {
    const { gate, selected, unloaded } = status
    if (status.bypass || !status.td1) return []
    if (status.td1 === 'disabled') return [entry('td1Enable', `MMU_TD1 GATE=${gate} ENABLE=1`)]

    // a loaded filament is already in the TD-1, any other has to be moved to it and back
    const blocked = status.gateEmpty || (!unloaded && (selected || !status.canCrossload))
    const measure =
        selected && status.loaded
            ? entry('td1Measure', `MMU_TD1 GATE=${gate} REGISTER=1`)
            : entry('td1MeasureMoves', `MMU_CHECK_GATE GATE=${gate} TD1_UPDATE=1`, blocked)

    return [
        measure,
        entry('td1ApplyColor', `MMU_TD1 GATE=${gate} SET_COLOR=1`, !status.hasTd1Color),
        status.td1 === 'auto'
            ? entry('td1AutoOff', `MMU_TD1 GATE=${gate} AUTO=0`)
            : entry('td1AutoOn', `MMU_TD1 GATE=${gate} AUTO=1`),
        entry('td1Disable', `MMU_TD1 GATE=${gate} ENABLE=0`),
    ]
}
