import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, tap, timeout } from 'rxjs';

const url = '/api/v1/session';
interface Session {
  workspaceId: string | null;
  workspaces: { id: string; name: string }[];
  provider: 'local' | 'oidc';
  csrf: string;
  canEdit: boolean;
  canManageIntegrations?: boolean;
}

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  readonly current = signal<Session | null>(null);
  readonly active = computed(() =>
    this.current()?.workspaces.find((w) => w.id === this.current()?.workspaceId)
  );
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly notice = signal(
    location.search.includes('signin=') ? 'Входът не беше завършен. Проверете достъпа си.' : ''
  );
  readonly preview = signal(false);
  readonly unlocked = computed(() => !!this.active() || this.preview());

  async refresh() {
    this.failed.set(false);
    try {
      const session = await firstValueFrom(this.http.get<Session>(url).pipe(timeout(7000)));
      if (
        !session.csrf ||
        !Array.isArray(session.workspaces) ||
        !['oidc', 'local'].includes(session.provider)
      )
        throw Error();
      this.current.set(session);
    } catch {
      this.current.set(null);
      this.failed.set(true);
    }
  }

  async submit(action: 'local' | 'workspace' | 'logout', body: unknown) {
    if (this.busy()) return;
    this.busy.set(true);
    this.notice.set('');
    try {
      await firstValueFrom(this.http.post(url + '/' + action, body).pipe(timeout(12000)));
      if (action !== 'local') {
        this.current.set(null);
        location.replace('/studio/start');
        return;
      }
      await this.refresh();
    } catch (e) {
      this.notice.set(
        e instanceof HttpErrorResponse && e.status === 429
          ? 'Твърде много опити. Опитайте отново след минута.'
          : action === 'local'
            ? 'Кодът не е приет. Проверете файла login.env и опитайте отново.'
            : 'Действието не е разрешено. Проверете сесията си.'
      );
      await this.refresh();
    } finally {
      this.busy.set(false);
    }
  }
}

export const sessionHeaders: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const session = inject(SessionService);
  const token = session.current()?.csrf;
  const request =
    token && !['GET', 'HEAD'].includes(req.method)
      ? req.clone({ setHeaders: { 'X-Studio-Request': '1', 'X-Studio-CSRF': token } })
      : req;
  return next(request).pipe(
    tap({
      error: (e: unknown) => {
        if (e instanceof HttpErrorResponse && e.status === 401 && !req.url.startsWith(url)) {
          session.notice.set('Сесията изтече или достъпът е променен. Влезте отново.');
          session.current.set(null);
          void session.refresh();
        }
      },
    })
  );
};
