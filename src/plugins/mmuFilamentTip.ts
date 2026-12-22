import {
    FILAMENT_POS_END_BOWDEN,
    FILAMENT_POS_EXTRUDER_ENTRY,
    FILAMENT_POS_HOMED_ENTRY,
    FILAMENT_POS_HOMED_EXTRUDER,
    FILAMENT_POS_HOMED_GATE,
    FILAMENT_POS_HOMED_TS,
    FILAMENT_POS_IN_BOWDEN,
    FILAMENT_POS_IN_EXTRUDER,
    FILAMENT_POS_LOADED,
    FILAMENT_POS_START_BOWDEN,
    FILAMENT_POS_UNLOADED,
    GATE_EMPTY,
} from '@/components/mixins/mmu'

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
    gateStatus: number
    bowdenProgress: number
    homing: boolean
    noBowden: boolean
    gateHomingEndstop?: MmuTipSensor
    sensors: Partial<Record<MmuTipSensor, boolean | null>>
}

const PRESENCE_SENSORS: MmuTipSensor[] = ['entry', 'exit', 'sharedExit', 'extruder', 'toolhead']
const GATE_SENSORS = new Set<MmuTipSensor>(['entry', 'exit', 'sharedExit'])

const HOMING_SENSORS: Record<string, MmuTipSensor> = {
    mmu_entry: 'entry',
    mmu_exit: 'exit',
    mmu_shared_exit: 'sharedExit',
    encoder: 'encoder',
    extruder: 'extruder',
    toolhead: 'toolhead',
}

const STATE_PLACES: Partial<Record<number, keyof MmuTipPlaces>> = {
    [FILAMENT_POS_START_BOWDEN]: 'startBowden',
    [FILAMENT_POS_IN_BOWDEN]: 'midBowden',
    [FILAMENT_POS_END_BOWDEN]: 'endBowden',
    [FILAMENT_POS_HOMED_ENTRY]: 'extruder',
    [FILAMENT_POS_HOMED_EXTRUDER]: 'extruderEntrance',
    [FILAMENT_POS_EXTRUDER_ENTRY]: 'beforeToolhead',
    [FILAMENT_POS_HOMED_TS]: 'toolhead',
    [FILAMENT_POS_IN_EXTRUDER]: 'coolingTube',
    [FILAMENT_POS_LOADED]: 'nozzle',
}

export function homingSensor(endstop: string): MmuTipSensor | undefined {
    return HOMING_SENSORS[endstop.replace(/^.*:/, '').replace(/_\d+$/, '')]
}

export function isGateEmpty(status: MmuTipStatus) {
    return status.gateStatus === GATE_EMPTY && status.sensors.entry !== true && status.sensors.exit !== true
}

function gateHomingEndstop(status: MmuTipStatus) {
    if (status.noBowden && status.gateHomingEndstop === 'sharedExit') return 'extruder'

    return status.gateHomingEndstop
}

function stateTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const pos = status.filamentPos
    const endstop = gateHomingEndstop(status)
    const statePlace = STATE_PLACES[pos]

    if (status.bypass) {
        if (pos <= FILAMENT_POS_UNLOADED) return 0
        if (pos < FILAMENT_POS_HOMED_ENTRY) return places.extruder

        return statePlace ? places[statePlace] : 0
    }

    if (pos <= FILAMENT_POS_UNLOADED && isGateEmpty(status)) return 0

    if (pos === FILAMENT_POS_UNLOADED) {
        return (endstop ? places[endstop] : places.entry) - places.clearance
    }

    if (pos === FILAMENT_POS_HOMED_GATE) return endstop ? places[endstop] : places.afterGate

    if ([FILAMENT_POS_START_BOWDEN, FILAMENT_POS_IN_BOWDEN].includes(pos) && status.bowdenProgress >= 0) {
        const progress = Math.min(status.bowdenProgress, 100) / 100

        return places.startBowden + (places.endBowden - places.startBowden) * progress
    }

    return statePlace ? places[statePlace] : places.unknown
}

function boundsSensor(status: MmuTipStatus, sensor: MmuTipSensor) {
    if (status.bypass) return !GATE_SENSORS.has(sensor)

    return !(status.noBowden && sensor === 'sharedExit')
}

function clearSensorBounds(status: MmuTipStatus, sensor: MmuTipSensor) {
    if (sensor === 'entry') return status.filamentPos <= FILAMENT_POS_UNLOADED
    if (GATE_SENSORS.has(sensor)) return status.filamentPos <= FILAMENT_POS_HOMED_GATE

    return true
}

export function mmuFilamentTip(status: MmuTipStatus, places: MmuTipPlaces) {
    const tip = stateTip(status, places)
    if (status.homing) return tip

    let lower = -Infinity
    let upper = Infinity
    for (const sensor of PRESENCE_SENSORS.filter((name) => boundsSensor(status, name))) {
        const state = status.sensors[sensor]

        if (state === true) lower = Math.max(lower, places[sensor])
        if (state === false && clearSensorBounds(status, sensor)) {
            upper = Math.min(upper, places[sensor] - places.clearance)
        }
    }

    if (lower > upper) return tip

    return Math.max(0, Math.min(Math.max(tip, lower), upper))
}
