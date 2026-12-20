import { Component, ElementRef, effect, input, viewChild, signal } from '@angular/core';
import { Language, Layout, Theme, Scene } from '../../core/story';
import { paint, fontsReady } from './frame';

@Component({
  selector: 'studio-frame',
  template: '<canvas #surface role="img" [attr.aria-label]="scene()[lang()].heading"></canvas>',
  styles: ':host, canvas {display:block; width:100%; height:100%} canvas{object-fit:contain}',
})
export class FrameComponent {
  readonly scene = input.required<Scene>();
  readonly lang = input.required<Language>();
  readonly layout = input.required<Layout>();
  readonly theme = input.required<Theme>();
  readonly index = input.required<number>();
  readonly count = input.required<number>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('surface');
  private readonly ready = signal(false);
  private readonly render = effect(() => {
    if (this.ready())
      paint(
        this.canvas().nativeElement,
        this.scene(),
        this.lang(),
        this.layout(),
        this.theme(),
        this.index(),
        this.count()
      );
  });
  ngOnInit() {
    void fontsReady().finally(() => this.ready.set(true));
  }
}
