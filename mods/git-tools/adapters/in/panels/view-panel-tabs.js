// Git panel tab line: the header of the Git panel stack in the git-tools layout (layout.mjs),
// drawn at the top inside the panel's card with a line under it that parts it from the
// screen below. "Git", a tab for the Log panel and one for the Git console with the one in
// front underlined, and Hide at the right. A tab brings its screen to the front (git-panel.js
// pickSteps: layout.select, and the show of a child hidden itself);
// Hide hides the whole panel, as the Git button does. It reads layout() on every draw, so
// the underline follows the stack whoever changed it (a tab, Show Git Log, View in Console).

import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { layout, run, theme } from "herdr";
import { iconButton, spacer } from "../shared/ui.js";
import { panelTabs, pickSteps } from "../logic/git-panel.js";

// Each tab's words: the Log panel's title and the console's.
const LABEL = { log: "log.title", console: "console.title" };

export default class PanelTabs {
  init() {}

  render() {
    const t = theme(), line = panelTabs(layout());
    // Drawn as the header of anything but the Git panel stack: nothing to switch.
    if (!line) return div();
    // The line under the tab in front; the others keep its room, so no label moves.
    const tab = (it) => {
      const on = it.id === line.active;
      return div().id(`panel-tab-${it.view}`).px(10).h_full().flex().items_center().cursor_pointer()
        .when(on, (el) => el.border_b(2).border_color(t.accent).text_color(t.foreground).font_semibold())
        .when(!on, (el) => el.pb(2).text_color(t.muted))
        .hover((s) => s.text_color(t.foreground))
        .on_click(() => { if (!on) for (const s of pickSteps(layout(), it.view) ?? []) run(s.name, s.args); })
        .child(this.t(LABEL[it.view]));
    };
    return h_flex().id("panel-tabs").size_full().min_w(0).px(4).items_center().border_b(1).border_color(t.border).text_size(12.5).text_color(t.foreground)
      .child(div().h_full().pl(6).pr(4).flex().items_center().font_semibold().child("Git"))
      .children(line.tabs.map(tab))
      .child(spacer())
      .child(iconButton("panel-hide", "x", t, { title: this.t("log.hide"), size: 22, onClick: () => run("layout.hide", { id: line.id }) }));
  }
}
