import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NbButtonModule, NbIconModule } from '@nebular/theme';
import { firstValueFrom, Observable } from 'rxjs';
import { SessionService } from '../../core/session.service';
import { integrationMessages, shopCheckNotice } from '../../core/integration-messages';
import { Integrations, IntegrationsService, Provider, VoiceChoice } from './integrations.service';

type Area = Provider | 'page';
type Notice = { text: string; error: boolean };

@Component({
  selector: 'studio-integrations',
  templateUrl: './integrations.component.html',
  styleUrl: './integrations.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, ReactiveFormsModule, NbButtonModule, NbIconModule],
})
export class IntegrationsComponent {
  private readonly api = inject(IntegrationsService);
  private readonly destroy = inject(DestroyRef);
  private readonly forms = inject(NonNullableFormBuilder);
  private readonly key = viewChild<ElementRef<HTMLInputElement>>('apiKey');
  private readonly password = viewChild<ElementRef<HTMLInputElement>>('password');
  private readonly code = viewChild<ElementRef<HTMLInputElement>>('code');
  readonly session = inject(SessionService);
  readonly settings = signal<Integrations | null>(null);
  readonly choices = signal<VoiceChoice[]>([]);
  readonly challenge = signal('');
  readonly busy = signal('');
  readonly conflict = signal(false);
  readonly confirming = signal<Provider | null>(null);
  readonly notices = signal<Partial<Record<Area, Notice>>>({});
  readonly voice = this.forms.group({ bgVoice: '', enVoice: '', characterLimit: 0, consent: false });
  readonly shop = this.forms.group({ origin: '', productId: 0, isolated: false });

  constructor() {
    if (this.session.current()?.canManageIntegrations) this.load();
  }

  canLeave() {
    if (this.destroy.destroyed || !this.session.current()?.canManageIntegrations) return true;
    return !this.voice.dirty && !this.shop.dirty && !this.key()?.nativeElement.value &&
      !this.password()?.nativeElement.value && !this.challenge() ||
      window.confirm('Да излезете от настройките? Незапазените промени ще се загубят.');
  }

  private notify(area: Area, text: string, error = false) {
    this.notices.update((state) => ({ ...state, [area]: { text, error } }));
  }

  private async request<T>(area: Area, action: string, operation: Observable<T>, apply: (data: T) => void) {
    if (this.busy()) return;
    this.busy.set(action);
    this.confirming.set(null);
    this.notify(area, '');
    try {
      const result = await firstValueFrom(operation.pipe(takeUntilDestroyed(this.destroy)));
      if (!this.destroy.destroyed) apply(result);
    } catch (error) {
      if (this.destroy.destroyed) return;
      const response = error instanceof HttpErrorResponse ? error : null;
      const reason = response?.error?.title;
      if (reason === 'settings_changed') this.conflict.set(true);
      if (action === 'login') this.challenge.set('');
      if (action === 'discover' || action === 'voice') {
        const key = this.key()?.nativeElement;
        if (key) key.value = '';
        this.choices.set([]);
      }
      const fallback = response?.status === 429 ? 'Изчакайте малко преди следващата проверка.'
        : response?.status === 403 ? 'Липсват администраторски права или сесията е изтекла.'
        : 'Няма потвърждение от сървъра. Обновете настройките преди повторен опит.';
      const note = action === 'voice' || action === 'discover'
        ? ' Ако сменяте ключа, въведете го отново.' : '';
      this.notify(area, (integrationMessages[reason] || fallback) + note, true);
    } finally {
      this.busy.set('');
    }
  }

  private update(data: Integrations, area: Area) {
    if (!data.version || !data.elevenLabs || !data.cakeShop) throw Error();
    this.settings.set(data);
    this.challenge.set('');
    if (area !== 'cakeshop') {
      this.voice.reset(data.elevenLabs);
      const key = this.key()?.nativeElement;
      if (key) key.value = '';
      this.choices.set([]);
    }
    if (area !== 'elevenlabs') {
      this.shop.reset(data.cakeShop);
      const password = this.password()?.nativeElement;
      if (password) password.value = '';
    }
  }

  load() {
    if (this.settings() && !this.canLeave()) return;
    void this.request('page', 'load', this.api.read(), (data) => {
      this.update(data, 'page');
      this.notices.set({});
      this.conflict.set(false);
    });
  }

  keyChanged() {
    this.choices.set([]);
    this.notify('elevenlabs', '');
  }

  discover(version: string, key: HTMLInputElement) {
    if (!key.reportValidity()) return;
    this.choices.set([]);
    void this.request('elevenlabs', 'discover', this.api.voices(version, key.value.trim()), (choices) => {
      this.choices.set(choices);
      if (!choices.length) this.notify('elevenlabs', 'Няма намерени гласове. Въведете ID от ElevenLabs.');
    });
  }

  saveVoice(version: string, key: HTMLInputElement) {
    const input = this.api.saveVoice(version, key.value.trim(), this.voice.getRawValue());
    key.value = '';
    void this.request('elevenlabs', 'voice', input, (data) => {
      this.update(data, 'elevenlabs');
      this.notify('elevenlabs', 'Двата гласа са проверени и запазени.');
    });
  }

  saveShop(version: string) {
    void this.request('cakeshop', 'shop', this.api.saveShop(version, this.shop.getRawValue()), (data) => {
      this.update(data, 'cakeshop');
      this.notify('cakeshop', data.cakeShop.isolated
        ? 'Настройките са запазени. Проверете магазина или влезте като продавач.'
        : 'Продуктът е запазен. Входът и записът са изключени.');
    });
  }

  shopChanged() {
    this.challenge.set('');
    this.notify('cakeshop', '');
  }

  checkShop(version: string) {
    void this.request('cakeshop', 'check', this.api.check(version), (result) => {
      const notice = shopCheckNotice(result?.status);
      this.notify('cakeshop', notice.text, notice.error);
    });
  }

  login(version: string, email: string, secret: HTMLInputElement) {
    const input = this.challenge()
      ? { challengeId: this.challenge(), code: secret.value }
      : { email: email.trim(), password: secret.value };
    secret.value = '';
    void this.request('cakeshop', 'login', this.api.signIn(version, input), (result) => {
      if ('challengeId' in result) {
        this.challenge.set(result.challengeId);
        setTimeout(() => this.code()?.nativeElement.focus());
      } else {
        this.update(result, 'cakeshop');
        this.notify('cakeshop', 'Тестовият продавач е свързан. Правата за поръчки са проверени.');
      }
    });
  }

  disconnect(version: string, provider: Provider) {
    void this.request(provider, 'disconnect', this.api.disconnect(version, provider), (data) => {
      this.update(data, provider);
      this.notify(provider, 'Връзката е премахната от Studio.');
    });
  }
}
