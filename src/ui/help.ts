import { strings } from '../data/strings';
import { button, el } from './dom';

/** Nasıl Oynanır?: kısa bölümler halinde Türkçe rehber. Başlık ve dönüş düğmesi kaydırmada hep görünür. */
export function helpScreen(root: HTMLElement, onBack: () => void): void {
  const text = strings.help;
  root.replaceChildren(el('main', { class: 'perde' }, el('section', { class: 'parsomen rehber', 'aria-label': text.title },
    el('header', {}, el('h1', {}, text.title), button(text.back, onBack, { class: 'birincil' })),
    el('div', { class: 'rehber-icerik' }, ...text.sections.map(section =>
      el('section', {}, el('h2', {}, section.title), el('ul', {}, ...section.items.map(item => el('li', {}, item)))))))));
}
