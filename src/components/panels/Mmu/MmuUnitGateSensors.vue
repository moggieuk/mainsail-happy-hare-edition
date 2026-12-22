<template>
    <div v-if="hasGateSensors" class="d-flex justify-center mmu-gate-sensors">
        <v-tooltip v-for="sensor in sensors" :key="sensor.name" top :open-delay="500">
            <template #activator="{ on, attrs }">
                <span class="mmu-gate-sensor" :class="sensor.classes" v-bind="attrs" v-on="on" />
            </template>
            <span>{{ sensor.name }}</span>
        </v-tooltip>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'

const GATE_SENSOR_PREFIXES = ['mmu_entry', 'mmu_exit']
const GATE_SENSOR_OBJECT = /^filament_switch_sensor mmu_(?:entry|exit)_\d+$/

@Component
export default class MmuUnitGateSensors extends Mixins(BaseMixin) {
    @Prop({ required: true }) readonly gateIndex!: number

    get hasGateSensors() {
        return Object.keys(this.$store.state.printer).some((key) => GATE_SENSOR_OBJECT.test(key))
    }

    get sensors() {
        return GATE_SENSOR_PREFIXES.flatMap((prefix) => {
            const name = `${prefix}_${this.gateIndex}`
            const sensor = this.$store.state.printer[`filament_switch_sensor ${name}`]
            if (!sensor) return []

            return [
                {
                    name,
                    classes: {
                        'sensor-triggered': sensor.enabled && sensor.filament_detected,
                        'sensor-disabled': !sensor.enabled,
                    },
                },
            ]
        })
    }
}
</script>

<style scoped>
.mmu-gate-sensors {
    gap: 4px;
    min-height: 8px;
    margin-top: 3px;
}

.mmu-gate-sensor {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    border: 1px solid #808080;
}

.mmu-gate-sensor.sensor-triggered {
    background-color: limegreen;
    border-color: limegreen;
}

.mmu-gate-sensor.sensor-disabled {
    border-style: dashed;
    opacity: 0.5;
}
</style>
