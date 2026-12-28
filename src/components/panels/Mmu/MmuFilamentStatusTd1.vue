<template>
    <g v-if="scanner" class="td1-scanner" :opacity="scanner.mode === 'disabled' ? 0.45 : 1" @click="openMenu">
        <g ref="housing" :transform="`translate(250 ${yPosition}) scale(1.25) translate(-250 ${-yPosition})`">
            <rect x="236" :y="yPosition - 9" width="28" height="18" rx="4" class="td1-housing" />
            <circle cx="250" :cy="yPosition" :r="RING_RADIUS + 1" class="td1-housing-fill" />
            <circle
                v-if="scanner.color"
                cx="250"
                :cy="yPosition"
                :r="LENS_RADIUS"
                stroke="none"
                :fill="`#${scanner.color}`" />
            <template v-else>
                <circle cx="250" :cy="yPosition" :r="LENS_RADIUS" class="td1-lens-empty" />
                <path :d="noReadingPath" class="td1-no-reading" />
            </template>
            <circle
                v-for="segment in LENS_RING"
                :key="segment.turn"
                cx="250"
                :cy="yPosition"
                :r="RING_RADIUS"
                fill="none"
                :stroke="segment.shade"
                stroke-width="2"
                :stroke-dasharray="`${SEGMENT} 99`"
                :transform="`rotate(${segment.turn} 250 ${yPosition})`" />
        </g>
        <text :x="LABEL_X" :y="labelY" font-size="12px" text-anchor="end">{{ $t('Panels.MmuPanel.Td1.Title') }}</text>
        <text
            v-if="scanner.td !== null"
            :x="LABEL_X"
            :y="labelY + 12"
            font-size="11px"
            text-anchor="end"
            class="td1-value">
            {{ scanner.td.toFixed(2) }}
        </text>
        <foreignObject width="1" height="1" class="td1-overlay">
            <v-tooltip
                v-if="housing"
                :activator="housing"
                :disabled="showMenu"
                :open-delay="500"
                content-class="text-pre-line"
                top>
                {{ tooltip }}
            </v-tooltip>
            <v-menu
                v-model="showMenu"
                transition="slide-y-transition"
                :position-x="menuX"
                :position-y="menuY"
                absolute
                offset-y>
                <v-list dense>
                    <v-subheader class="d-block text-subtitle-2 text-center mb-0 h-auto pb-2">
                        {{ $t('Panels.MmuPanel.Td1.Title') }}
                    </v-subheader>
                    <v-divider class="mb-2" />
                    <v-list-item v-for="item in menuItems" :key="item.action" style="min-height: 32px">
                        <v-btn
                            small
                            class="w-100"
                            :disabled="item.disabled"
                            :loading="loadings.includes(LOADING)"
                            @click="runMenuItem(item)">
                            <v-icon left>{{ item.icon }}</v-icon>
                            {{ item.label }}
                        </v-btn>
                    </v-list-item>
                </v-list>
            </v-menu>
        </foreignObject>
    </g>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, {
    FILAMENT_POS_LOADED,
    FILAMENT_POS_UNLOADED,
    GATE_EMPTY,
    TOOL_GATE_BYPASS,
} from '@/components/mixins/mmu'
import { mmuTd1Menu, mmuTd1Scanner, mmuTd1Tooltip } from '@/plugins/mmuTd1'
import type { MmuTd1Action, MmuTd1MenuEntry, MmuTd1Scanner, MmuTd1TooltipLine, MmuTd1Unit } from '@/plugins/mmuTd1'
import { mdiAutorenew, mdiEyeOutline, mdiPalette, mdiPower } from '@mdi/js'

const SPECTRUM = ['#e5484d', '#f5a524', '#46a758', '#3bb8d8', '#3e63dd', '#b658c4']
const SEGMENT_TURN = 360 / SPECTRUM.length
const RING_RADIUS = 6.4
const LENS_RADIUS = 4.2
const LABEL_X = 221
const LOADING = 'mmu_td1'

const MENU_ICONS: Record<MmuTd1Action, string> = {
    measure: mdiEyeOutline,
    measureMoves: mdiEyeOutline,
    read: mdiEyeOutline,
    applyColor: mdiPalette,
    autoOn: mdiAutorenew,
    autoOff: mdiAutorenew,
    enable: mdiPower,
    disable: mdiPower,
}

// the scan on every load entry is labeled with the state it is in
const MENU_LABELS: Record<MmuTd1Action, string> = {
    measure: 'Measure',
    measureMoves: 'MeasureMoves',
    read: 'ReadNow',
    applyColor: 'ApplyColor',
    autoOn: 'AutoOff',
    autoOff: 'AutoOn',
    enable: 'Enable',
    disable: 'Disable',
}

const MODE_LABELS = { enabled: 'ModeEnabled', auto: 'ModeAuto', disabled: 'ModeDisabled' }

interface MmuTd1MenuItem extends MmuTd1MenuEntry {
    icon: string
    label: string
}

