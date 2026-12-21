import { Component, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { catchError, filter, of, switchMap, timer } from 'rxjs';
import { NbIconModule, NbLayoutModule, NbMenuModule, NbSidebarModule } from '@nebular/theme';
import { ProjectsService } from './projects.service';

@Component({
  selector: 'studio-root',
  imports: [RouterOutlet, RouterLink, NbLayoutModule, NbSidebarModule, NbMenuModule, NbIconModule],
  templateUrl: './shell.component.html',
})
export class ShellComponent {
  readonly items = [
    { title: 'Редактор', icon: 'film-outline', link: '/studio/start', pathMatch: 'prefix' as const },
    { title: 'Моите проекти', icon: 'folder-outline', link: '/projects' },
    { title: 'Шаблони', icon: 'grid-outline', link: '/templates' },
  ];
  readonly ready = signal<boolean | null>(null);
  readonly menu = signal(false);
  readonly editing = signal(true);
  private readonly projects = inject(ProjectsService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  ngOnInit() {
    timer(0, 30000)
      .pipe(
        switchMap(() => this.projects.ready().pipe(catchError(() => of(false)))),
        takeUntilDestroyed(this.destroy)
      )
      .subscribe((status) => this.ready.set(status));
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroy)
      )
      .subscribe((e) => {
        this.menu.set(false);
        this.editing.set(e.urlAfterRedirects.startsWith('/studio/'));
      });
  }
}
