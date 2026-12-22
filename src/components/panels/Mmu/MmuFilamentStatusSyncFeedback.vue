<template>
    <g v-if="hasSyncFeedback" :class="{ 'sync-feedback-disabled': syncFeedbackState === 'disabled' }">
        <use
            xlink:href="#sync-feedback-buffer-piston"
            :style="{
                transform: `translate(232px, ${syncFeedbackPistonPos}px)`,
                transition: 'transform 250ms ease',
            }" />
        <use xlink:href="#sync-feedback-buffer-box" transform="translate(232, 212)" />
        <transition name="fade">
            <g v-if="syncFeedbackState === 'neutral'" key="neutral">
                <text x="298" y="240">Neutral</text>
                <use xlink:href="#sync-feedback" transform="translate(296, 247.5) scale(1.0,-1.0) rotate(90)" />
            </g>
            <g v-else-if="syncFeedbackState === 'tension'" key="tension">
                <text x="298" y="240">Tension</text>
                <use xlink:href="#sync-feedback" transform="translate(272, 199) scale(1.2)" />
                <use xlink:href="#sync-feedback" transform="translate(272, 271) scale(1.2,-1.2)" />
            </g>
            <g v-else-if="syncFeedbackState === 'compressed'" key="compression">
                <text x="298" y="240">Compression</text>
                <use xlink:href="#sync-feedback" transform="translate(272, 235) scale(1.2)" />
                <use xlink:href="#sync-feedback" transform="translate(272, 235) scale(1.2,-1.2)" />
            </g>
        </transition>
    </g>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { FILAMENT_POS_EXTRUDER_ENTRY } from '@/components/mixins/mmu'
import { MmuSyncFeedbackBuffer, mmuSyncFeedbackPistonPosition } from '@/plugins/mmuSyncFeedback'

@Component
export default class MmuFilamentStatusSyncFeedback extends Mixins(BaseMixin, MmuMixin) {
    pistonPosition: number | null = null

    get bufferSettings(): Record<string, unknown> {
        const settings = this.$store.state.printer.configfile?.settings ?? {}
        const unitName = this.getMmuMachineUnit(this.mmuUnit)?.name
        const bufferName = unitName ? settings[`mmu_unit ${unitName}`.toLowerCase()]?.buffer : undefined

        return (bufferName && settings[`mmu_buffer ${bufferName}`.toLowerCase()]) || {}
    }

    get syncFeedbackBuffer(): MmuSyncFeedbackBuffer {
        const { buffer_range, buffer_maxrange, buffer_spring_state } = this.bufferSettings

        return {
            proportional: this.hasFilamentProportionalSensor,
            reading: this.syncFeedbackReading,
            tension: this.getMmuSensor('filament_tension'),
            compression: this.getMmuSensor('filament_compression'),
            gripped: this.mmuFilamentPos >= FILAMENT_POS_EXTRUDER_ENTRY,
            springState: typeof buffer_spring_state === 'string' ? buffer_spring_state : 'none',
            range: typeof buffer_range === 'number' ? buffer_range : 0,
            maxRange: typeof buffer_maxrange === 'number' ? buffer_maxrange : 0,
        }
    }

    get syncFeedbackPistonPos(): number {
        return (this.pistonPosition ?? 0) * 12 + 234
    }

    get syncFeedbackState() {
        return this.mmu?.sync_feedback_state ?? ''
    }

    @Watch('syncFeedbackBuffer', { immediate: true })
    syncFeedbackBufferChanged(buffer: MmuSyncFeedbackBuffer) {
        this.pistonPosition = mmuSyncFeedbackPistonPosition(buffer, this.pistonPosition)
    }
}
</script>

<style scoped>
text {
    fill: currentColor;
}

.sync-feedback-disabled {
    opacity: 0.4;
}
</style>
