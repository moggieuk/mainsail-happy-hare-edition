<template>
    <g
        v-if="hasSyncFeedback"
        :class="{ 'buffer-disabled': syncFeedbackState === 'disabled' }"
        :transform="`translate(0, ${yPosition - BUFFER_Y})`">
        <title v-if="bufferTitle">{{ bufferTitle }}</title>
        <g :style="{ transform: `translate(232px, ${syncFeedbackPistonPos}px)`, transition: 'transform 250ms ease' }">
            <use xlink:href="#sync-feedback-buffer-piston" />
            <text v-if="hasFilamentProportionalSensor" x="-22" y="4" font-size="11px" text-anchor="end" class="outline">
                {{ syncFeedbackPistonText }}
            </text>
        </g>
        <use xlink:href="#sync-feedback-buffer-box" transform="translate(232, 212)" />
        <transition name="fade">
            <use
                v-if="bufferArrows === 'neutral'"
                key="neutral"
                xlink:href="#sync-feedback"
                transform="translate(296, 247.5) scale(1.0,-1.0) rotate(90)" />
            <g v-else-if="bufferArrows === 'tension'" key="tension">
                <use xlink:href="#sync-feedback" transform="translate(272, 199) scale(1.2)" />
                <use xlink:href="#sync-feedback" transform="translate(272, 271) scale(1.2,-1.2)" />
            </g>
            <g v-else-if="bufferArrows === 'compression'" key="compression">
                <use xlink:href="#sync-feedback" transform="translate(272, 235) scale(1.2)" />
                <use xlink:href="#sync-feedback" transform="translate(272, 235) scale(1.2,-1.2)" />
            </g>
        </transition>
        <transition name="fade">
            <text v-if="bufferLabel" :key="bufferLabel" x="298" y="240" :opacity="bufferLabel === 'inactive' ? 0.6 : 1">
                {{ bufferLabelText }}
            </text>
        </transition>
    </g>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin from '@/components/mixins/mmu'
import { mmuBufferArrows, mmuBufferLabel, mmuBufferPiston } from '@/plugins/mmuSyncFeedback'

// the buffer is drawn around this y, yPosition moves it from there
const BUFFER_Y = 235
const PISTON_TENSION_END = 222
const PISTON_TRAVEL = 24

@Component
export default class MmuFilamentStatusSyncFeedback extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ type: Number, default: BUFFER_Y }) readonly yPosition!: number

    BUFFER_Y = BUFFER_Y

    get syncFeedbackState() {
        return this.mmu?.sync_feedback_state ?? ''
    }

    get bufferArrows() {
        return mmuBufferArrows(this.getMmuSensor('filament_tension'), this.getMmuSensor('filament_compression'))
    }

    get bufferLabel() {
        return mmuBufferLabel(
            this.syncFeedbackState,
            this.getMmuSensor('filament_tension'),
            this.getMmuSensor('filament_compression')
        )
    }

    get bufferLabelText() {
        const keys: Record<string, string> = {
            tension: 'Tension',
            compression: 'Compression',
            neutral: 'Neutral',
            inactive: 'Inactive',
            disabled: 'Disabled',
        }

        return this.$t(`Panels.MmuPanel.FilamentStatus.${keys[this.bufferLabel]}`)
    }

    get bufferSettings(): Record<string, unknown> {
        const settings = this.$store.state.printer.configfile?.settings ?? {}

        return settings[`mmu_buffer ${this.mmuBufferName ?? ''}`.toLowerCase()] ?? {}
    }

    get syncFeedbackPistonPos(): number {
        const number = (value: unknown) => (typeof value === 'number' ? value : undefined)

        const fraction = mmuBufferPiston({
            modelled: this.mmu?.sync_feedback_bias_modelled,
            tension: this.getMmuSensor('filament_tension'),
            compression: this.getMmuSensor('filament_compression'),
            range: number(this.bufferSettings.buffer_range),
            maxRange: number(this.bufferSettings.buffer_maxrange),
        })

        return PISTON_TENSION_END + fraction * PISTON_TRAVEL
    }

    get syncFeedbackPistonText() {
        // || 0 turns a rounded -0 into 0
        return (
            Math.round((this.mmu?.sync_feedback_bias_raw ?? this.mmu?.sync_feedback_bias_modelled ?? 0) * 100) / 100 ||
            0
        ).toFixed(2)
    }

    get bufferTitle() {
        const model = this.mmu?.sync_feedback_bias_modelled
        if (!this.hasFilamentProportionalSensor || typeof model !== 'number') return ''

        return this.$t('Panels.MmuPanel.FilamentStatus.BufferModel', { value: model.toFixed(2) }).toString()
    }
}
</script>

<style scoped>
text {
    fill: currentColor;
}

text.outline {
    fill: var(--color-outline);
}

.buffer-disabled {
    opacity: 0.4;
}
</style>
