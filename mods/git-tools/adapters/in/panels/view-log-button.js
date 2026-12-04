// Git button: the block right of the tab bar in the git-tools layout (layout.mjs). It
// shows and hides the Log panel, and is drawn like the tab bar's own Files and Changes
// buttons so the three read as one row. The tab bar's mod draws those two itself and
// takes no others, which is why this one is a block of its own.

import { h_flex } from "gpui-base";
import { theme } from "herdr";
import { tip, uiGlyph, darkLook, logPanelShown, toggleLogPanel } from "../shared/ui.js";
import { TAB_BAND, GIT_BUTTON } from "../logic/ui-size.js";

export default class LogButton {
  init() {}

  render() {
    const t = theme(), on = logPanelShown() === true, b = GIT_BUTTON;
    // The strip behind the button continues the tab bar's row: its color, and the button in
    // the row's bottom TAB_BAND px, where the tab bar puts its own (ui-size.js).
    // The strip and the band have no id and no handler: a press on them is the block's
    // window_drag (layout.mjs) and moves the window. Only the button stops the press.
    return h_flex().size_full().pr(b.right).items_end().justify_end().bg(t.chrome)
      .child(h_flex().h(TAB_BAND).flex_none().items_center()
        .child(h_flex().id("git-log-button").h(b.height).px(b.pad).gap(b.gap).flex_none().items_center().rounded(b.rounded)
          .text_size(b.text).bg(on ? t.selected : t.chrome).text_color(on ? t.foreground : t.muted)
          .hover((s) => s.bg(t.hover))
          .map((el) => tip(el, this.t("commit.gitLog")))
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click(() => toggleLogPanel())
          .child(uiGlyph("branch-item", { dark: darkLook(t.chrome), size: b.icon }))
          .child(b.label)));
  }
}
