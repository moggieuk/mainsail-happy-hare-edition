<template>
    <g>
        <circle v-if="homingTo" cx="258" cy="140" r="12" class="sensor-homing" />
        <g :class="{ 'encoder-reset': canReset }" @click="resetEncoder">
            <title v-if="markerTitle">{{ markerTitle }}</title>
            <circle cx="258" cy="140" r="8" stroke-width="1" :class="encoderClass" />
            <path d="M257 135 L261 140 L257 145" stroke-width="2" fill="none" />
        </g>
        <text x="278" y="145" :class="textClass">{{ $t('Panels.MmuPanel.Encoder') }}</text>
        <text x="345" y="145" :class="textClass" font-size="11px">{{ encoderPosText }}</text>
        <transition name="fade">
            <text v-if="homedToEncoder" x="219.5" y="145" font-weight="bold">H</text>
        </transition>
    </g>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { FILAMENT_POS_START_BOWDEN } from '@/components/mixins/mmu'
import { mmuHomingSensors } from '@/plugins/mmuFilamentTip'

@Component
export default class MmuFilamentStatusEncoder extends Mixins(BaseMixin, MmuMixin) {
    get encoderClass() {
        return this.mmuEncoder?.enabled ? 'sensor-normal' : 'sensor-disabled'
    }

    get textClass() {
        return {
            'text-disabled': !this.mmuEncoder?.enabled,
        }
    }

    get encoderPosText() {
        return this.encoderPos < 10000 ? `${this.encoderPos} mm` : `${this.encoderPos}`
    }

    get homedToEncoder(): boolean {
        return this.configGateHomingEndstop === 'encoder' && this.mmuFilamentPos === FILAMENT_POS_START_BOWDEN
    }

    get homingTo() {
        return mmuHomingSensors(this.mmu?.homing).includes('encoder')
    }

    // only Happy Hare v4 can reset the encoder of one unit
    get canReset() {
        return this.canSend && this.mmu?.selector !== undefined && this.mmuUnit >= 0
    }

    get markerTitle() {
        const lines: string[] = []
        if (this.canReset) lines.push(this.$t('Panels.MmuPanel.FilamentStatus.ResetEncoder').toString())

        const analog = this.mmuEncoder?.analog?.value
        if (typeof analog === 'number') {
            lines.push(this.$t('Panels.MmuPanel.FilamentStatus.EncoderAnalog', { value: analog.toFixed(2) }).toString())
        }

        return lines.join('\n')
    }

    resetEncoder() {
        if (!this.canReset) return

        const perGate = (this.getMmuMachineUnit(this.mmuUnit)?.encoders?.length ?? 0) > 1
        const gate = perGate && this.mmuGate >= 0 ? ` GATE=${this.mmuGate}` : ''
        this.doSend(`MMU_ENCODER UNIT=${this.mmuUnit}${gate} POS=0`)
    }

    get encoderPos() {
        return Math.round(this.mmuEncoder?.encoder_pos ?? 0)
    }
}
</script>

<style scoped>
text {
    fill: currentColor;
}

.text-disabled {
    opacity: 0.5;
}

.encoder-reset {
    cursor: pointer;
}

.sensor-homing {
    fill: none;
    stroke-width: 2;
    animation: sensor-homing 1s ease-in-out infinite;
}

@keyframes sensor-homing {
    0%,
    100% {
        opacity: 0.2;
    }
    50% {
        opacity: 1;
    }
}

.sensor-disabled {
    stroke: var(--disabled-stroke);
    stroke-dasharray: 2, 1;
    fill: var(--zone-background-dark-theme);
}

html.theme--light .sensor-disabled {
    fill: var(--zone-background-light-theme);
}

.sensor-normal {
    fill: var(--zone-background-dark-theme);
}

html.theme--light .sensor-normal {
    fill: var(--zone-background-light-theme);
}
</style>
