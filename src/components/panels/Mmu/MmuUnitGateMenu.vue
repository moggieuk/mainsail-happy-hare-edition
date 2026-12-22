<template>
    <v-menu
        v-model="showContextMenu"
        transition="slide-y-transition"
        :position-x="menuX"
        :position-y="menuY"
        :close-on-content-click="false"
        absolute
        offset-y>
        <v-list dense @mouseleave="closeContextMenu">
            <v-subheader class="d-block text-subtitle-2 text-center mb-0 h-auto pb-2">
                {{ contextMenuHeader }}
            </v-subheader>
            <v-divider class="mb-2" />
            <mmu-unit-gate-menu-item
                v-for="(item, index) in contextMenuItems"
                :key="index"
                :item="item"
                :gate-index="gateIndex"
                @close-context-menu="closeContextMenu" />
            <template v-if="td1MenuItems.length">
                <v-divider class="my-2" />
                <v-subheader class="d-block text-subtitle-2 text-center h-auto pb-2">
                    {{ $t('Panels.MmuPanel.Td1') }}
                </v-subheader>
                <mmu-unit-gate-menu-item
                    v-for="(item, index) in td1MenuItems"
                    :key="`td1-${index}`"
                    :item="item"
                    :gate-index="gateIndex"
                    @close-context-menu="closeContextMenu" />
            </template>
        </v-list>
    </v-menu>
</template>

<script lang="ts">
import { Component, Mixins, Prop, VModel } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, {
    TOOL_GATE_BYPASS,
    FILAMENT_POS_LOADED,
    FILAMENT_POS_UNLOADED,
    GATE_EMPTY,
    MmuUnitGateContextMenuItem,
} from '@/components/mixins/mmu'
import type { MmuMachineUnit } from '@/types/klipper/happyHare'
import {
    mdiSwapHorizontal,
    mdiDownloadOutline,
    mdiEject,
    mdiAxisArrow,
    mdiDatabaseEdit,
    mdiDownload,
    mdiUpload,
    mdiCheck,
    mdiNfc,
    mdiEyeOutline,
    mdiPalette,
    mdiAutorenew,
    mdiPower,
} from '@mdi/js'
import MmuUnitGateMenuItem from '@/components/panels/Mmu/MmuUnitGateMenuItem.vue'

@Component({
    components: { MmuUnitGateMenuItem },
})
export default class MmuUnitGateMenu extends Mixins(BaseMixin, MmuMixin) {
    @VModel({ type: Boolean }) showContextMenu!: boolean
    @Prop({ type: Number, required: true }) readonly gateIndex!: number
    @Prop({ required: true }) readonly mmuMachineUnit!: MmuMachineUnit | undefined
    @Prop({ type: Number, required: true }) readonly selectedGate!: number
    @Prop({ type: Number, required: true }) readonly menuX!: number
    @Prop({ type: Number, required: true }) readonly menuY!: number

    get gateName() {
        return this.gateIndex === TOOL_GATE_BYPASS ? 'Bypass' : this.gateIndex.toString()
    }

    get contextMenuHeader() {
        if (this.gateIndex >= 0) return `${this.$t('Panels.MmuPanel.Gate').toString()} ${this.gateIndex}`

        return this.gateName
    }

    get canCrossload() {
        return this.mmuMachineUnit?.can_crossload ?? false
    }

    get isLoaded() {
        return this.mmuFilamentPos === FILAMENT_POS_LOADED
    }

    get isSelectedGate() {
        return this.gateIndex === this.selectedGate
    }

    get isUnloaded() {
        return this.mmuFilamentPos === FILAMENT_POS_UNLOADED
    }

    get isGateEmpty() {
        return this.mmu?.gate_status?.[this.gateIndex] === GATE_EMPTY
    }

