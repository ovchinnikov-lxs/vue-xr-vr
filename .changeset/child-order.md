---
'vue-xr-ui': patch
---

Children shown later with `v-if`, or added to a `v-for`, now take their place in template order instead of landing after their siblings. This also fixes the keyboard Tab order for them.
