import { describe, expect, it } from 'vitest'
import MmuMixin, {
    FILAMENT_POS_LOADED,
    FILAMENT_POS_UNLOADED,
    GATE_AVAILABLE,
    GATE_EMPTY,
    SENSOR_ENTRY,
    SENSOR_EXIT,
    SENSOR_SHARED_EXIT,
    TOOL_GATE_BYPASS,
} from '@/components/mixins/mmu'

const spools = [{ id: 5, filament: { color_hex: '0000FF' } }]

const createMixin = (mmu: Record<string, unknown>, mmuSettings: Record<string, unknown> = {}) => {
    const mixin = new MmuMixin()

    Object.defineProperty(mixin, '$store', {
        value: {
            state: { printer: { mmu, configfile: { settings: { mmu: mmuSettings } } } },
            getters: {
                'server/spoolman/getSpool': (id: number) => spools.find((spool) => spool.id === id) ?? null,
            },
        },
    })

    return mixin
}

const gates = {
    gate_status: [1, 0],
    gate_filament_name: ['PLA Basic', ''],
    gate_material: ['PLA', ''],
    gate_color: ['FF0000', ''],
    gate_temperature: [210, 0],
    gate_spool_id: [5, -1],
}

const activeFilament = {
    filament_name: 'PETG HF',
    material: 'PETG',
    vendor: 'Bambu',
    color: '00FF00',
    spool_id: 12,
    temperature: 240,
    td: 1.5,
}

describe('MmuMixin bypass', () => {
    it('reads the bypass metadata from active_filament, when the bypass is selected', () => {
        const mixin = createMixin({
            ...gates,
            gate: TOOL_GATE_BYPASS,
            filament_pos: FILAMENT_POS_LOADED,
            active_filament: activeFilament,
        })

        expect(mixin.getMmuGateFilament(TOOL_GATE_BYPASS)).toEqual({
            name: 'PETG HF',
            material: 'PETG',
            vendor: 'Bambu',
            color: '00FF00',
            spoolId: 12,
            temperature: 240,
        })
        expect(mixin.getMmuGateStatus(TOOL_GATE_BYPASS)).toBe(GATE_AVAILABLE)
    })

    it('ignores active_filament for the bypass, when a regular gate is selected', () => {
        const mixin = createMixin({
            ...gates,
            gate: 0,
            filament_pos: FILAMENT_POS_LOADED,
            active_filament: activeFilament,
        })

        expect(mixin.getMmuGateFilament(TOOL_GATE_BYPASS)).toEqual({
            name: null,
            material: null,
            vendor: null,
            color: null,
            spoolId: -1,
            temperature: -1,
        })
        expect(mixin.getMmuGateStatus(TOOL_GATE_BYPASS)).toBe(GATE_EMPTY)
    })

    it('keeps the metadata of a selected but unloaded bypass', () => {
        const mixin = createMixin({
            ...gates,
            gate: TOOL_GATE_BYPASS,
            filament_pos: FILAMENT_POS_UNLOADED,
            active_filament: activeFilament,
        })

        expect(mixin.getMmuGateFilament(TOOL_GATE_BYPASS).name).toBe('PETG HF')
        expect(mixin.getMmuGateStatus(TOOL_GATE_BYPASS)).toBe(GATE_EMPTY)
    })

    it('tolerates empty and partial active_filament objects', () => {
        const empty = createMixin({ gate: TOOL_GATE_BYPASS, filament_pos: FILAMENT_POS_LOADED, active_filament: {} })
        expect(empty.getMmuGateFilament(TOOL_GATE_BYPASS).spoolId).toBe(-1)
        expect(empty.getMmuGateStatus(TOOL_GATE_BYPASS)).toBe(GATE_AVAILABLE)

        const partial = createMixin({ gate: TOOL_GATE_BYPASS, active_filament: { spool_id: 7, td: null } })
        expect(partial.getMmuGateFilament(TOOL_GATE_BYPASS)).toMatchObject({ name: null, color: null, spoolId: 7 })
    })

    it('still reads regular gates from the gate arrays', () => {
        const mixin = createMixin({ ...gates, gate: TOOL_GATE_BYPASS, active_filament: activeFilament })

        expect(mixin.getMmuGateFilament(0)).toEqual({
            name: 'PLA Basic',
            material: 'PLA',
            vendor: null,
            color: 'FF0000',
            spoolId: 5,
            temperature: 210,
        })
        expect(mixin.getMmuGateFilament(1).spoolId).toBe(-1)
        expect(mixin.getMmuGateStatus(1)).toBe(GATE_EMPTY)
    })
})

