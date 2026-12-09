---
'vue-xr-ui': patch
---

Fix a double click from a fast fingertip poke that pushes through a control. The touch pointer let go once the tip was 3 cm from where it went down, 1 cm behind the panel, then pressed again from behind or on the way out. A fingertip that let go behind a surface now presses nothing behind or within 1 cm of a surface until it presses from further out, as a new poke does.
