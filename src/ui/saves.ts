import { strings } from '../data/strings';
import type { SaveSlot } from '../save/store';
import { slots } from '../save/store';
import { button, el } from './dom';

export interface SaveSummary {
  slot: SaveSlot;
  date: number;
  label: string;
}

export const slotName = (slot: SaveSlot) => slot === 'oto' ? strings.saves.auto : `${strings.saves.slot} ${slot}`;

function describe(save: SaveSummary | undefined): string {
  return save ? `${save.label} · ${new Date(save.date).toLocaleString('tr-TR')}` : strings.saves.empty;
}

/** Kayıtlı oyunlar: dolu yuvaya dokununca oyun açılır. */
export function savesScreen(root: HTMLElement, saves: readonly SaveSummary[], onLoad: (slot: SaveSlot) => void, onBack: () => void): void {
  const bySlot = new Map(saves.map(save => [save.slot, save]));
  root.replaceChildren(el('main', { class: 'perde' }, el('section', { class: 'parsomen menu' },
    el('h1', {}, strings.saves.title),
    el('nav', {}, ...slots.map(slot => {
      const save = bySlot.get(slot);
      return button(`${slotName(slot)}: ${describe(save)}`, () => onLoad(slot), save ? {} : { disabled: '' });
    }), button(strings.setup.back, onBack)))));
}

/** Oyun içi Kaydet: elle yuvalar 1–5. */
export function saveSlots(saves: readonly SaveSummary[], onSave: (slot: SaveSlot) => void): HTMLElement {
  const bySlot = new Map(saves.map(save => [save.slot, save]));
  return el('nav', { 'aria-label': strings.saves.save }, ...slots.filter(slot => slot !== 'oto').map(slot =>
    button(`${slotName(slot)}: ${describe(bySlot.get(slot))}`, () => onSave(slot))));
}