describe('MmuMixin gate color', () => {
    it('prefers the Happy Hare color', () => {
        const mixin = createMixin({ ...gates, gate: 0 })

        expect(mixin.getMmuGateColor(0)).toBe('FF0000')
    })

    it('falls back to the color of the assigned Spoolman spool for regular gates and the bypass', () => {
        const gate = createMixin({ ...gates, gate_color: ['', ''], gate: 0 })
        expect(gate.getMmuGateColor(0)).toBe('0000FF')
        expect(gate.getMmuGateColor(1)).toBeNull()

        const bypass = createMixin({ gate: TOOL_GATE_BYPASS, active_filament: { spool_id: 5, td: null } })
        expect(bypass.getMmuGateColor(TOOL_GATE_BYPASS)).toBe('0000FF')
    })

    it('returns null, when the Spoolman spool is not available', () => {
        const mixin = createMixin({ gate: TOOL_GATE_BYPASS, active_filament: { spool_id: 99 } })

        expect(mixin.getMmuGateColor(TOOL_GATE_BYPASS)).toBeNull()
    })
})

describe('MmuMixin bypass identity', () => {
    it('has no identity without metadata or with a measurement only', () => {
        expect(createMixin({ gate: TOOL_GATE_BYPASS }).hasMmuBypassFilamentIdentity).toBe(false)
        expect(createMixin({ gate: TOOL_GATE_BYPASS, active_filament: {} }).hasMmuBypassFilamentIdentity).toBe(false)
        expect(createMixin({ gate: TOOL_GATE_BYPASS, active_filament: { td: 1.2 } }).hasMmuBypassFilamentIdentity).toBe(
            false
        )
    })

    it('has an identity with a spool ID or filament attributes', () => {
        expect(
            createMixin({ gate: TOOL_GATE_BYPASS, active_filament: { spool_id: 3, td: null } })
                .hasMmuBypassFilamentIdentity
        ).toBe(true)
        expect(
            createMixin({ gate: TOOL_GATE_BYPASS, active_filament: { material: 'PLA' } }).hasMmuBypassFilamentIdentity
        ).toBe(true)
    })

    it('ignores active_filament, when a regular gate is selected', () => {
        expect(createMixin({ gate: 0, active_filament: activeFilament }).hasMmuBypassFilamentIdentity).toBe(false)
    })
})

describe('MmuMixin sensor names', () => {
    it('reads the Happy Hare v4 gate sensors', () => {
        const mixin = createMixin({ sensors: { mmu_entry: true, mmu_exit: false, mmu_shared_exit: null } })

        expect(mixin.hasMmuSensor(SENSOR_ENTRY)).toBe(true)
        expect(mixin.getMmuSensor(SENSOR_ENTRY)).toBe(true)
        expect(mixin.getMmuSensor(SENSOR_EXIT)).toBe(false)
        expect(mixin.hasMmuSensor(SENSOR_SHARED_EXIT)).toBe(true)
        expect(mixin.getMmuSensor(SENSOR_SHARED_EXIT)).toBeNull()
    })

    it('falls back to the Happy Hare v3 gate sensors', () => {
        const mixin = createMixin({ sensors: { mmu_pre_gate: true, mmu_gear: false, mmu_gate: null } })

        expect(mixin.hasMmuSensor(SENSOR_ENTRY)).toBe(true)
        expect(mixin.getMmuSensor(SENSOR_ENTRY)).toBe(true)
        expect(mixin.getMmuSensor(SENSOR_EXIT)).toBe(false)
        expect(mixin.hasMmuSensor(SENSOR_SHARED_EXIT)).toBe(true)
        expect(mixin.getMmuSensor(SENSOR_SHARED_EXIT)).toBeNull()
    })

    it('prefers the v4 name, when both are present', () => {
        const mixin = createMixin({ sensors: { mmu_entry: true, mmu_pre_gate: false } })

        expect(mixin.getMmuSensor(SENSOR_ENTRY)).toBe(true)
    })

    it('has no gate sensor, when neither name is present', () => {
        const mixin = createMixin({ sensors: { extruder: true } })

        expect(mixin.hasMmuSensor(SENSOR_EXIT)).toBe(false)
        expect(mixin.getMmuSensor(SENSOR_EXIT)).toBeUndefined()
        expect(createMixin({}).hasMmuSensor(SENSOR_EXIT)).toBe(false)
    })

    it.each([
        ['mmu_gate', SENSOR_SHARED_EXIT],
        ['mmu_gear', SENSOR_EXIT],
        ['mmu_shared_exit', SENSOR_SHARED_EXIT],
        ['mmu_exit', SENSOR_EXIT],
        ['encoder', 'encoder'],
        ['extruder', 'extruder'],
    ])('reads gate_homing_endstop %s as %s', (endstop, expected) => {
        expect(createMixin({}, { gate_homing_endstop: endstop }).configGateHomingEndstop).toBe(expected)
    })
})