    get isSelectedGateOnOtherUnit() {
        const firstGate = this.mmuMachineUnit?.first_gate ?? 0
        const numGates = this.mmuMachineUnit?.num_gates ?? this.mmuNumGates

        return this.selectedGate < firstGate || this.selectedGate >= firstGate + numGates
    }

    get hasNfcReader() {
        const firstGate = this.mmuMachineUnit?.first_gate ?? 0

        return !!this.mmuMachineUnit?.nfc_readers?.[this.gateIndex - firstGate]
    }

    get isNfcReaderDisabled() {
        return (this.mmu?.nfc ?? []).some((unit) => unit.gates?.[this.gateIndex]?.enabled === false)
    }

    get canScanNfc() {
        if (this.isNfcReaderDisabled || this.isGateEmpty) return false
        if (this.isSelectedGate) return !this.isLoaded

        return this.isUnloaded || this.isSelectedGateOnOtherUnit || this.canCrossload
    }

    get td1State() {
        return this.mmu?.td1?.[this.gateIndex] ?? ''
    }

    get canMeasureTd1WithMove() {
        if (this.isGateEmpty) return false
        if (this.isSelectedGate) return this.isUnloaded

        return this.isUnloaded || this.canCrossload
    }

    get td1MenuItems(): MmuUnitGateContextMenuItem[] {
        if (this.gateIndex < 0 || this.td1State === '') return []

        const gate = this.gateIndex
        if (this.td1State === 'disabled') {
            return [
                {
                    icon: mdiPower,
                    label: this.$t('Panels.MmuPanel.Td1Enable').toString(),
                    loading: 'mmu_td1',
                    action: { kind: 'gcode', command: `MMU_TD1 GATE=${gate} ENABLE=1` },
                    disabled: () => !this.canSend,
                },
            ]
        }

        const isTd1Auto = this.td1State === 'auto'
        const measure: MmuUnitGateContextMenuItem =
            this.isSelectedGate && this.isLoaded
                ? {
                      icon: mdiEyeOutline,
                      label: this.$t('Panels.MmuPanel.Td1Measure').toString(),
                      loading: 'mmu_td1',
                      action: { kind: 'gcode', command: `MMU_TD1 GATE=${gate} REGISTER=1` },
                      disabled: () => !this.canSend,
                  }
                : {
                      icon: mdiEyeOutline,
                      label: this.$t('Panels.MmuPanel.Td1MeasureMovesFilament').toString(),
                      loading: 'mmu_check_gate',
                      action: { kind: 'gcode', command: `MMU_CHECK_GATE GATE=${gate} TD1_UPDATE=1` },
                      disabled: () => !this.canSend || !this.canMeasureTd1WithMove,
                  }

        return [
            measure,
            {
                icon: mdiPalette,
                label: this.$t('Panels.MmuPanel.Td1ApplyColor').toString(),
                loading: 'mmu_td1',
                action: { kind: 'gcode', command: `MMU_TD1 GATE=${gate} SET_COLOR=1` },
                disabled: () => !this.canSend || !this.mmu?.gate_td1_color?.[gate],
            },
            {
                icon: mdiAutorenew,
                label: isTd1Auto
                    ? this.$t('Panels.MmuPanel.Td1AutoOff').toString()
                    : this.$t('Panels.MmuPanel.Td1AutoOn').toString(),
                loading: 'mmu_td1',
                action: { kind: 'gcode', command: `MMU_TD1 GATE=${gate} AUTO=${isTd1Auto ? 0 : 1}` },
                disabled: () => !this.canSend,
            },
            {
                icon: mdiPower,
                label: this.$t('Panels.MmuPanel.Td1Disable').toString(),
                loading: 'mmu_td1',
                action: { kind: 'gcode', command: `MMU_TD1 GATE=${gate} ENABLE=0` },
                disabled: () => !this.canSend,
            },
        ]
    }

