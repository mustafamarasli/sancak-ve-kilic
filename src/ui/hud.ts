import { buildings } from '../data/buildings';
import { campaignStrings, dataStrings, strings } from '../data/strings';
import type { GameSession } from '../game/session';
import { drawMinimap } from '../render/match';
import { isComplete } from '../sim/entities';
import { FP, TICKS_PER_SECOND } from '../sim/fixed';
import { resourceKeys, unitStats } from '../sim/stats';
import type { BuildingEntity, Stock, UnitEntity } from '../sim/types';
import { button, el } from './dom';
import { panelActions, type PanelAction } from './panel';
import type { SaveSlot } from '../save/store';
import { saveSlots, type SaveSummary } from './saves';

const MINIMAP_SIZE = 130;

function costText(cost: Stock | undefined): string {
  if (!cost) return '';
  return resourceKeys.filter(key => cost[key]).map(key => `${cost[key]} ${strings.resources[key][0]}`).join(' · ');
}

function clock(ticks: number): string {
  const seconds = Math.floor(ticks / TICKS_PER_SECOND);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export interface HudHandlers {
  quit(): void;
  /** Yoksa (çevrimiçi maç) duraklatma menüsünde Kaydet gösterilmez. */
  save?: (slot: SaveSlot) => Promise<void>;
  saves?: () => Promise<SaveSummary[]>;
  ended?: (won: boolean) => void;
}

/** Oyun içi arayüz: üst şerit, hızlı düğmeler, mini harita, seçim kartı, komut paneli, menü ve bitiş ekranı. */
export class Hud {
  readonly root: HTMLElement;
  readonly boxButton: HTMLButtonElement;
  readonly selectionBox: HTMLDivElement;
  private readonly resources = new Map<string, HTMLElement>();
  private readonly population = el('span', { class: 'deger', 'data-hud': 'nufus' });
  private readonly age = el('span', { class: 'deger', 'data-hud': 'cag' });
  private readonly minimap = el('canvas', { width: String(MINIMAP_SIZE), height: String(MINIMAP_SIZE), 'aria-label': strings.hud.minimap });
  private readonly card = el('section', { class: 'kart parsomen', 'aria-label': strings.hud.selection });
  private readonly panel = el('section', { class: 'panel', 'aria-label': strings.hud.commands });
  private readonly placement = el('div', { class: 'yerlestir parsomen' });
  private readonly hint = el('p', { class: 'ipucu' });
  private readonly overlay = el('div', { class: 'perde katman' });
  private readonly banner = el('p', { class: 'serit parsomen', role: 'status' });
  private readonly goals = el('section', { class: 'hedefler parsomen', 'aria-label': campaignStrings.objectivesTitle });
  private goalsKey = '';
  private panelKey = '-';
  private cardKey = '-';
  private page = 0;
  private idleIndex = 0;
  private timer = 0;
  private ended = false;

  constructor(private readonly session: GameSession, private readonly handlers: HudHandlers) {
    const top = el('header', { class: 'ust parsomen' });
    for (const key of resourceKeys) {
      const value = el('span', { class: 'deger', 'data-hud': key });
      this.resources.set(key, value);
      top.append(el('span', { class: `kaynak ${key}`, title: strings.resources[key] }, el('i', { 'aria-hidden': 'true' }), value));
    }
    top.append(el('span', { class: 'kaynak', title: strings.hud.population }, `${strings.hud.population} `, this.population),
      el('span', { class: 'kaynak', title: strings.hud.age }, this.age),
      button(strings.hud.menu, () => this.showPause(), { class: 'menu-dugmesi' }));

    this.boxButton = button(strings.boxSelect, () => {
      this.boxButton.setAttribute('aria-pressed', String(this.boxButton.getAttribute('aria-pressed') !== 'true'));
    }, { id: 'kutu', 'aria-label': strings.boxSelectLabel, 'aria-pressed': 'false' });
    const quick = el('nav', { class: 'hizli' }, this.boxButton,
      button(strings.hud.armies, () => this.selectArmy()),
      button(strings.hud.idleVillager, () => this.selectIdleVillager()),
      button(strings.hud.center, () => this.selectCenter()));

    this.minimap.addEventListener('pointerdown', event => {
      const width = session.state.map.width;
      const x = event.offsetX / this.minimap.clientWidth * width;
      const y = width - event.offsetY / this.minimap.clientHeight * width;
      session.renderer.center({ x: Math.round(x * FP), y: Math.round(y * FP) });
    });

    this.placement.hidden = true;
    this.placement.append(this.hint, el('div', { class: 'eylemler' },
      button(strings.commands.confirm, () => {
        if (session.confirmPlacement()) this.refresh(true);
      }, { class: 'birincil' }),
      button(strings.commands.cancel, () => {
        session.cancelMode();
        this.refresh(true);
      })));

    this.selectionBox = el('div', { id: 'secim-kutusu' });
    this.selectionBox.hidden = true;
    this.overlay.hidden = true;
    this.root = el('div', { class: 'hud' }, top, quick, el('div', { class: 'harita-cercevesi' }, this.minimap),
      this.card, this.panel, this.placement, this.goals, this.banner, this.selectionBox, this.overlay);
    this.banner.hidden = true;
    this.goals.hidden = !session.mission;
  }

  mount(parent: HTMLElement): void {
    parent.append(this.root);
    this.refresh(true);
    this.timer = window.setInterval(() => this.refresh(), 250);
  }

  dispose(): void {
    window.clearInterval(this.timer);
    this.root.remove();
  }

  /** Seçim değişti ya da bir eylem yapıldı: panel ve kart hemen yenilenir. */
  refresh(force = false): void {
    const { state, owner, selected } = this.session;
    const player = state.players[owner];
    for (const key of resourceKeys) this.resources.get(key)!.textContent = String(player.stock[key]);
    this.population.textContent = `${player.population}/${Math.min(200, player.capacity)}`;
    this.age.textContent = dataStrings.ages[player.age];
    drawMinimap(this.minimap, state, owner, selected);
    if (force) {
      this.panelKey = '-';
      this.cardKey = '-';
    }
    this.renderGoals();
    this.renderPlacement();
    this.renderPanel();
    this.renderCard();
    if (state.winner !== null && !this.ended) this.showEnd();
  }

  private renderGoals(): void {
    const status = this.session.missionStatus;
    if (!status) return;
    const key = JSON.stringify(status.objectives);
    if (key === this.goalsKey) return;
    this.goalsKey = key;
    this.goals.replaceChildren(el('h2', {}, campaignStrings.objectivesTitle), el('ul', {},
      ...status.objectives.map(goal => el('li', { class: goal.done ? 'tamam' : '' },
        `${goal.done ? '✓' : '•'} ${goal.label}${goal.done || !goal.detail ? '' : ` (${goal.detail})`}`))));
  }

  private renderPlacement(): void {
    const mode = this.session.mode;
    this.placement.hidden = mode.kind === 'normal';
    this.hint.textContent = mode.kind === 'patrol' ? strings.commands.choosePatrol
      : mode.kind === 'place' ? `${dataStrings.buildings[mode.building]} · ${strings.commands.chooseTile}` : '';
    const confirm = this.placement.querySelector<HTMLButtonElement>('.birincil');
    if (confirm) {
      confirm.hidden = mode.kind !== 'place';
      confirm.disabled = mode.kind !== 'place' || !mode.tile || !mode.valid;
    }
  }

  private renderPanel(): void {
    const { state, owner, selected } = this.session;
    const actions = this.session.mode.kind === 'normal' ? panelActions(state, owner, selected, this.page) : [];
    const key = JSON.stringify(actions.map(action => [action.label, action.enabled]));
    if (key === this.panelKey) return;
    this.panelKey = key;
    this.panel.replaceChildren(...actions.map(action => {
      const node = button(action.label, () => this.run(action), action.enabled ? {} : { disabled: '' });
      const cost = 'cost' in action ? costText(action.cost) : '';
      if (cost) node.append(el('small', {}, cost));
      return node;
    }));
  }

  private run(action: PanelAction): void {
    if (!action.enabled) return;
    if (action.kind === 'next') this.page++;
    else if (action.kind === 'patrol') this.session.mode = { kind: 'patrol' };
    else if (action.kind === 'place') this.session.mode = { kind: 'place', building: action.building, valid: false };
    else if (action.kind === 'command') this.session.queue(action.command);
    this.refresh(true);
  }

  private renderCard(): void {
    const { state, owner, selected } = this.session;
    const chosen = state.entities.filter((entity): entity is UnitEntity | BuildingEntity =>
      entity.kind !== 'resource' && selected.has(entity.id) && entity.health > 0);
    if (chosen.length !== selected.size) {
      selected.clear();
      for (const entity of chosen) selected.add(entity.id);
      this.page = 0;
    }
    const first = chosen[0];
    const key = first ? `${chosen.length}:${first.id}:${first.health}:${first.kind === 'building'
      ? first.queue.map(job => job.remaining).join() + first.progress : ''}` : '';
    if (key === this.cardKey) return;
    this.cardKey = key;
    this.card.hidden = !first;
    if (!first) {
      this.page = 0;
      return;
    }
    const name = first.kind === 'unit' ? dataStrings.units[first.type] : dataStrings.buildings[first.type];
    const title = chosen.length > 1 ? `${name} ×${chosen.length}` : name;
    const health = el('div', { class: 'can', role: 'meter', 'aria-valuemin': '0',
      'aria-valuemax': String(first.maxHealth), 'aria-valuenow': String(first.health) },
    el('span', { style: `width:${Math.round(first.health / first.maxHealth * 100)}%` }));
    const rows: Node[] = [el('h2', {}, title), health];
    if (first.kind === 'unit') {
      const stats = unitStats(state.players[first.owner], first.type);
      rows.push(el('p', {}, `${strings.hud.attack} ${stats.attack} · ${strings.hud.armor} ${stats.armor.melee}/${stats.armor.ranged}`));
    } else if (!isComplete(first)) {
      rows.push(el('p', {}, `%${Math.floor(first.progress / first.required * 100)}`));
    } else if (first.queue.length) {
      rows.push(el('ol', { class: 'kuyruk', 'aria-label': strings.hud.queue }, ...first.queue.map((job, index) => {
        const label = job.kind === 'unit' ? dataStrings.units[job.type] : job.kind === 'age'
          ? `${strings.commands.ageUp}: ${dataStrings.ages[job.age]}` : dataStrings.technologies[job.technology];
        const percent = index === 0 ? ` %${Math.floor((1 - job.remaining / job.total) * 100)}` : '';
        return el('li', {}, `${label}${percent}`);
      })));
    } else if (buildings[first.type].populationBonus && first.owner === owner) {
      rows.push(el('p', {}, `${strings.hud.population} +${buildings[first.type].populationBonus}`));
    }
    this.card.replaceChildren(...rows);
  }

  private selectArmy(): void {
    const { state, owner } = this.session;
    this.session.select(state.entities.filter(entity => entity.kind === 'unit' && entity.owner === owner
      && entity.type !== 'villager').map(entity => entity.id), true);
    this.refresh(true);
  }

  private selectIdleVillager(): void {
    const { state, owner } = this.session;
    const idle = state.entities.filter(entity => entity.kind === 'unit' && entity.owner === owner
      && entity.type === 'villager' && !entity.order);
    if (!idle.length) return;
    this.session.select([idle[this.idleIndex++ % idle.length].id], true);
    this.refresh(true);
  }

  private selectCenter(): void {
    const { state, owner } = this.session;
    const center = state.entities.find(entity => entity.kind === 'building' && entity.owner === owner && entity.type === 'townCenter');
    if (!center) return;
    this.session.select([center.id], true);
    this.refresh(true);
  }

  private showPause(): void {
    this.overlay.hidden = false;
    const status = el('p', { role: 'status' });
    const slotsArea = el('div', {});
    const menu = el('section', { class: 'parsomen menu', role: 'dialog', 'aria-label': strings.pause.title },
      el('h1', {}, strings.pause.title),
      el('nav', {},
        button(strings.pause.resume, () => { this.overlay.hidden = true; }),
        ...(this.handlers.save && this.handlers.saves ? [button(strings.saves.save, () => void this.handlers.saves!().then(saves => {
          slotsArea.replaceChildren(saveSlots(saves, slot => {
            this.handlers.save!(slot).then(() => {
              status.textContent = strings.saves.saved;
              slotsArea.replaceChildren();
            }, () => { status.textContent = strings.saves.failed; });
          }));
        })), slotsArea] : []),
        button(strings.pause.quit, () => {
          if (window.confirm(strings.pause.confirmQuit)) this.handlers.quit();
        })),
      status);
    this.overlay.replaceChildren(menu);
  }

  /** Üstte kısa durum şeridi (ör. oyuncu bekleniyor); `null` gizler. */
  notice(text: string | null): void {
    this.banner.hidden = text === null;
    if (text !== null && this.banner.textContent !== text) this.banner.textContent = text;
  }

  /** Maçı oyuncunun elinde olmayan bir nedenle bitirir (senkron hatası, bağlantı yok). */
  fail(title: string, text: string): void {
    this.ended = true;
    this.notice(null);
    this.overlay.hidden = false;
    this.overlay.replaceChildren(el('section', { class: 'parsomen menu bitis', role: 'dialog', 'aria-label': title },
      el('h1', {}, title), el('p', {}, text),
      el('nav', {}, button(strings.end.toMenu, () => this.handlers.quit(), { class: 'birincil' }))));
  }

  private showEnd(): void {
    this.ended = true;
    const { state, owner } = this.session;
    const player = state.players[owner];
    const won = state.winner === player.team;
    this.handlers.ended?.(won);
    const collected = resourceKeys.reduce((sum, key) => sum + player.collected[key], 0);
    this.overlay.hidden = false;
    this.overlay.replaceChildren(el('section', { class: 'parsomen menu bitis', role: 'dialog',
      'aria-label': won ? strings.end.victory : strings.end.defeat },
    el('h1', {}, won ? strings.end.victory : strings.end.defeat),
    el('dl', {},
      el('dt', {}, strings.end.duration), el('dd', {}, clock(state.tick)),
      el('dt', {}, strings.end.produced), el('dd', {}, String(player.produced)),
      el('dt', {}, strings.end.collected), el('dd', {}, String(collected))),
    el('nav', {}, button(strings.end.toMenu, () => this.handlers.quit(), { class: 'birincil' }))));
  }
}
