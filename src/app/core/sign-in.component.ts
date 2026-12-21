import { Component, inject } from '@angular/core';
import { NbButtonModule, NbIconModule, NbInputModule } from '@nebular/theme';
import { SessionService } from './session.service';

@Component({
  selector: 'studio-sign-in',
  imports: [NbButtonModule, NbIconModule, NbInputModule],
  templateUrl: './sign-in.component.html',
  styleUrl: './sign-in.component.scss',
})
export class SignInComponent {
  readonly session = inject(SessionService);
  async enter(e: Event, input: HTMLInputElement) {
    e.preventDefault();
    const code = input.value.trim().replace(/^Studio__LocalKey=/, '');
    input.value = '';
    await this.session.submit('local', { code });
    if (!this.session.unlocked()) input.focus();
  }
}
