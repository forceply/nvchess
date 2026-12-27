import Ctrl from "./ctrl";
import view from "./view/main";
import { init, attributesModule, classModule } from "snabbdom";
import { Opts } from "./interfaces";
import config from "./config";
import { nvBoard } from "./nvboard";

export default function start(element: HTMLElement, cfg: Partial<Opts>) {
  const patch = init([classModule, attributesModule]);

  const opts = config(cfg);

  const ctrl = new Ctrl(opts, redraw);

  // Removable key handler: every board init used to leak a permanent
  // document listener driving a dead controller after rebuild/unmount —
  // stray keys then redrew detached boards and crashed the announcer.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowUp" || e.key === "[") ctrl.goTo("prev");
    else if (e.key === "ArrowDown" || e.key === "]") ctrl.goTo("next");
    else if (e.key === "Backspace") ctrl.goTo("first");
    else if (e.key === "Dead") ctrl.goTo("last");
    else if (e.key === "Shift") {
      document?.getElementById("sr-status")?.focus();
    }
  };
  document.addEventListener("keydown", onKeyDown, false);

  // Insert nvBoard
  const nvb = new nvBoard(
    opts.gameResult,
    opts.nvbconfig,
    opts.orientation,
    opts.online,
    true,
    true // false
  );
  // element.parentNode.insertBefore(nvb.generate(), element);
  // nvb.update(ctrl.curData(), opts.online);

  const blueprint = view(ctrl, nvb);
  element.innerHTML = "";
  let vnode = patch(element, blueprint);
  ctrl.div = vnode.elm as HTMLElement;

  //board idv
  // const boards = document.getElementsByClassName("lpv__board");
  // console.log(boards);
  // const board = document.getElementsByClassName("lpv__board")[0];
  // element.parentNode.insertBefore(nvb.generate(), board);
  // nvb.update(ctrl.curData(), opts.online);

  // only focus if online
  if (cfg.online) nvb.focusOnStatus();

  function redraw(flip: boolean = false) {
    vnode = patch(vnode, view(ctrl, nvb));
    if (flip) nvb.rotate();
    const lastPly = this.game.mainline.length;
    const curPly = this.path.size();
    nvb.update(this.curData(), true, lastPly === curPly);
  }

  return Object.assign(() => {
    return ctrl;
  }, {
    destroy: () => {
      document.removeEventListener("keydown", onKeyDown, false);
    },
  });
}
