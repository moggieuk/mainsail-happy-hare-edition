// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import MmuUnitGateMenu from '@/components/panels/Mmu/MmuUnitGateMenu.vue'
import type { MmuUnitGateContextMenuItem } from '@/components/mixins/mmu'
import { FILAMENT_POS_LOADED, FILAMENT_POS_UNLOADED, GATE_EMPTY, TOOL_GATE_BYPASS } from '@/components/mixins/mmu'

// the build type check resolves .vue files with a generic shim, so the used members are typed here
interface MenuInstance {
    contextMenuItems: MmuUnitGateContextMenuItem[]
    td1MenuItems: MmuUnitGateContextMenuItem[]
}

const unit = (overrides: Record<string, unknown> = {}) => ({
    name: 'unit0',
    first_gate: 0,
    num_gates: 4,
    can_crossload: false,
    ...overrides,
})

const createMenu = (
    gateIndex: number,
    mmu: Record<string, unknown> = {},
    mmuMachineUnit: Record<string, unknown> = unit()
): MenuInstance => {
    const state = {
        gate: 0,
        filament_pos: FILAMENT_POS_UNLOADED,
        gate_status: [1, 1, 1, 1],
        ...mmu,
    }
    const menu = new MmuUnitGateMenu({
        propsData: { gateIndex, mmuMachineUnit, selectedGate: state.gate, menuX: 0, menuY: 0 },
    })
    Object.defineProperty(menu, '$store', {
        value: {
            state: {
                printer: { mmu: state, print_stats: { state: 'standby' }, idle_timeout: { state: 'Idle' } },
                socket: { loadings: [] },
            },
            getters: { 'socket/getConnectionId': 1 },
        },
    })
    Object.defineProperty(menu, '$t', { value: (key: string) => key.split('.').pop() })
    Object.defineProperty(menu, 'canSend', { value: true })

    return menu as unknown as MenuInstance
}

const labels = (items: MmuUnitGateContextMenuItem[]) => items.map((item) => item.label)

const enabled = (items: MmuUnitGateContextMenuItem[]) =>
    items.filter((item) => typeof item.disabled === 'function' && !item.disabled(0)).map((item) => item.label)

const command = (items: MmuUnitGateContextMenuItem[], label: string) => {
    const action = items.find((item) => item.label === label)?.action
    return action?.kind === 'gcode' ? action.command : undefined
}

