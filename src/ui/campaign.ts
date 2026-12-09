import { missions } from '../campaign/missions';
import { campaignStrings, strings } from '../data/strings';
import { button, el } from './dom';

type MissionId = keyof typeof campaignStrings.missions;

/** İlk görev açık; her görev bir öncekinin zaferiyle açılır. */
export function unlocked(completed: readonly number[]): number[] {
  return missions.map(mission => mission.id).filter(id => id === 1 || completed.includes(id - 1));
}

export function campaignScreen(root: HTMLElement, completed: readonly number[], onStart: (id: number) => void, onBack: () => void): void {
  const open = new Set(unlocked(completed));
  root.replaceChildren(el('main', { class: 'perde' }, el('section', { class: 'parsomen menu' },
    el('h1', {}, campaignStrings.title),
    el('nav', { class: 'gorevler' }, ...missions.map(mission => {
      const title = `${mission.id}. ${campaignStrings.missions[mission.id as MissionId]}`;
      const done = completed.includes(mission.id) ? ' ✓' : '';
      return open.has(mission.id)
        ? button(`${title}${done}`, () => onStart(mission.id))
        : button(`${title} · ${campaignStrings.locked}`, () => undefined, { disabled: '' });
    }), button(strings.setup.back, onBack)))));
}