@Component
export default class MmuFilamentStatusTd1 extends Mixins(BaseMixin, MmuMixin) {
    @Prop({ type: Number, required: true }) readonly yPosition!: number

    RING_RADIUS = RING_RADIUS
    LENS_RADIUS = LENS_RADIUS
    LABEL_X = LABEL_X
    LOADING = LOADING
    SEGMENT = ((2 * Math.PI * RING_RADIUS) / SPECTRUM.length).toFixed(2)
    LENS_RING = SPECTRUM.map((shade, index) => ({ shade, turn: index * SEGMENT_TURN }))

    showMenu = false
    menuX = 0
    menuY = 0
    housing: Element | null = null

    get units(): MmuTd1Unit[] {
        // a lone unit's shared bowden also carries a bypass the machine reports as its own
        const single = this.mmuNumUnits === 1 && (this.mmu?.has_bypass ?? false)
        const units: MmuTd1Unit[] = []
        for (let index = 0; index < this.mmuNumUnits; index++) {
            const unit = this.getMmuMachineUnit(index)
            if (!unit) continue

            units.push({
                firstGate: unit.first_gate,
                hasBypass: unit.has_bypass || single,
                devices: unit.td1_devices ?? [],
            })
        }

        return units
    }

    get scanner(): MmuTd1Scanner | null {
        return mmuTd1Scanner(this.units, this.mmuGate, this.mmuGate === TOOL_GATE_BYPASS, {
            colors: this.mmu?.gate_td1_color ?? [],
            tds: this.mmu?.gate_td ?? [],
            modes: this.mmu?.td1 ?? [],
        })
    }

    // the name, or the name and TD pair, is centered on the scanner
    get labelY() {
        return this.yPosition + (this.scanner?.td == null ? 4 : -2)
    }

    get noReadingPath() {
        const y = this.yPosition

        return `M248 ${y - 2} L252 ${y + 2} M248 ${y + 2} L252 ${y - 2}`
    }

    // plain text, an element in the tooltip would be drawn as part of the svg
    get tooltip() {
        if (!this.scanner) return ''

        return mmuTd1Tooltip(this.scanner)
            .map((line) => this.tooltipLine(line))
            .join('\n')
    }

    get menuItems(): MmuTd1MenuItem[] {
        if (!this.scanner) return []

        const entries = mmuTd1Menu(this.scanner, {
            loaded: this.mmuFilamentPos === FILAMENT_POS_LOADED,
            unloaded: this.mmuFilamentPos === FILAMENT_POS_UNLOADED,
            gateEmpty: this.getMmuGateStatus(this.mmuGate) === GATE_EMPTY,
        })

        return entries.map((entry) => ({
            ...entry,
            disabled: !this.canSend || entry.disabled,
            icon: MENU_ICONS[entry.action],
            label: this.$t(`Panels.MmuPanel.Td1.${MENU_LABELS[entry.action]}`).toString(),
        }))
    }

    mounted() {
        this.findHousing()
    }

    updated() {
        this.findHousing()
    }

    tooltipLine(line: MmuTd1TooltipLine) {
        const gate = this.$t('Panels.MmuPanel.Gate').toString()
        const shared = this.$t('Panels.MmuPanel.Td1.SharedBowden').toString()

        switch (line.text) {
            case 'scanner':
                return this.$t('Panels.MmuPanel.Td1.Scanner', { serial: line.serial }).toString()
            case 'gate':
                return `${gate} ${line.gate}`
            case 'sharedBowdenGate':
                return `${shared} · ${gate} ${line.gate}`
            case 'sharedBowden':
                return shared
            case 'color':
                return this.$t('Panels.MmuPanel.Td1.Color', { color: line.color }).toString()
            case 'noReading':
                return this.$t('Panels.MmuPanel.Td1.NoReading').toString()
            case 'td':
                return this.$t('Panels.MmuPanel.Td1.Td', { td: line.td }).toString()
            default:
                return this.$t(`Panels.MmuPanel.Td1.${MODE_LABELS[line.text]}`).toString()
        }
    }

    findHousing() {
        const housing = this.$refs.housing
        this.housing = housing instanceof Element ? housing : null
    }

    openMenu(event: MouseEvent) {
        this.menuX = event.clientX
        this.menuY = event.clientY
        this.showMenu = true
    }

    runMenuItem(item: MmuTd1MenuItem) {
        this.showMenu = false
        this.doSendWithSharedLoading(item.command, LOADING)
    }
}
</script>

<style scoped>
.td1-scanner {
    cursor: context-menu;
}

.td1-scanner text {
    fill: currentColor;
}

.td1-housing {
    fill: #9e9e9e;
    fill-opacity: 0.4;
    stroke: #808080;
    stroke-width: 1;
}

.td1-housing-fill,
.td1-lens-empty {
    fill: #424242;
    stroke: none;
}

.td1-no-reading {
    fill: none;
    stroke: #bdbdbd;
    stroke-width: 1.1;
    stroke-linecap: round;
}

.td1-overlay {
    pointer-events: none;
}

.td1-value {
    opacity: 0.7;
}
</style>
