import { SessionService } from './session.service';
import { SignInComponent } from './sign-in.component';
import { Component, computed, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { catchError, filter, of, switchMap, timer } from 'rxjs';
import { NbIconModule, NbLayoutModule, NbMenuModule, NbSidebarModule } from '@nebular/theme';
import { ProjectsService } from './projects.service';

@Component({
  selector: 'studio-root',
  imports: [
    SignInComponent,
    RouterOutlet,
    RouterLink,
    NbLayoutModule,
    NbSidebarModule,
    NbMenuModule,
    NbIconModule,
  ],
  templateUrl: './shell.component.html',
})
export class ShellComponent {
  readonly session = inject(SessionService);
  async switchTo(id: string | null) {
    this.menu.set(false);
    if (this.router.url !== '/projects' && !(await this.router.navigateByUrl('/projects'))) return;
    if (id) await this.session.submit('workspace', { workspaceId: id });
    else await this.session.submit('logout', {});
  }
  readonly items = computed(() => [
    { title: 'Редактор', icon: 'film-outline', link: '/studio/start', pathMatch: 'prefix' as const },
    { title: 'Създай видео', icon: 'video-outline', link: '/produce' },
    { title: 'Моите проекти', icon: 'folder-outline', link: '/projects' },
    { title: 'Записи от рънъра', icon: 'layers-outline', link: '/reviews' },
    { title: 'Шаблони', icon: 'grid-outline', link: '/templates' },
    ...(this.session.current()?.canManageIntegrations
      ? [{ title: 'Интеграции', icon: 'settings-2-outline', link: '/admin/integrations' }]
      : []),
  ]);
  readonly ready = signal<boolean | null>(null);
  readonly menu = signal(false);
  readonly editing = signal(true);
  private readonly projects = inject(ProjectsService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  ngOnInit() {
    void this.session.refresh();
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
