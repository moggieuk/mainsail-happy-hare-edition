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
                <v-subheader class="d-block text-subtitle-2 text-center mb-0 h-auto pb-2">
                    {{ $t('Panels.MmuPanel.GateMenu.Td1') }}
                </v-subheader>
                <mmu-unit-gate-menu-item
                    v-for="item in td1MenuItems"
                    :key="item.label"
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
import { mmuGateMenu, mmuTd1Menu } from '@/plugins/mmuGateMenu'
import type { MmuGateMenuAction, MmuGateMenuEntry, MmuGateMenuStatus } from '@/plugins/mmuGateMenu'
import {
    mdiSwapHorizontal,
    mdiDownloadOutline,
    mdiEject,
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

const MENU_ICONS: Record<MmuGateMenuAction, string> = {
    select: mdiSwapHorizontal,
    preload: mdiDownloadOutline,
    load: mdiDownload,
    unload: mdiUpload,
    eject: mdiEject,
    changeTool: mdiDownload,
    checkGate: mdiCheck,
    scanNfc: mdiNfc,
    td1Measure: mdiEyeOutline,
    td1MeasureMoves: mdiEyeOutline,
    td1ApplyColor: mdiPalette,
    td1AutoOn: mdiAutorenew,
    td1AutoOff: mdiAutorenew,
    td1Enable: mdiPower,
    td1Disable: mdiPower,
}

const MENU_LABELS: Record<MmuGateMenuAction, string> = {
    select: 'ButtonSelect',
    preload: 'ButtonPreload',
    load: 'ButtonLoad',
    unload: 'ButtonUnload',
    eject: 'ButtonEject',
    changeTool: 'ButtonLoad',
    checkGate: 'ButtonCheckGate',
    scanNfc: 'GateMenu.ScanNfc',
    td1Measure: 'GateMenu.Td1Measure',
    td1MeasureMoves: 'GateMenu.Td1MeasureMoves',
    td1ApplyColor: 'GateMenu.Td1ApplyColor',
    td1AutoOn: 'GateMenu.Td1AutoOn',
    td1AutoOff: 'GateMenu.Td1AutoOff',
    td1Enable: 'GateMenu.Td1Enable',
    td1Disable: 'GateMenu.Td1Disable',
}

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

    get menuStatus(): MmuGateMenuStatus {
        const unit = this.mmuMachineUnit
        const firstGate = unit?.first_gate ?? 0
        const lastGate = firstGate + (unit?.num_gates ?? this.mmuNumGates)

        return {
            gate: this.gateIndex,
            bypass: this.gateIndex === TOOL_GATE_BYPASS,
            selected: this.gateIndex === this.selectedGate,
            loaded: this.mmuFilamentPos === FILAMENT_POS_LOADED,
            unloaded: this.mmuFilamentPos === FILAMENT_POS_UNLOADED,
            gateEmpty: this.mmu?.gate_status?.[this.gateIndex] === GATE_EMPTY,
            canCrossload: unit?.can_crossload ?? false,
            selectedOnSameUnit: this.selectedGate >= firstGate && this.selectedGate < lastGate,
            hasNfcReader: !!unit?.nfc_readers?.[this.gateIndex - firstGate],
            nfcReaderDisabled: (this.mmu?.nfc ?? []).some((nfc) => nfc.gates?.[this.gateIndex]?.enabled === false),
            td1: this.mmu?.td1?.[this.gateIndex] ?? '',
            hasTd1Color: !!this.mmu?.gate_td1_color?.[this.gateIndex],
        }
    }

    get contextMenuItems(): MmuUnitGateContextMenuItem[] {
        const items = mmuGateMenu(this.menuStatus).map((entry) => this.menuItem(entry))
        if (this.gateIndex < 0) return items

        items.splice(1, 0, {
            icon: mdiDatabaseEdit,
            label: this.$t('Panels.MmuPanel.EditGateMap').toString(),
            loading: '',
            action: { kind: 'call', fn: () => this.editFilament() },
            disabled: false,
        })

        return items
    }

    get td1MenuItems(): MmuUnitGateContextMenuItem[] {
        return mmuTd1Menu(this.menuStatus).map((entry) => this.menuItem(entry))
    }

    menuItem(entry: MmuGateMenuEntry): MmuUnitGateContextMenuItem {
        const item = {
            icon: MENU_ICONS[entry.action],
            label: this.$t(`Panels.MmuPanel.${MENU_LABELS[entry.action]}`).toString(),
            disabled: !this.canSend || entry.disabled,
        }
        if (entry.action === 'select') {
            return { ...item, loading: '', action: { kind: 'call', fn: () => this.selectGate() } }
        }

        // the loading state is shared with the MMU controls, which name it after the command
        const loading = entry.command.split(' ')[0].toLowerCase()

        return { ...item, loading, action: { kind: 'gcode', command: entry.command } }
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
