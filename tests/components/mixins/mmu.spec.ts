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
import { spool } from '../../store/server/spoolman/fixtures'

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
            td: 1.5,
            td1Color: null,
            rfid: null,
            remainingWeight: -1,
            initialWeight: -1,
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
            td: null,
            td1Color: null,
            rfid: null,
            remainingWeight: -1,
            initialWeight: -1,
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
            td: null,
            td1Color: null,
            rfid: null,
            remainingWeight: -1,
            initialWeight: -1,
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

const createConfigMixin = (
    settings: Record<string, unknown>,
    mmu: Record<string, unknown> = {},
    mmuMachine: Record<string, unknown> = {}
) => {
    const mixin = new MmuMixin()

    Object.defineProperty(mixin, '$store', {
        value: { state: { printer: { mmu, mmu_machine: mmuMachine, configfile: { settings } } } },
    })

    return mixin
}

describe('MmuMixin config', () => {
    it('reads the v3 mmu section', () => {
        const mixin = createConfigMixin({ mmu: { gate_homing_endstop: 'mmu_gate', t_macro_color: 'gatemap' } })

        expect(mixin.configGateHomingEndstop).toBe('mmu_shared_exit')
        expect(mixin.mmuSettings.t_macro_color).toBe('gatemap')
    })

    it('reads the v4 machine and selected unit sections, with live changes', () => {
        const mixin = createConfigMixin(
            {
                mmu_parameters: { t_macro_color: 'slicer' },
                'mmu_unit_parameters box_a': { gate_homing_endstop: 'mmu_exit', extruder_force_homing: 0 },
                'mmu_unit_parameters box_b': { gate_homing_endstop: 'encoder', extruder_force_homing: 0 },
            },
            {
                unit: 1,
                config_changes: {
                    mmu_parameters: { t_macro_color: 'allgates' },
                    'mmu_unit_parameters box_b': { extruder_force_homing: 1 },
                },
            },
            { num_units: 2, unit_0: { name: 'Box_A' }, unit_1: { name: 'Box_B' } }
        )

        expect(mixin.configGateHomingEndstop).toBe('encoder')
        expect(mixin.mmuSettings.extruder_force_homing).toBe(1)
        expect(mixin.mmuSettings.t_macro_color).toBe('allgates')
    })

    it('uses the first unit, when no gate is selected', () => {
        const mixin = createConfigMixin(
            { 'mmu_unit_parameters box_a': { gate_homing_endstop: 'mmu_exit' } },
            { unit: -1 },
            { num_units: 1, unit_0: { name: 'Box_A' } }
        )

        expect(mixin.configGateHomingEndstop).toBe('mmu_exit')
    })
})

