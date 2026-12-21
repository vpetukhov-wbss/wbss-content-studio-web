import { SessionService } from '../../core/session.service';
import {
  Component,
  inject,
  signal,
  computed,
  DestroyRef,
  HostListener,
  ElementRef,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, of, map, catchError, switchMap } from 'rxjs';
import {
  NbButtonModule,
  NbCardModule,
  NbIconModule,
  NbInputModule,
  NbTabsetModule,
} from '@nebular/theme';
import {
  Copy,
  Draft,
  Language,
  Scene,
  Snapshot,
  atTime,
  blank,
  duration,
  problem,
  reorder,
  stamp,
  startOf,
  uuid,
} from '../../core/story';
import { templates } from '../../core/templates';
import { ProjectsService } from '../../core/projects.service';
import { FrameComponent } from '../../shared/ui/frame.component';
import { frames } from '../../shared/ui/frame';

@Component({
  selector: 'studio-editor',
  imports: [
    RouterLink,
    NbButtonModule,
    NbCardModule,
    NbIconModule,
    NbInputModule,
    NbTabsetModule,
    FrameComponent,
  ],
  templateUrl: './editor.component.html',
  styleUrl: './editor.component.scss',
})
export class EditorComponent {
  readonly session = inject(SessionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly service = inject(ProjectsService);
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  private clockHandle = 0;
  private projectId = crypto.randomUUID().toString();
  readonly draft = signal<Draft>(templates[0]);
  readonly stored = signal<Snapshot | null>(null);
  readonly selected = signal(0);
  readonly lang = signal<Language>('bg');
  readonly dirty = signal(false);
  readonly message = signal('');
  readonly conflict = signal(false);
  readonly loadError = signal('');
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly playing = signal(false);
  readonly cursor = signal(0);
  readonly exporting = signal('');
  readonly scene = computed(() => this.draft().scenes[this.selected()] ?? this.draft().scenes[0]);
  readonly copy = computed(() => this.scene()[this.lang()]);
  readonly length = computed(() => duration(this.draft()));
  readonly error = computed(() => problem(this.draft()));
  readonly stamp = stamp;
  readonly icons = [
    { type: 'bag', icon: 'shopping-bag-outline', title: 'Продукт' },
    { type: 'cart', icon: 'shopping-cart-outline', title: 'Количка' },
    { type: 'box', icon: 'cube-outline', title: 'Пратка' },
    { type: 'done', icon: 'checkmark-circle-outline', title: 'Готово' },
    { type: 'star', icon: 'star-outline', title: 'Звезда' },
  ] as const;
  readonly palettes = [
    { code: 'iris', name: 'Ирис' },
    { code: 'mint', name: 'Мента' },
    { code: 'peach', name: 'Залез' },
  ] as const;

  ngOnInit() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          this.pause();
          this.loading.set(true);
          this.loadError.set('');
          this.message.set('');
          this.conflict.set(false);
          this.selected.set(0);
          this.cursor.set(0);
          this.stored.set(null);
          this.dirty.set(false);
          const id = params.get('id') ?? '';
          if (!uuid.test(id)) {
            const sample = templates.find((t) => t.theme === id);
            this.projectId = crypto.randomUUID();
            this.draft.set(
              id === 'new'
                ? { title: 'Нов видеопроект', theme: 'iris', layout: '16x9', scenes: [blank()] }
                : (sample ?? templates[0])
            );
            return of(null);
          }
          this.projectId = id;
          return this.service.read(id).pipe(
            map((project) => ({ project })),
            catchError((err: unknown) => {
              this.loadError.set(
                err instanceof HttpErrorResponse && err.status === 404
                  ? 'Проектът не е намерен.'
                  : 'Неуспешно зареждане. Проверете връзката с API.'
              );
              return of(null);
            })
          );
        }),
        takeUntilDestroyed(this.destroy)
      )
      .subscribe((value) => {
        if (value) {
          this.draft.set(value.project.draft);
          this.stored.set(value.project);
        }
        this.loading.set(false);
      });
  }
  ngOnDestroy() {
    this.pause();
  }
  @HostListener('window:beforeunload', ['$event'])
  protect(e: BeforeUnloadEvent) {
    if (this.dirty() || this.busy()) e.preventDefault();
  }
  canLeave() {
    return (
      !this.busy() &&
      (!this.dirty() || window.confirm('Имате незапазени промени. Да напуснете ли редактора?'))
    );
  }
  update(change: Partial<Draft>) {
    this.pause();
    this.draft.update((d) => ({ ...d, ...change }));
    this.dirty.set(true);
    this.message.set('');
  }
  changeScene(change: Partial<Scene>) {
    const scenes = this.draft().scenes.map((s, i) => (i === this.selected() ? { ...s, ...change } : s));
    this.update({ scenes });
    this.choose(this.selected());
  }
  setCopy(change: Partial<Copy>) {
    this.changeScene({ [this.lang()]: { ...this.copy(), ...change } });
  }
  choose(i: number) {
    this.pause();
    this.selected.set(i);
    this.cursor.set(startOf(this.draft().scenes, i));
  }
  move(delta: number) {
    const next = this.selected() + delta;
    this.update({ scenes: reorder(this.draft().scenes, this.selected(), next) });
    this.choose(next);
  }
  add(duplicate = false) {
    const scenes = [...this.draft().scenes];
    if (scenes.length >= 8) return;
    const pos = this.selected() + 1;
    scenes.splice(pos, 0, duplicate ? structuredClone(this.scene()) : blank());
    this.update({ scenes });
    this.choose(pos);
  }
  remove() {
    if (this.draft().scenes.length < 2 || !confirm('Да премахна ли избраната сцена от черновата?'))
      return;
    const scenes = this.draft().scenes.filter((_, i) => i !== this.selected());
    this.update({ scenes });
    this.choose(Math.min(this.selected(), scenes.length - 1));
  }
  seek(seconds: number) {
    this.cursor.set(seconds);
    this.selected.set(atTime(this.draft().scenes, seconds));
  }
  pause() {
    cancelAnimationFrame(this.clockHandle);
    this.playing.set(false);
  }
  play() {
    if (this.playing()) {
      this.pause();
      return;
    }
    if (this.cursor() >= this.length()) this.seek(0);
    const start = performance.now() - 1000 * this.cursor();
    this.playing.set(true);
    const tick = (time: number) => {
      const seconds = Math.max(0, Math.min(this.length(), (time - start) / 1000));
      this.seek(seconds);
      if (seconds >= this.length()) this.pause();
      else this.clockHandle = requestAnimationFrame(tick);
    };
    this.clockHandle = requestAnimationFrame(tick);
  }
  async save(asCopy = false) {
    this.pause();
    if (this.busy()) return;
    if (this.error()) {
      this.message.set(this.error());
      return;
    }
    if (asCopy) {
      this.projectId = crypto.randomUUID();
      this.stored.set(null);
      this.conflict.set(false);
    }
    this.busy.set(true);
    this.message.set('');
    const value = this.draft(),
      isNew = !this.stored();
    try {
      const snapshot = await firstValueFrom(
        this.service.save(this.projectId, this.stored()?.version ?? 0, value)
      );
      this.stored.set(snapshot);
      this.dirty.set(false);
      this.conflict.set(false);
      if (isNew) {
        this.busy.set(false);
        await this.router.navigate(['/studio', snapshot.id], { replaceUrl: true });
      }
    } catch (error) {
      const conflict = error instanceof HttpErrorResponse && error.status === 409;
      this.conflict.set(conflict);
      this.message.set(
        conflict
          ? 'Има по-нова версия. Промените ви остават тук. Запазете отделно копие.'
          : 'Записът не е потвърден. Проверете връзката и опитайте отново. Текстът е запазен в редактора.'
      );
    } finally {
      this.busy.set(false);
    }
  }
  openExport() {
    this.pause();
    this.exporting.set('');
    this.panel().nativeElement.showModal();
  }
  async download(kind: 'mp4' | 'srt') {
    const project = this.stored(),
      language = this.lang();
    if (!project || this.dirty() || this.busy()) return;
    this.busy.set(true);
    this.exporting.set(kind === 'mp4' ? 'Подготвям видеото…' : 'Подготвям субтитрите…');
    try {
      const body = kind === 'mp4' ? await frames(project.draft, language) : undefined;
      const result = await firstValueFrom(this.service.export(project, language, body));
      if (!result.size || !result.type.startsWith(kind === 'mp4' ? 'video/mp4' : 'application/x-subrip'))
        throw new Error('Invalid response');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(result);
      a.download =
        project.draft.title.replace(/[^\p{L}\d._-]+/gu, '-') +
        '-v' +
        project.version +
        '-' +
        language +
        '-' +
        project.draft.layout +
        '.' +
        kind;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      this.exporting.set('Файлът е подготвен за изтегляне.');
    } catch (err) {
      this.exporting.set(
        err instanceof HttpErrorResponse && err.status === 429
          ? 'В момента се обработва друго видео. Опитайте след малко.'
          : 'Файлът не беше създаден. Проверете локалния сървър и опитайте отново.'
      );
    } finally {
      this.busy.set(false);
    }
  }
}
