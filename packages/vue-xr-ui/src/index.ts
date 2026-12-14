// Make sure @pmndrs/pointer-events' type augmentation of three's
// Object3DEventMap is loaded before uikit's types.
import '@pmndrs/pointer-events'

export { createXrUi, type XrUiOptions } from './plugin'

export { XrScene } from './components/XrScene'
export { XrPanel } from './components/XrPanel'
export { XrBox } from './components/XrBox'
export { XrText } from './components/XrText'
export { XrButton, type XrButtonVariant, type XrButtonSize } from './components/XrButton'
export { XrIcon, type XrIconNode, type XrIconSource } from './components/XrIcon'
export { XrWindow } from './components/XrWindow'
export { XrFollow, XrBillboard } from './components/XrFollow'
export { XrArc } from './components/XrArc'
export { XrPlanes } from './components/XrPlanes'
export { XrAnchor } from './components/XrAnchor'
export { XrHandMenu } from './components/XrHandMenu'
export { XrDialog } from './components/XrDialog'
export { XrTabs, type XrTabOption } from './components/XrTabs'
export { XrList, XrListItem } from './components/XrList'
export { XrVirtualList, type XrItemKey, type XrVirtualRange, type XrVirtualListExposed } from './components/XrVirtualList'
export { XrTable, type XrTableColumn, type XrTableRow, type XrTableSort, type XrTableExposed } from './components/XrTable'
export { XrTooltip } from './components/XrTooltip'
export { XrToggle } from './components/XrToggle'
export { XrCheckbox } from './components/XrCheckbox'
export { XrRadioGroup, type XrRadioOption, type XrRadioValue } from './components/XrRadioGroup'
export { XrSlider } from './components/XrSlider'
export { XrNumberInput } from './components/XrNumberInput'
export { XrProgress } from './components/XrProgress'
export { XrTextField } from './components/XrTextField'
export { XrSelect, type XrSelectOption, type XrSelectValue } from './components/XrSelect'
export { XrKeyboard, keyboardLayouts, type XrKeyboardLayout, type XrKeyboardLayoutName, type XrKeyboardKey } from './components/XrKeyboard'
export { XrThemeProvider } from './components/XrThemeProvider'
export { webSpeechRecognizer, recordingRecognizer, type XrSpeechRecognizer, type XrSpeechSession, type XrSpeechHandle } from './runtime/speech'
export { XrEnterButton } from './components/XrEnterButton'
export { XrExitButton } from './components/XrExitButton'
export { XrSessionMenu } from './components/XrSessionMenu'
export { XrToaster } from './components/XrToaster'
export { XrNotificationCenter } from './components/XrNotificationCenter'
export { XrOrnament } from './components/XrOrnament'
export { XrPopover } from './components/XrPopover'
export { XrPopupLayer } from './components/XrPopupLayer'
export { XrTransformHandles, type XrTransform, type XrTransformAction } from './components/XrTransformHandles'
export { XrMediaPlayer, formatMediaTime, type XrMediaSource } from './components/XrMediaPlayer'

export { useXr } from './composables/useXr'
export { useXrFrame } from './composables/useXrFrame'
export { useXrTheme } from './composables/useXrTheme'
export { useXrReducedMotion } from './composables/useXrReducedMotion'
export { useXrPlanes } from './composables/useXrPlanes'
export { useXrAnchor } from './composables/useXrAnchor'
export { useXrNotify } from './composables/useXrNotify'
export type { XrNotifier, XrNotification, XrNotificationAction, XrNotificationType, XrNotifyOptions } from './runtime/notify'
export { useXrWorkspace } from './composables/useXrWorkspace'
export type { XrWorkspace, XrWorkspaceWindow, XrArrangeOptions } from './runtime/workspace'
export {
  useXrPress,
  useXrFocusable,
  useXrCheckbox,
  useXrSlider,
  useXrSelect,
  type XrTarget,
  type XrPressHandlers,
  type XrFocusOptions,
  type XrSelectChoice,
} from './composables/useXrControls'
export { defineXrPanelEffect } from './runtime/effects'
export type { XrParts } from './runtime/parts'
export type { XrAccessibleInfo, XrAccessibleRole } from './runtime/a11y'

export type { XrController, XrMode, FrameCallback } from './runtime/context'
export type { ControlPointerEvent } from './runtime/press'
export type { XrPlane, XrSnapTarget } from './runtime/planes'
export type { XrAnchorHandle } from './runtime/anchors'
export type { EmulatorOptions, EmulatedDevice, EmulatedRoom, XrEmulator } from './runtime/emulator'
export * from '@vue-xr-ui/tokens'