describe('MmuMixin selector', () => {
    it('reads servo and grip from the v4 selector status', () => {
        const mixin = createMixin({ selector: { servo: 'Down', grip: 'Gripped' } })

        expect(mixin.mmuServo).toBe('Down')
        expect(mixin.mmuGrip).toBe('Gripped')
    })

    it('falls back to the v3 servo and grip', () => {
        const mixin = createMixin({ servo: 'Up', grip: 'Released' })

        expect(mixin.mmuServo).toBe('Up')
        expect(mixin.mmuGrip).toBe('Released')
    })

    it('returns Unknown for a selector without servo or grip', () => {
        const mixin = createMixin({ selector: {} })

        expect(mixin.mmuServo).toBe('Unknown')
        expect(mixin.mmuGrip).toBe('Unknown')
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

describe('MmuMixin encoder', () => {
    it('has no encoder when Happy Hare v4 reports the encoder as null', () => {
        expect(createMixin({ encoder: null }).hasMmuEncoder).toBe(false)
    })

    it('has no encoder when the encoder is absent', () => {
        expect(createMixin({}).hasMmuEncoder).toBe(false)
    })

    it('has an encoder when the encoder status is reported', () => {
        const encoder = { enabled: false, encoder_pos: 0, flow_rate: 100, detection_mode: 2 }

        expect(createMixin({ encoder }).hasMmuEncoder).toBe(true)
    })
})

describe('MmuMixin sync feedback', () => {
    const sensors = { filament_tension: false, filament_compression: false }

    it.each([
        ['a Happy Hare v4 unit with a buffer', { sync_feedback_state: 'neutral', sensors }, true],
        ['a Happy Hare v4 unit without a buffer', { sync_feedback_state: null, sensors }, false],
        ['Happy Hare v3 with buffer sensors', { sync_feedback_state: 'disabled', sensors }, true],
        ['Happy Hare v3 without buffer sensors', { sync_feedback_state: 'disabled', sensors: {} }, false],
    ])('detects the buffer of %s', (_, mmu, expected) => {
        expect(createMixin(mmu).hasSyncFeedback).toBe(expected)
    })
})

const v4Gates = {
    ...gates,
    gate_vendor: ['Polymaker', ''],
    gate_td: [1.8, null],
    gate_td1_color: ['ff8800', ''],
    gate_spool_rfid: ['04a1b2c3', ''],
    gate_remaining_weight: [650, -1],
    gate_initial_weight: [1000, -1],
}

describe('MmuMixin v4 gate metadata', () => {
    it('reads vendor, TD, measured color, RFID and weights from the v4 gate map', () => {
        const mixin = createMixin({ ...v4Gates, gate: 0 })

        expect(mixin.getMmuGateFilament(0)).toMatchObject({
            vendor: 'Polymaker',
            td: 1.8,
            td1Color: 'ff8800',
            rfid: '04a1b2c3',
            remainingWeight: 650,
            initialWeight: 1000,
        })
        expect(mixin.getMmuGateFilament(1)).toMatchObject({
            vendor: null,
            td: null,
            td1Color: null,
            rfid: null,
            remainingWeight: -1,
            initialWeight: -1,
        })
    })
})

describe('MmuMixin gate weight', () => {
    it('prefers the Spoolman spool', () => {
        const mixin = createMixin({ ...v4Gates, gate: 0 })
        const spoolmanSpool = spool(5, { remaining_weight: 200, initial_weight: 750 })

        expect(mixin.getMmuGateWeight(0, spoolmanSpool)).toEqual({ remaining: 200, total: 750 })
    })

    it('falls back to the Happy Hare weights without a Spoolman spool', () => {
        const mixin = createMixin({ ...v4Gates, gate: 0 })

        expect(mixin.getMmuGateWeight(0, null)).toEqual({ remaining: 650, total: 1000 })
    })

    it('returns null for unknown weights and on Happy Hare v3', () => {
        expect(createMixin({ ...v4Gates, gate: 0 }).getMmuGateWeight(1, null)).toBeNull()
        expect(createMixin({ ...gates, gate: 0 }).getMmuGateWeight(0, null)).toBeNull()
    })
})

describe('MmuMixin drive sync', () => {
    it('treats gear and extruder as synced in both synced drive modes', () => {
        expect(createMixin({ sync_mode: 1, sync_drive: false }).mmuDrivesSynced).toBe(true)
        expect(createMixin({ sync_mode: 3, sync_drive: true }).mmuDrivesSynced).toBe(true)
    })

    it('treats gear only and extruder only as not synced', () => {
        expect(createMixin({ sync_mode: 0, sync_drive: false }).mmuDrivesSynced).toBe(false)
        expect(createMixin({ sync_mode: 2, sync_drive: false }).mmuDrivesSynced).toBe(false)
    })

    it('falls back to sync_drive without sync_mode', () => {
        expect(createMixin({ sync_drive: true }).mmuDrivesSynced).toBe(true)
        expect(createMixin({ sync_drive: false }).mmuDrivesSynced).toBe(false)
    })
})

describe('MmuMixin pause', () => {
    it('reads the reason and hint of a pause', () => {
        const mixin = createMixin({ reason_for_pause: 'Clog detected', pause_hint: 'Check the extruder' })

        expect(mixin.mmuReasonForPause).toBe('Clog detected')
        expect(mixin.mmuPauseHint).toBe('Check the extruder')
    })

    it('has no hint without pause_hint', () => {
        expect(createMixin({ reason_for_pause: 'Clog detected' }).mmuPauseHint).toBe('')
    })
})