    get loadMenuItems(): MmuUnitGateContextMenuItem[] {
        const isBypass = this.gateIndex === TOOL_GATE_BYPASS

        return [
            {
                icon: mdiDownload,
                label: isBypass
                    ? this.$t('Panels.MmuPanel.ButtonLoadExt').toString()
                    : this.$t('Panels.MmuPanel.ButtonLoad').toString(),
                loading: 'mmu_load',
                action: { kind: 'gcode', command: 'MMU_LOAD' },
                disabled: () => !this.canSend || !this.isSelectedGate || !this.isUnloaded,
            },
            {
                icon: mdiUpload,
                label: isBypass
                    ? this.$t('Panels.MmuPanel.ButtonUnloadExt').toString()
                    : this.$t('Panels.MmuPanel.ButtonUnload').toString(),
                loading: 'mmu_unload',
                action: { kind: 'gcode', command: 'MMU_UNLOAD' },
                disabled: () => !this.canSend || !this.isSelectedGate || this.isUnloaded,
            },
        ]
    }

    get contextMenuItems(): MmuUnitGateContextMenuItem[] {
        const items: MmuUnitGateContextMenuItem[] = [
            {
                icon: mdiSwapHorizontal,
                label: this.$t('Panels.MmuPanel.ButtonSelect').toString(),
                loading: '',
                action: { kind: 'call', fn: () => this.selectGate() },
                disabled: () => !this.canSend || this.isSelectedGate || this.printerIsPrintingOnly || this.isLoaded,
            },
            {
                icon: mdiDatabaseEdit,
                label: this.$t('Panels.MmuPanel.EditGateMap').toString(),
                loading: '',
                action: { kind: 'call', fn: () => this.editFilament() },
                disabled: () => false,
            },
            {
                icon: mdiDownloadOutline,
                label: this.$t('Panels.MmuPanel.ButtonPreload').toString(),
                loading: 'mmu_preload',
                action: { kind: 'gcode', command: `MMU_PRELOAD GATE=${this.gateIndex}` },
                disabled: () =>
                    !this.canSend ||
                    (!this.isSelectedGate && !this.canCrossload) ||
                    (this.isSelectedGate && this.isLoaded),
            },
            ...this.loadMenuItems,
            {
                icon: mdiEject,
                label: this.$t('Panels.MmuPanel.ButtonEject').toString(),
                loading: 'mmu_eject',
                action: { kind: 'gcode', command: `MMU_EJECT GATE=${this.gateIndex}` },
                disabled: () => !this.canSend || (this.gateIndex !== this.selectedGate && !this.canCrossload),
            },
            {
                icon: mdiAxisArrow,
                label: this.$t('Panels.MmuPanel.ButtonChangeTool').toString(),
                loading: 'mmu_change_tool',
                action: { kind: 'gcode', command: `MMU_CHANGE_TOOL GATE=${this.gateIndex}` },
                disabled: () => !this.canSend || this.isSelectedGate || this.printerIsPrintingOnly,
            },
            {
                icon: mdiCheck,
                label: this.$t('Panels.MmuPanel.ButtonCheckGate').toString(),
                loading: 'mmu_check_gate',
                action: { kind: 'gcode', command: `MMU_CHECK_GATE GATE=${this.gateIndex}` },
                disabled: () => !this.canSend,
            },
        ]

        if (this.hasNfcReader) {
            items.push({
                icon: mdiNfc,
                label: this.$t('Panels.MmuPanel.ButtonScanNfc').toString(),
                loading: 'mmu_nfc_scan',
                action: { kind: 'gcode', command: `MMU_NFC_SCAN GATE=${this.gateIndex}` },
                disabled: () => !this.canSend || !this.canScanNfc,
            })
        }

        if (this.gateIndex < 0) return [items[0], ...this.loadMenuItems]

        return items
    }

    closeContextMenu() {
        this.showContextMenu = false
    }

    editFilament() {
        this.$emit('edit-filament', this.gateIndex)
    }

    selectGate() {
        this.$emit('select-gate', this.gateIndex)
    }
}
</script>
