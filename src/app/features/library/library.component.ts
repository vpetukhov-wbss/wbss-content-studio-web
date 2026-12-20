import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NbButtonModule, NbIconModule, NbInputModule } from '@nebular/theme';
import { ProjectsService } from '../../core/projects.service';
import { Draft, duration, stamp } from '../../core/story';
import { templates } from '../../core/templates';
import { FrameComponent } from '../../shared/ui/frame.component';

interface Tile {
  key: string;
  draft: Draft;
  savedAt?: string;
  version?: number;
}

@Component({
  selector: 'studio-library',
  imports: [RouterLink, DatePipe, NbButtonModule, NbIconModule, NbInputModule, FrameComponent],
  templateUrl: './library.component.html',
  styleUrl: './library.component.scss',
})
export class LibraryComponent {
  private readonly projects = inject(ProjectsService);
  private readonly destroy = inject(DestroyRef);
  readonly samples: boolean = inject(ActivatedRoute).snapshot.data['templates'] === true;
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly search = signal('');
  readonly tiles = signal<Tile[]>([]);
  readonly visible = computed(() =>
    this.tiles().filter((t) => t.draft.title.toLowerCase().includes(this.search().trim().toLowerCase()))
  );
  readonly duration = duration;
  readonly stamp = stamp;
  ngOnInit() {
    if (this.samples) this.tiles.set(templates.map((draft) => ({ draft, key: draft.theme })));
    else this.reload();
  }
  reload() {
    this.loading.set(true);
    this.failed.set(false);
    this.projects
      .list()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (data) => {
          this.tiles.set(data.map((d) => ({ ...d, key: d.id })));
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }
}
