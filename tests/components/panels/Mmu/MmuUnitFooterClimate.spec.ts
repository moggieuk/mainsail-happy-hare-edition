import { describe, expect, it } from 'vitest'
import MmuUnitFooterClimate from '@/components/panels/Mmu/MmuUnitFooterClimate.vue'

// the build type check resolves .vue files with a generic shim, so the used members are typed here
interface FooterClimateInstance {
    unitHeaterTemp: string | undefined
    unitFanRunning: boolean
    unitReport: string[]
    showTooltip: boolean
}

const unit = { name: 'unit0', num_gates: 4, first_gate: 0, filament_heater: 'heater_generic mmu_heater' }

const createFooter = (printer: Record<string, unknown>, mmuMachineUnit: Record<string, unknown> = unit) => {
    const footer = new MmuUnitFooterClimate({ propsData: { mmuMachineUnit, unitIndex: 0 } })

    Object.defineProperty(footer, '$store', { value: { state: { printer } } })
    Object.defineProperty(footer, '$t', {
        value: (key: string, values: Record<string, string> = {}) => `${key} ${JSON.stringify(values)}`,
    })

    return footer as unknown as FooterClimateInstance
}

describe('MmuUnitFooterClimate', () => {
    it('shows the drying cycle of the unit', () => {
        const footer = createFooter({
            mmu: {
                drying_state: ['active', 'active', '', ''],
                drying: [{ temp: 55, time: 240, humidity_target: 15 }],
            },
            'heater_generic mmu_heater': { target: 45 },
        })

        expect(footer.unitHeaterTemp).toBe('55°C')
        expect(footer.unitReport).toEqual([
            'Panels.MmuPanel.DryingCycle {"temp":"55°C","time":"4h"}',
            'Panels.MmuPanel.DryingHumidityTarget {"humidity":"15%"}',
        ])
        expect(footer.showTooltip).toBe(true)
    })

    it('shows the heater target without a drying cycle', () => {
        const footer = createFooter({
            mmu: { drying_state: ['', '', '', ''], drying: [null] },
            'heater_generic mmu_heater': { target: 45 },
        })

        expect(footer.unitHeaterTemp).toBe('45°C')
        expect(footer.unitReport).toEqual([])
        expect(footer.showTooltip).toBe(false)
    })

    it('shows the fastest running fan of the unit', () => {
        const footer = createFooter(
            {
                mmu: { drying_state: ['', ''] },
                'fan_generic fan0': { speed: 0.4 },
                'fan_generic fan1': { speed: 0.8 },
            },
            { ...unit, num_gates: 2, fans: ['fan_generic fan0', 'fan_generic fan1'] }
        )

        expect(footer.unitFanRunning).toBe(true)
        expect(footer.unitReport).toEqual(['Panels.MmuPanel.FanSpeed {"speed":"80%"}'])
    })

    it('hides the fan when it is stopped', () => {
        const footer = createFooter(
            { mmu: { drying_state: ['', ''] }, 'fan_generic fan0': { speed: 0 } },
            { ...unit, fan: 'fan_generic fan0' }
        )

        expect(footer.unitFanRunning).toBe(false)
    })
})
