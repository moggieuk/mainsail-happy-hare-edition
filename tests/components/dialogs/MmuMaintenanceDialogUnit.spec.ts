// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import Vue from 'vue'
import Vuex, { Store } from 'vuex'
import MmuMaintenanceDialogUnit from '@/components/dialogs/MmuMaintenanceDialogUnit.vue'

vi.mock('@/plugins/i18n', () => ({ default: {} }))
vi.mock('@/plugins/router', () => ({ default: {} }))
Vue.use(Vuex)

// the build type check resolves .vue files with a generic shim, so the used members are typed here
interface MmuMaintenanceDialogUnitInstance {
    name: string
    hasSelectorServo: boolean
    isRotaryOrServoSelector: boolean
    isSelectorUnit: boolean
    servo: string
    grip: string
    $destroy(): void
}

const createUnit = (unitIndex: number, printer: Record<string, unknown>) => {
    const store = new Store({ modules: { printer: { namespaced: true, state: printer } } })
    return new MmuMaintenanceDialogUnit({
        store,
        propsData: { unitIndex },
    }) as unknown as MmuMaintenanceDialogUnitInstance
}

const machine = (...selectorTypes: string[]) => ({
    num_units: selectorTypes.length,
    ...Object.fromEntries(selectorTypes.map((selector_type, i) => [`unit_${i}`, { name: `unit${i}`, selector_type }])),
})

describe('MmuMaintenanceDialogUnit', () => {
    it('reads the name and selector type of its own unit', () => {
        const unit = createUnit(1, {
            mmu: { unit: 0, selector: {} },
            mmu_machine: machine('RotarySelector', 'ServoSelector'),
        })

        expect(unit.name).toBe('MMU #2 - unit1')
        expect(unit.isRotaryOrServoSelector).toBe(true)
        unit.$destroy()
    })

    it('shows the servo for the v4 servo selectors and the v3 LinearSelector only', () => {
        const v4 = { mmu: { unit: 0, selector: {} } }
        expect(createUnit(0, { ...v4, mmu_machine: machine('LinearServoSelector') }).hasSelectorServo).toBe(true)
        expect(createUnit(0, { ...v4, mmu_machine: machine('LinearMultiGearServoSelector') }).hasSelectorServo).toBe(
            true
        )
        expect(createUnit(0, { ...v4, mmu_machine: machine('LinearSelector') }).hasSelectorServo).toBe(false)

        const v3 = { mmu: { unit: 0, servo: 'Up' }, mmu_machine: machine('LinearSelector') }
        expect(createUnit(0, v3).hasSelectorServo).toBe(true)
    })

    it('shows the selector state on the active unit only', () => {
        const printer = {
            mmu: { unit: 1, selector: { servo: 'Down', grip: 'Gripped' } },
            mmu_machine: machine('LinearServoSelector', 'LinearServoSelector'),
        }
        const inactive = createUnit(0, printer)
        const active = createUnit(1, printer)

        expect(inactive.isSelectorUnit).toBe(false)
        expect(inactive.servo).toBe('Unknown')
        expect(inactive.grip).toBe('Unknown')
        expect(active.servo).toBe('Down')
        expect(active.grip).toBe('Gripped')
    })

    it('shows the selector state of a single unit, when no unit is selected', () => {
        const unit = createUnit(0, { mmu: { unit: -1, servo: 'Move' }, mmu_machine: machine('LinearSelector') })

        expect(unit.servo).toBe('Move')
    })
})
