import { createHome } from './useHome'

/**
 * The app's one home. A module singleton rather than provide/inject: the
 * scene inside <TresCanvas> is a separate Vue app and does not see what
 * App.vue provides.
 */
export const home = createHome()