describe('MmuUnitGateMenu', () => {
    it('offers load, unload and check gate, and sends each command for its gate', () => {
        const items = createMenu(2).contextMenuItems

        expect(labels(items)).toEqual([
            'ButtonSelect',
            'EditGateMap',
            'ButtonPreload',
            'ButtonLoad',
            'ButtonUnload',
            'ButtonEject',
            'ButtonChangeTool',
            'ButtonCheckGate',
        ])
        expect(command(items, 'ButtonPreload')).toBe('MMU_PRELOAD GATE=2')
        expect(command(items, 'ButtonCheckGate')).toBe('MMU_CHECK_GATE GATE=2')
        expect(command(items, 'ButtonLoad')).toBe('MMU_LOAD')
        expect(command(items, 'ButtonUnload')).toBe('MMU_UNLOAD')
    })

    it('loads the selected gate when unloaded and unloads it otherwise', () => {
        expect(enabled(createMenu(0).contextMenuItems)).toEqual([
            'EditGateMap',
            'ButtonPreload',
            'ButtonLoad',
            'ButtonEject',
            'ButtonCheckGate',
        ])
        expect(enabled(createMenu(0, { filament_pos: FILAMENT_POS_LOADED }).contextMenuItems)).toEqual([
            'EditGateMap',
            'ButtonUnload',
            'ButtonEject',
            'ButtonCheckGate',
        ])
        expect(enabled(createMenu(2).contextMenuItems)).toEqual([
            'ButtonSelect',
            'EditGateMap',
            'ButtonChangeTool',
            'ButtonCheckGate',
        ])
    })

    it('offers the bypass select, load and unload', () => {
        const items = createMenu(TOOL_GATE_BYPASS, { gate: TOOL_GATE_BYPASS }, unit({ has_bypass: true }))

        expect(labels(items.contextMenuItems)).toEqual(['ButtonSelect', 'ButtonLoadExt', 'ButtonUnloadExt'])
        expect(enabled(items.contextMenuItems)).toEqual(['ButtonLoadExt'])
        expect(items.td1MenuItems).toEqual([])
    })

    describe('NFC scan', () => {
        const nfcUnit = (overrides: Record<string, unknown> = {}) =>
            unit({ nfc_readers: ['nfc0', 'nfc1', '', 'nfc3'], ...overrides })

        it('is offered only for a gate with its own reader', () => {
            const items = createMenu(1, {}, nfcUnit()).contextMenuItems

            expect(command(items, 'ButtonScanNfc')).toBe('MMU_NFC_SCAN GATE=1')
            expect(labels(createMenu(2, {}, nfcUnit()).contextMenuItems)).not.toContain('ButtonScanNfc')
            expect(labels(createMenu(1).contextMenuItems)).not.toContain('ButtonScanNfc')
        })

        it('needs an enabled reader and a gate with filament', () => {
            expect(enabled(createMenu(1, {}, nfcUnit()).contextMenuItems)).toContain('ButtonScanNfc')
            expect(
                enabled(createMenu(1, { gate_status: [1, GATE_EMPTY, 1, 1] }, nfcUnit()).contextMenuItems)
            ).not.toContain('ButtonScanNfc')
            expect(
                enabled(
                    createMenu(1, { nfc: [{ unit: 'unit0', gates: { 1: { enabled: false } } }] }, nfcUnit())
                        .contextMenuItems
                )
            ).not.toContain('ButtonScanNfc')
        })

        it('needs the filament of another gate out of the way, unless the unit can crossload', () => {
            const loaded = { filament_pos: FILAMENT_POS_LOADED }

            expect(enabled(createMenu(0, loaded, nfcUnit()).contextMenuItems)).not.toContain('ButtonScanNfc')
            expect(enabled(createMenu(1, loaded, nfcUnit()).contextMenuItems)).not.toContain('ButtonScanNfc')
            expect(enabled(createMenu(1, loaded, nfcUnit({ can_crossload: true })).contextMenuItems)).toContain(
                'ButtonScanNfc'
            )
            expect(
                enabled(
                    createMenu(5, { ...loaded, gate_status: [1, 1, 1, 1, 1, 1] }, nfcUnit({ first_gate: 4 }))
                        .contextMenuItems
                )
            ).toContain('ButtonScanNfc')
        })
    })

    describe('TD-1', () => {
        const td1 = ['auto', 'enabled', '', 'disabled']

        it('is offered only for a gate with a scanner in its path', () => {
            expect(createMenu(2, { td1 }).td1MenuItems).toEqual([])
            expect(createMenu(1).td1MenuItems).toEqual([])
        })

        it('measures by moving the filament past the scanner, unless the gate is loaded', () => {
            const items = createMenu(1, { td1 }).td1MenuItems

            expect(labels(items)).toEqual(['Td1MeasureMovesFilament', 'Td1ApplyColor', 'Td1AutoOn', 'Td1Disable'])
            expect(command(items, 'Td1MeasureMovesFilament')).toBe('MMU_CHECK_GATE GATE=1 TD1_UPDATE=1')
            expect(command(items, 'Td1AutoOn')).toBe('MMU_TD1 GATE=1 AUTO=1')
            expect(command(items, 'Td1Disable')).toBe('MMU_TD1 GATE=1 ENABLE=0')

            const loaded = createMenu(0, { td1, filament_pos: FILAMENT_POS_LOADED }).td1MenuItems
            expect(command(loaded, 'Td1Measure')).toBe('MMU_TD1 GATE=0 REGISTER=1')
            expect(command(loaded, 'Td1AutoOff')).toBe('MMU_TD1 GATE=0 AUTO=0')
        })

        it('cannot move the filament of a gate while another is loaded on a unit without crossload', () => {
            const loaded = { td1, filament_pos: FILAMENT_POS_LOADED }

            expect(enabled(createMenu(1, loaded).td1MenuItems)).not.toContain('Td1MeasureMovesFilament')
            expect(enabled(createMenu(1, loaded, unit({ can_crossload: true })).td1MenuItems)).toContain(
                'Td1MeasureMovesFilament'
            )
        })

        it('applies the measured color only once there is one', () => {
            expect(enabled(createMenu(1, { td1 }).td1MenuItems)).not.toContain('Td1ApplyColor')

            const items = createMenu(1, { td1, gate_td1_color: ['', 'FF0000', '', ''] }).td1MenuItems
            expect(enabled(items)).toContain('Td1ApplyColor')
            expect(command(items, 'Td1ApplyColor')).toBe('MMU_TD1 GATE=1 SET_COLOR=1')
        })

        it('only offers to enable a disabled scanner', () => {
            const items = createMenu(3, { td1 }).td1MenuItems

            expect(labels(items)).toEqual(['Td1Enable'])
            expect(command(items, 'Td1Enable')).toBe('MMU_TD1 GATE=3 ENABLE=1')
        })
    })
})
