import { describe, expect, it } from 'vitest'
import {
    FILAMENT_POS_END_BOWDEN,
    FILAMENT_POS_HOMED_GATE,
    FILAMENT_POS_IN_BOWDEN,
    FILAMENT_POS_IN_EXTRUDER,
    FILAMENT_POS_LOADED,
    FILAMENT_POS_START_BOWDEN,
    FILAMENT_POS_UNKNOWN,
    FILAMENT_POS_UNLOADED,
    GATE_AVAILABLE,
    GATE_EMPTY,
} from '@/components/mixins/mmu'
import { homingSensor, mmuFilamentTip, type MmuTipPlaces, type MmuTipStatus } from '@/plugins/mmuFilamentTip'

const places: MmuTipPlaces = {
    unknown: 8,
    entry: 25,
    exit: 55,
    sharedExit: 85,
    afterGate: 100,
    encoder: 115,
    startBowden: 135,
    midBowden: 221,
    endBowden: 290,
    extruder: 295,
    extruderEntrance: 308,
    beforeToolhead: 315,
    toolhead: 325,
    coolingTube: 338,
    nozzle: 371,
    clearance: 5,
}

const tip = (status: Partial<MmuTipStatus>) =>
    mmuFilamentTip(
        {
            filamentPos: FILAMENT_POS_UNLOADED,
            bypass: false,
            gateStatus: GATE_AVAILABLE,
            bowdenProgress: -1,
            homing: false,
            noBowden: false,
            sensors: {},
            ...status,
        },
        places
    )

describe('mmuFilamentTip homing endstop', () => {
    it.each([
        ['exit', places.exit],
        ['sharedExit', places.sharedExit],
        ['encoder', places.encoder],
        ['extruder', places.extruder],
    ] as const)('puts a filament homed to %s at that sensor', (endstop, expected) => {
        expect(tip({ filamentPos: FILAMENT_POS_HOMED_GATE, gateHomingEndstop: endstop })).toBe(expected)
    })

    it('puts a filament homed to an unknown endstop after the gate', () => {
        expect(tip({ filamentPos: FILAMENT_POS_HOMED_GATE })).toBe(places.afterGate)
    })

    it('homes to the extruder, when the shared exit is the extruder sensor of a unit with no bowden', () => {
        expect(tip({ filamentPos: FILAMENT_POS_HOMED_GATE, gateHomingEndstop: 'sharedExit', noBowden: true })).toBe(
            places.extruder
        )
    })
})

describe('mmuFilamentTip parked filament', () => {
    it.each([
        ['exit', places.exit - places.clearance],
        ['sharedExit', places.sharedExit - places.clearance],
        ['encoder', places.encoder - places.clearance],
    ] as const)('parks just before the %s homing endstop', (endstop, expected) => {
        expect(tip({ gateHomingEndstop: endstop })).toBe(expected)
    })

    it('parks before the extruder on a unit with no bowden', () => {
        expect(tip({ gateHomingEndstop: 'sharedExit', noBowden: true })).toBe(places.extruder - places.clearance)
    })

    it('parks before a clear entry sensor', () => {
        expect(tip({ gateHomingEndstop: 'encoder', sensors: { entry: false } })).toBe(places.entry - places.clearance)
    })

    it('draws no filament for an empty gate', () => {
        expect(tip({ gateStatus: GATE_EMPTY, gateHomingEndstop: 'encoder' })).toBe(0)
        expect(tip({ gateStatus: GATE_EMPTY, filamentPos: FILAMENT_POS_UNKNOWN })).toBe(0)
    })

    it('trusts a triggered gate sensor over an empty gate map', () => {
        expect(tip({ gateStatus: GATE_EMPTY, gateHomingEndstop: 'encoder', sensors: { exit: true } })).toBe(
            places.encoder - places.clearance
        )
        expect(tip({ gateStatus: GATE_EMPTY, sensors: { entry: true } })).toBe(places.entry)
    })
})

describe('mmuFilamentTip sensors', () => {
    it('draws the tip at least at the furthest triggered sensor', () => {
        expect(tip({ filamentPos: FILAMENT_POS_UNKNOWN, sensors: { entry: true, exit: true } })).toBe(places.exit)
        expect(tip({ filamentPos: FILAMENT_POS_START_BOWDEN, sensors: { extruder: true } })).toBe(places.extruder)
    })

    it('draws the tip before the first clear sensor', () => {
        expect(
            tip({ filamentPos: FILAMENT_POS_HOMED_GATE, gateHomingEndstop: 'encoder', sensors: { sharedExit: false } })
        ).toBe(places.sharedExit - places.clearance)
        expect(tip({ filamentPos: FILAMENT_POS_IN_EXTRUDER, sensors: { toolhead: false } })).toBe(
            places.toolhead - places.clearance
        )
    })

    it('ignores clear gate sensors once the filament is past the gate', () => {
        expect(tip({ filamentPos: FILAMENT_POS_LOADED, sensors: { entry: false, exit: false } })).toBe(places.nozzle)
    })

    it('ignores disabled sensors', () => {
        expect(tip({ filamentPos: FILAMENT_POS_LOADED, sensors: { toolhead: null } })).toBe(places.nozzle)
    })

    it('keeps the state position, when the sensors disagree', () => {
        expect(tip({ filamentPos: FILAMENT_POS_END_BOWDEN, sensors: { toolhead: true, extruder: false } })).toBe(
            places.endBowden
        )
    })

    it('ignores the shared exit sensor on a unit with no bowden', () => {
        expect(tip({ gateHomingEndstop: 'sharedExit', noBowden: true, sensors: { sharedExit: false } })).toBe(
            places.extruder - places.clearance
        )
    })
})

describe('mmuFilamentTip motion', () => {
    it('follows bowden progress', () => {
        expect(tip({ filamentPos: FILAMENT_POS_IN_BOWDEN, bowdenProgress: 50 })).toBe(
            (places.startBowden + places.endBowden) / 2
        )
        expect(tip({ filamentPos: FILAMENT_POS_IN_BOWDEN })).toBe(places.midBowden)
    })

    it('holds the tip while homing, rather than snapping it to sensors', () => {
        expect(tip({ gateHomingEndstop: 'sharedExit', homing: true, sensors: { exit: true, sharedExit: true } })).toBe(
            places.sharedExit - places.clearance
        )
    })
})

describe('mmuFilamentTip bypass', () => {
    it('ignores the gate sensors', () => {
        expect(tip({ bypass: true, sensors: { entry: true, exit: true } })).toBe(0)
    })

    it('starts the tip at the extruder', () => {
        expect(tip({ bypass: true, filamentPos: FILAMENT_POS_END_BOWDEN })).toBe(places.extruder)
        expect(tip({ bypass: true, sensors: { extruder: true } })).toBe(places.extruder)
        expect(tip({ bypass: true, filamentPos: FILAMENT_POS_LOADED })).toBe(places.nozzle)
    })
})

describe('homingSensor', () => {
    it.each([
        ['unit0:mmu_shared_exit', 'sharedExit'],
        ['mmu_shared_exit', 'sharedExit'],
        ['mmu_exit_3', 'exit'],
        ['unit1:mmu_entry_7', 'entry'],
        ['enc0:encoder', 'encoder'],
        ['extruder', 'extruder'],
        ['toolhead', 'toolhead'],
        ['mmu_gear_touch', undefined],
    ])('reads %s as %s', (endstop, expected) => {
        expect(homingSensor(endstop)).toBe(expected)
    })
})
