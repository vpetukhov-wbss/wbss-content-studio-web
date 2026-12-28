import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { timeout } from 'rxjs';

export type Provider = 'elevenlabs' | 'cakeshop';
export interface VoiceChoice {
  id: string;
  name: string;
}
export interface VoiceSettings {
  bgVoice: string;
  enVoice: string;
  characterLimit: number;
  consent: boolean;
}
export interface ShopSettings {
  origin: string;
  productId: number;
  isolated: boolean;
}
export interface Integrations {
  version: string;
  characters: number;
  elevenLabs: VoiceSettings & {
    hasKey: boolean;
    managed: boolean;
    model: string;
    verifiedAt: string | null;
  };
  cakeShop: ShopSettings & {
    origins: string[];
    configured: boolean;
    managed: boolean;
    hasSession: boolean;
    expiresAt: string | null;
  };
}

const base = '/api/v1/admin/integrations';

@Injectable({ providedIn: 'root' })
export class IntegrationsService {
  private readonly http = inject(HttpClient);

  read() {
    return this.http.get<Integrations>(base).pipe(timeout(12000));
  }
  voices(version: string, apiKey: string) {
    return this.http.post<VoiceChoice[]>(base + '/elevenlabs/voices', { version, apiKey }).pipe(timeout(24000));
  }
  saveVoice(version: string, apiKey: string, options: VoiceSettings) {
    return this.http.put<Integrations>(base + '/elevenlabs', { version, apiKey, ...options }).pipe(timeout(24000));
  }
  saveShop(version: string, options: ShopSettings) {
    return this.http.put<Integrations>(base + '/cakeshop', { version, ...options }).pipe(timeout(12000));
  }
  check(version: string) {
    return this.http.post<{ status: string }>(base + '/cakeshop/check', { version }).pipe(timeout(38000));
  }
  signIn(version: string, login: { email: string; password: string } | { challengeId: string; code: string }) {
    return this.http.post<Integrations | { challengeId: string }>(
      base + '/cakeshop/login', { version, ...login }
    ).pipe(timeout(85000));
  }
  disconnect(version: string, provider: Provider) {
    return this.http.post<Integrations>(base + '/' + provider + '/disconnect', { version }).pipe(timeout(12000));
  }
}
