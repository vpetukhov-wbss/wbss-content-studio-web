import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { NbButtonModule, NbIconModule } from '@nebular/theme';
import { firstValueFrom, timeout } from 'rxjs';
import { SessionService } from '../../core/session.service';
import { uuid } from '../../core/story';

type Cue = { id: string; text: string; startMs: number; endMs: number };
type Speech = Cue & { lateMs: number; manualCaptionIds: string[] };
interface Model {
  scenarioId: string;
  title: string;
  englishTitle: string;
  durationMs: number;
  cutMs: number;
  actionCount: number;
  timingLanguage: 'bg';
  narration: Speech[];
  captions: Cue[];
  englishNarration: string[];
  spokenSrt: string;
  screenSrt: string;
}
interface Entry {
  id: string;
  title: string;
  scenarioId: string;
  createdAt: string;
}
interface ImportResult {
  id: string;
  data: Model;
}
const url = '/api/v1/reviews';
const validCue = (c: Cue, duration: number) =>
  typeof c?.text === 'string' &&
  typeof c.id === 'string' &&
  Number.isInteger(c.startMs) &&
  Number.isInteger(c.endMs) &&
  c.startMs >= 0 &&
  c.startMs < c.endMs &&
  c.endMs <= duration;

@Component({
  selector: 'studio-reviews',
  imports: [NbIconModule, NbButtonModule],
  templateUrl: './reviews.component.html',
  styleUrl: './reviews.component.scss',
})
export class ReviewsComponent {
  private readonly http = inject(HttpClient);
  readonly session = inject(SessionService);
  readonly items = signal<Entry[]>([]);
  readonly selected = signal('');
  readonly current = signal<Model | null>(null);
  readonly position = signal(0);
  readonly playing = signal(false);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly english = signal(false);
  readonly tab = signal<'narration' | 'captions'>('narration');
  readonly active = computed(() => this.current()?.narration.find((c) => this.contains(c)));
  readonly visibleText = computed(() => this.current()?.captions.find((c) => this.contains(c)));
  readonly late = computed(() => this.current()?.narration.filter((c) => c.lateMs > 0) ?? []);
  private tick = 0;
  private readonly destroy = inject(DestroyRef);
  constructor() {
    this.destroy.onDestroy(() => this.stop());
  }
  ngOnInit() {
    void this.load();
  }
  private async history() {
    const rows = await firstValueFrom(this.http.get<Entry[]>(url).pipe(timeout(12000)));
    if (!Array.isArray(rows) || !rows.every((q) => uuid.test(q.id) && typeof q.title === 'string'))
      throw Error();
    this.items.set(rows);
  }
  async load() {
    this.busy.set(true);
    try {
      await this.history();
      const first = this.items()[0];
      if (first) await this.open(first.id);
    } catch {
      this.message.set('Архивите не се заредиха. Проверете връзката със студиото.');
    } finally {
      this.busy.set(false);
    }
  }
  private show(row: ImportResult) {
    const m = row.data;
    if (
      !uuid.test(row.id) ||
      m?.timingLanguage !== 'bg' ||
      !Number.isInteger(m.durationMs) ||
      m.durationMs <= 0 ||
      !/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(m.scenarioId) ||
      !m.narration?.length ||
      !m.captions?.length ||
      !m.narration.every(
        (c) => validCue(c, m.durationMs) && Number.isInteger(c.lateMs) && c.lateMs >= 0
      ) ||
      !m.captions.every((c) => validCue(c, m.durationMs)) ||
      !m.englishNarration?.every((t) => typeof t === 'string') ||
      !m.spokenSrt ||
      !m.screenSrt
    )
      throw Error();
    this.stop();
    this.current.set(m);
    this.selected.set(row.id);
    this.position.set(m.narration[0].startMs);
    this.tab.set('narration');
    this.english.set(false);
  }
  async open(id: string) {
    this.stop();
    this.busy.set(true);
    this.message.set('');
    try {
      const row = await firstValueFrom(this.http.get<ImportResult>(url + '/' + id).pipe(timeout(12000)));
      if (row.id !== id) throw Error();
      this.show(row);
    } catch {
      this.message.set('Този преглед е недостъпен.');
    } finally {
      this.busy.set(false);
    }
  }
  async upload(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.busy()) return;
    this.stop();
    this.message.set('');
    if (!file.name.toLowerCase().endsWith('.zip') || !file.size || file.size > 8 * 1024 * 1024) {
      this.message.set('Изберете ZIP архив до 8 MB.');
      return;
    }
    this.busy.set(true);
    try {
      const row = await firstValueFrom(
        this.http
          .post<ImportResult>(url, file.slice(0, file.size, 'application/zip'))
          .pipe(timeout(30000))
      );
      this.show(row);
      try {
        await this.history();
      } catch {
        this.message.set('Прегледът е записан. Списъкът не успя да се обнови.');
      }
    } catch (e) {
      const code = e instanceof HttpErrorResponse ? e.status : 0;
      this.message.set(
        code === 422
          ? 'Архивът е непълен, неподдържан или данните за времето не съвпадат.'
          : code === 429
            ? 'Обработва се друг архив. Опитайте след малко.'
            : 'Импортът не завърши. Проверете връзката и достъпа си.'
      );
    } finally {
      this.busy.set(false);
    }
  }
  seconds(ms: number) {
    return (
      (ms / 1000)
        .toFixed(3)
        .replace('.', ',')
        .replace(/,?0{1,3}$/, '') + ' сек.'
    );
  }
  at(ms: number) {
    const n = Math.floor(ms / 1000);
    return (
      [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, '0')).join(':') +
      '.' +
      String(ms % 1000).padStart(3, '0')
    );
  }
  contains(c: Cue) {
    return this.position() >= c.startMs && this.position() < c.endMs;
  }
  seek(t: number) {
    this.stop();
    this.position.set(t);
  }
  stop() {
    this.playing.set(false);
    cancelAnimationFrame(this.tick);
  }
  play() {
    const duration = this.current()?.durationMs;
    if (!duration) return;
    if (this.playing()) {
      this.stop();
      return;
    }
    if (this.position() >= duration) this.position.set(0);
    const started = performance.now() - this.position();
    this.playing.set(true);
    const move = () => {
      if (this.destroy.destroyed) return;
      this.position.set(Math.min(duration, Math.round(performance.now() - started)));
      if (this.position() === duration) this.stop();
      else this.tick = requestAnimationFrame(move);
    };
    this.tick = requestAnimationFrame(move);
  }
  download(type: 'spoken' | 'screen') {
    const model = this.current();
    if (!model) return;
    const file = new Blob([type === 'spoken' ? model.spokenSrt : model.screenSrt], {
      type: 'application/x-subrip;charset=utf-8',
    });
    const el = document.createElement('a');
    el.href = URL.createObjectURL(file);
    el.download = model.scenarioId + '.' + type + '.bg.srt';
    el.click();
    setTimeout(() => URL.revokeObjectURL(el.href), 10000);
  }
}
