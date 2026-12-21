import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NbButtonModule, NbIconModule } from '@nebular/theme';
import { firstValueFrom, timeout } from 'rxjs';
import { SessionService } from '../../core/session.service';
import { uuid } from '../../core/story';

type Mode = 'demo' | 'stage';
type Locale = 'bg' | 'en';
type Copy = { title: string; line: string };
interface Connection {
  plan: string;
  ready: boolean;
  shop: string;
  voice: string;
}
interface Plan {
  checkProduct?: number;
  checkHost?: string;
  scenario: string;
  productName?: string;
  revision: number;
  plan: string;
  duration: number;
  characters: number;
  model: string;
  blockers: string[];
  scenes: Record<Locale, Copy>[];
}
interface Run {
  approvedAt: string | null;
  id: string;
  state: string;
  mode: Mode;
  createdAt: string;
  active: boolean;
  error: string | null;
  digest: string | null;
  charactersSent: number;
  reused: number;
  cancelRequested: boolean;
}
const base = '/api/v1/order-demo';
const runs = base + '/runs';
const stages = ['queued', 'capturing', 'speaking', 'rendering', 'verifying'];
const messages: Record<string, string> = {
  admin: 'Нужен е администратор на основното пространство.',
  stage: 'Задайте изолиран тестов магазин и продукт.',
  session: 'Влезте с тестов профил на продавач чрез Connect.',
  stage_ok: 'Потвърдени са тестовият магазин и профилът на продавача.',
  stage_public: 'Магазинът е достъпен. Настройте сесията чрез Connect.',
  stage_marker: 'Продуктът е достъпен. Магазинът не потвърждава изолация. Записът е блокиран.',
  stage_api_marker: 'API на магазина не потвърждава изолация. Записът е блокиран.',
  stage_unreachable: 'Страницата не се зарежда. Проверете тестовия адрес и продукта.',
  stage_origin: 'Адресът на тестовия магазин е невалиден.',
  stage_api: 'API на магазина не е достъпно.',
  stage_product: 'Липсва продукт с бутон за добавяне в количката.',
  stage_session: 'Сесията липсва или изтича. Влезте отново чрез Connect.',
  stage_role: 'Нужен е тестов продавач с права за преглед, създаване и отмяна на поръчки.',
  voice_ok: 'Гласовете са достъпни. Синтезът и кредитите още не са проверени.',
  voice_unset: 'Нужни са ключ и разрешени гласове за двата езика.',
  voice_denied: 'Проверете ключа и разрешението за четене на гласове в ElevenLabs.',
  voice_missing: 'Гласът не е достъпен. Проверете идентификаторите в My Voices.',
  voice_rate: 'Достигнат е лимитът за заявки. Опитайте отново след малко.',
  voice_unavailable: 'Неуспешна връзка с ElevenLabs. Проверете настройките и опитайте отново.',
  key: 'Добавете ключ за ElevenLabs на сървъра.',
  voices: 'Задайте разрешени гласове за двата езика.',
  budget: 'Задайте достатъчен лимит за знаците.',
  queued: 'В изчакване',
  capturing: 'Запис на поръчката',
  speaking: 'Озвучаване с ElevenLabs',
  rendering: 'Монтаж и субтитри',
  verifying: 'Проверка на файловете',
  review: 'За преглед',
  approved: 'Одобрено',
  failed: 'Прекъснато',
  cancelled: 'Спряно',
  capture_failed: 'Записът не завърши. Проверете тестовата сесия, продукта и свободните часове.',
  cleanup_required: 'Проверете веднага тестовия магазин. Отмяната на поръчката не е потвърдена.',
  compose_failed: 'Монтажът не завърши. Проверете медийните инструменти на сървъра.',
  speech_uncertain:
    'Заявката за глас може да е таксувана. Проверете отчета на ElevenLabs преди повторение.',
  speech_quota: 'Лимитът на ElevenLabs е достигнат. Проверете наличните кредити.',
  speech_denied: 'ElevenLabs отказа достъп. Проверете ключа и гласовете.',
  invalid_audio: 'Аудиото е невалидно или прекалено дълго. Проверете разхода преди нов опит.',
  settings_changed: 'Настройките са променени. Заредете отново плана.',
  access_revoked: 'Сесията е прекратена или правата са променени.',
  interrupted: 'Сървърът се е рестартирал. Проверете тестовата поръчка и разхода преди нов опит.',
};
@Component({
  selector: 'studio-produce',
  templateUrl: './produce.component.html',
  styleUrl: './produce.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NbButtonModule, NbIconModule],
})
export class ProduceComponent {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  readonly session = inject(SessionService);
  readonly plan = signal<Plan | null>(null);
  readonly history = signal<Run[]>([]);
  readonly selected = signal('');
  readonly current = computed(() => this.history().find((r) => r.id === this.selected()));
  readonly pending = computed(() => this.history().find((r) => r.active));
  readonly mode = signal<Mode>('demo');
  readonly language = signal<Locale>('bg');
  readonly edition = signal('bg-16x9');
  readonly busy = signal(false);
  private readonly upToDate = signal(false);
  readonly message = signal('');
  readonly approvedCost = signal(false);
  readonly connection = signal<Connection | null>(null);
  readonly checking = signal(false);
  readonly seen = signal<string[]>([]);
  readonly editions = ['bg-16x9', 'bg-9x16', 'en-16x9', 'en-9x16'];
  readonly stages = stages;
  readonly labels = messages;
  readonly canStart = computed(
    () =>
      this.session.current()?.canEdit &&
      this.upToDate() &&
      !this.busy() &&
      !this.pending() &&
      (this.mode() === 'demo' ||
        (this.plan()?.blockers.length === 0 && this.connection()?.ready && this.approvedCost()))
  );
  private timer = 0;
  private attempt = '';
  private readNumber = 0;

