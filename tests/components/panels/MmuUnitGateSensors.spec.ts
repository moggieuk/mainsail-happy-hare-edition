// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import MmuUnitGateSensors from '@/components/panels/Mmu/MmuUnitGateSensors.vue'

interface GateSensorsInstance {
    hasGateSensors: boolean
    sensors: { name: string; classes: Record<string, boolean> }[]
    $destroy(): void
}

const createSensors = (gateIndex: number, printer: Record<string, unknown>) => {
    const component = new MmuUnitGateSensors({ propsData: { gateIndex } }) as unknown as GateSensorsInstance
    Object.defineProperty(component, '$store', { value: { state: { printer } } })

    return component
}

describe('MmuUnitGateSensors', () => {
    it("reads the gate's own entry and exit sensors", () => {
        const component = createSensors(5, {
            'filament_switch_sensor mmu_entry_5': { filament_detected: true, enabled: true },
            'filament_switch_sensor mmu_exit_5': { filament_detected: false, enabled: true },
            'filament_switch_sensor mmu_entry_4': { filament_detected: true, enabled: true },
        })

        expect(component.sensors).toEqual([
            { name: 'mmu_entry_5', classes: { 'sensor-triggered': true, 'sensor-disabled': false } },
            { name: 'mmu_exit_5', classes: { 'sensor-triggered': false, 'sensor-disabled': false } },
        ])
        component.$destroy()
    })

    it('shows a disabled sensor as disabled, not triggered', () => {
        const component = createSensors(0, {
            'filament_switch_sensor mmu_exit_0': { filament_detected: true, enabled: false },
        })

        expect(component.sensors).toEqual([
            { name: 'mmu_exit_0', classes: { 'sensor-triggered': false, 'sensor-disabled': true } },
        ])
        component.$destroy()
    })

    it('shows nothing without per-gate sensors', () => {
        const component = createSensors(0, { mmu: { sensors: { mmu_pre_gate: true } } })

        expect(component.hasGateSensors).toBe(false)
        expect(component.sensors).toEqual([])
        component.$destroy()
    })

    it('keeps the row on a gate without sensors, when other gates have them', () => {
        const component = createSensors(-2, {
            'filament_switch_sensor mmu_entry_0': { filament_detected: true, enabled: true },
            'filament_switch_sensor unit0:mmu_shared_exit': { filament_detected: true, enabled: true },
        })

        expect(component.hasGateSensors).toBe(true)
        expect(component.sensors).toEqual([])
        component.$destroy()
    })
})
