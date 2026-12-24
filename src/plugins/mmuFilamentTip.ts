export type MmuTipSensor = 'entry' | 'exit' | 'sharedExit' | 'encoder' | 'extruder' | 'toolhead'

export interface MmuTipPlaces extends Record<MmuTipSensor, number> {
    unknown: number
    afterGate: number
    startBowden: number
    midBowden: number
    endBowden: number
    extruderEntrance: number
    beforeToolhead: number
    coolingTube: number
    nozzle: number
    clearance: number
}

export interface MmuTipStatus {
    filamentPos: number
    bypass: boolean
    gateEmpty: boolean
    bowdenProgress: number
    noBowden: boolean
    gateHomingEndstop?: MmuTipSensor
    sensors: Partial<Record<MmuTipSensor, boolean | null>>
}

const POS_UNLOADED = 0
const POS_HOMED_GATE = 1
const POS_START_BOWDEN = 2
const POS_IN_BOWDEN = 3
const POS_END_BOWDEN = 4
const POS_HOMED_ENTRY = 5

// the encoder reports movement, not presence, so it never bounds the tip
const PRESENCE_SENSORS: MmuTipSensor[] = ['entry', 'exit', 'sharedExit', 'extruder', 'toolhead']
const GATE_SENSORS: MmuTipSensor[] = ['entry', 'exit', 'sharedExit']

const SENSOR_NAMES: Record<string, MmuTipSensor> = {
    mmu_entry: 'entry',
    mmu_pre_gate: 'entry',
    mmu_exit: 'exit',
    mmu_gear: 'exit',
    mmu_shared_exit: 'sharedExit',
    mmu_gate: 'sharedExit',
    encoder: 'encoder',
    extruder: 'extruder',
    toolhead: 'toolhead',
}

const STATE_PLACES: Record<number, keyof MmuTipPlaces> = {
    [POS_START_BOWDEN]: 'startBowden',
    [POS_IN_BOWDEN]: 'midBowden',
    [POS_END_BOWDEN]: 'endBowden',
    [POS_HOMED_ENTRY]: 'extruder',
    6: 'extruderEntrance',
    7: 'beforeToolhead',
    8: 'toolhead',
    9: 'coolingTube',
    10: 'nozzle',
}

// accepts unit prefixed and per gate names, e.g. "unit0:mmu_exit_3"
export function mmuTipSensor(name: string): MmuTipSensor | undefined {
    return SENSOR_NAMES[name.replace(/^.*:/, '').replace(/_\d+$/, '')]
}

export function mmuHomingSensors(homing: { endstops?: string[] } | null | undefined): MmuTipSensor[] {
    const sensors = (homing?.endstops ?? []).map((name) => mmuTipSensor(name))

    return sensors.filter((sensor): sensor is MmuTipSensor => sensor !== undefined)
}

function gateHomingEndstop(status: MmuTipStatus) {
    if (status.noBowden && status.gateHomingEndstop === 'sharedExit') return 'extruder'

    return status.gateHomingEndstop
}

function boundsTip(status: MmuTipStatus, sensor: MmuTipSensor) {
    if (status.bypass) return !GATE_SENSORS.includes(sensor)

    return !(status.noBowden && sensor === 'sharedExit')
}

// a clear gate sensor behind a loaded filament is its tail (runout), not its tip
function clearBoundsTip(status: MmuTipStatus, sensor: MmuTipSensor) {
    if (sensor === 'entry') return status.filamentPos <= POS_UNLOADED
    if (GATE_SENSORS.includes(sensor)) return status.filamentPos <= POS_HOMED_GATE

    return true
}

function stateTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const pos = status.filamentPos
    const endstop = gateHomingEndstop(status)
    const statePlace = STATE_PLACES[pos]

    if (status.bypass) {
        if (pos < POS_HOMED_ENTRY) return 0

        return statePlace ? places[statePlace] : places.unknown
    }

    if (pos < POS_UNLOADED) return places.unknown

    if (pos === POS_UNLOADED) {
        if (status.gateEmpty) return 0

        return (endstop ? places[endstop] : places.afterGate) - places.clearance
    }

    if (pos === POS_HOMED_GATE) return endstop ? places[endstop] : places.afterGate

    if ([POS_START_BOWDEN, POS_IN_BOWDEN, POS_END_BOWDEN].includes(pos) && status.bowdenProgress >= 0) {
        const progress = Math.min(status.bowdenProgress, 100) / 100

        return places.startBowden + (places.endBowden - places.startBowden) * progress
    }

    return statePlace ? places[statePlace] : places.unknown
}

// height of the drawn filament, measured from the top of the path
export function mmuFilamentTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const sensors = PRESENCE_SENSORS.filter((sensor) => boundsTip(status, sensor))

    let lower = 0
    for (const sensor of sensors) {
        if (status.sensors[sensor] === true) lower = Math.max(lower, places[sensor])
    }

    let upper = Infinity
    for (const sensor of sensors) {
        const clear = status.sensors[sensor] === false && clearBoundsTip(status, sensor)
        if (clear && places[sensor] > lower) upper = Math.min(upper, places[sensor] - places.clearance)
    }

    return Math.max(lower, Math.min(stateTip(status, places), upper))
}
