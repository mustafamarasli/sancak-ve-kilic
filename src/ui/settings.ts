import { strings } from '../data/strings';
import type { AudioSettings } from '../save/store';
import { button, el } from './dom';

function slider(label: string, value: number, onChange: (value: number) => void): HTMLLabelElement {
  const output = el('output', {}, String(value));
  const input = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(value), 'aria-label': label });
  input.addEventListener('input', () => {
    output.textContent = input.value;
    onChange(Number(input.value));
  });
  return el('label', { class: 'kaydirici' }, el('span', {}, label), input, output);
}

/** Ayarlar: müzik, efekt ve birim sesi düzeyleri (0–100). Her değişiklik hemen kaydedilir. */
export function settingsScreen(root: HTMLElement, settings: AudioSettings, onChange: (settings: AudioSettings) => void, onBack: () => void): void {
  const text = strings.settings;
  const current = { ...settings };
  const set = (key: keyof AudioSettings) => (value: number) => {
    current[key] = value;
    onChange({ ...current });
  };
  root.replaceChildren(el('main', { class: 'perde' }, el('section', { class: 'parsomen menu ayarlar' },
    el('h1', {}, text.title),
    el('div', { class: 'secenekler dikey-liste' },
      slider(text.music, current.music, set('music')),
      slider(text.sfx, current.sfx, set('sfx')),
      slider(text.voice, current.voice, set('voice'))),
    el('p', { class: 'uyari' }, text.voiceNote),
    el('nav', {}, button(text.back, onBack)))));
}
