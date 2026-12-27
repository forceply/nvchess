import { Color, opposite } from 'chessops';
import { h, VNode } from 'snabbdom';
import Ctrl from '../ctrl';

export default function renderPlayer(ctrl: Ctrl, side: 'top' | 'bottom'): VNode {
  const color = side == 'bottom' ? ctrl.orientation() : opposite(ctrl.orientation());
  const player = ctrl.game.players[color];
  const personEls = [
    player.title ? h('span.lpv__player__title', player.title) : undefined,
    h('span.lpv__player__name', player.name),
    player.rating ? h('span.lpv__player__rating', ['(', player.rating, ')']) : undefined,
    player.team ? h('span.lpv__player__team', [' ', player.team]) : undefined,
  ];
  // Tab stop with a full spoken label, e.g. "white player: GM, Fabiano, Caruana, 2700, USA".
  // Parts absent from the PGN (title/rating/team) are skipped, so personal
  // events announce exactly as before plus the new stop.
  const colorName = color === 'white' ? 'white' : 'black';
  const labelParts = [player.title, player.name, player.rating ? String(player.rating) : undefined, player.team].filter(
    (part): part is string => !!part
  );
  const ariaLabel =
    labelParts.length > 0 ? `${colorName} player: ${labelParts.join(', ')}` : `${colorName} player`;
  return h(`div.lpv__player.lpv__player--${side}`, [
    player.isLichessUser
      // Anchor stays a link (role untouched); the label replaces the bare-name announcement.
      ? h(
          'a.lpv__player__person.ulpt.user-link',
          { attrs: { href: `${ctrl.opts.lichess}/@/${player.name}`, 'aria-label': ariaLabel } },
          personEls
        )
      : h('span.lpv__player__person', { attrs: { tabIndex: 0, role: 'group', 'aria-label': ariaLabel } }, personEls),
    ctrl.opts.showClocks ? renderClock(ctrl, color) : undefined,
  ]);
}

const renderClock = (ctrl: Ctrl, color: Color): VNode | undefined => {
  const move = ctrl.curData();
  const clock = move.clocks && move.clocks[color];
  return typeof clock === 'undefined'
    ? undefined
    : h('div.lpv__player__clock', {
      class: { active: color == move.turn },
      attrs: {
        'aria-description': `${color} time`,
        tabIndex: 0
      }
    }, clockContent(clock));
};

const clockContent = (seconds: number | undefined): string[] => {
  if (!seconds && seconds !== 0) return ['-'];
  const date = new Date(seconds * 1000),
    sep = ':',
    baseStr = pad2(date.getUTCMinutes()) + sep + pad2(date.getUTCSeconds());
  return seconds >= 3600 ? [Math.floor(seconds / 3600) + sep + baseStr] : [baseStr];
};

const pad2 = (num: number): string => (num < 10 ? '0' : '') + num;