  constructor() {
    this.destroy.onDestroy(() => clearTimeout(this.timer));
    void this.load();
  }
  async load() {
    this.connection.set(null);
    this.upToDate.set(false);
    this.approvedCost.set(false);
    this.readNumber++;
    clearTimeout(this.timer);
    this.message.set('');
    try {
      const p = await firstValueFrom(this.http.get<Plan>(base + '/plan').pipe(timeout(12000)));
      if (!p?.plan || !Array.isArray(p.scenes) || !Array.isArray(p.blockers) || p.scenes.length !== 5)
        throw Error();
      this.plan.set(p);
      this.approvedCost.set(false);
      await this.refresh();
    } catch {
      this.message.set('Не успяхме да заредим сценария. Проверете връзката с API.');
    }
  }
  select(id: string) {
    this.selected.set(id);
    this.edition.set(this.editions[0]);
    this.seen.set([]);
  }
  change(mode: Mode) {
    if (this.busy()) return;
    this.connection.set(null);
    this.mode.set(mode);
    this.approvedCost.set(false);
    this.message.set('');
    this.attempt = '';
  }
  async refresh() {
    const request = ++this.readNumber;
    clearTimeout(this.timer);
    try {
      const rows = await firstValueFrom(this.http.get<Run[]>(runs).pipe(timeout(10000)));
      if (request !== this.readNumber || this.destroy.destroyed) return;
      if (
        !Array.isArray(rows) ||
        !rows.every((r) => uuid.test(r.id) && ['demo', 'stage'].includes(r.mode))
      )
        throw Error();
      this.history.set(rows);
      this.upToDate.set(true);
      if (!this.current() && rows.length) this.select(rows[0].id);
      if (this.pending()) this.timer = window.setTimeout(() => void this.refresh(), 2000);
    } catch {
      if (request !== this.readNumber || this.destroy.destroyed) return;
      this.upToDate.set(false);
      this.message.set('Няма актуален статус. Обновете списъка, преди да пуснете нов запис.');
    }
  }
  async check() {
    const plan = this.plan();
    if (!plan || this.busy() || this.mode() !== 'stage' || this.pending()) return;
    this.busy.set(true);
    this.checking.set(true);
    this.approvedCost.set(false);
    this.connection.set(null);
    this.message.set('');
    try {
      const result = await firstValueFrom(
        this.http.post<Connection>(base + '/check', { plan: plan.plan }).pipe(timeout(57000))
      );
      if (
        result?.plan !== plan.plan ||
        typeof result.ready !== 'boolean' ||
        !result.shop ||
        !result.voice
      )
        throw Error();
      this.connection.set(result);
    } catch {
      this.message.set('Проверката не завърши. Обновете плана и опитайте отново.');
    } finally {
      this.busy.set(false);
      this.checking.set(false);
    }
  }
  async start() {
    const p = this.plan();
    if (!p || !this.canStart()) return;
    this.busy.set(true);
    this.message.set('');
    const mode = this.mode();
    try {
      this.attempt ||= crypto.randomUUID();
      const result = await firstValueFrom(
        this.http
          .post<Run>(runs, {
            requestId: this.attempt,
            plan: p.plan,
            mode,
            maxCharacters: mode === 'stage' ? p.characters : 0,
            confirm: true,
          })
          .pipe(timeout(15000))
      );
      if (!uuid.test(result?.id)) throw Error();
      this.select(result.id);
      this.connection.set(null);
      this.attempt = '';
      this.approvedCost.set(false);
    } catch {
      this.message.set('Стартът не е потвърден. Проверете статуса и текущия план.');
    } finally {
      await this.refresh();
      this.busy.set(false);
    }
  }
  async update(action: 'approve' | 'cancel') {
    const r = this.current();
    if (!r || this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    try {
      await firstValueFrom(
        this.http
          .post(runs + '/' + r.id + '/' + action, action === 'approve' ? { digest: r.digest } : {})
          .pipe(timeout(12000))
      );
    } catch {
      this.message.set('Промяната не е потвърдена. Проверете достъпа и статуса на записа.');
    } finally {
      await this.refresh();
      this.busy.set(false);
    }
  }
  file(kind: 'mp4' | 'srt', download = true) {
    return (
      runs +
      '/' +
      this.selected() +
      '/files/' +
      this.edition() +
      '/' +
      kind +
      (download ? '?download=true' : '')
    );
  }
  watched() {
    if (!this.seen().includes(this.edition())) this.seen.update((a) => [...a, this.edition()]);
  }
}
