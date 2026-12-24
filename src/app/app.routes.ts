import { Routes } from '@angular/router';
import type { IntegrationsComponent } from './features/integrations/integrations.component';
import type { EditorComponent } from './features/editor/editor.component';

export const routes: Routes = [
  {
    path: 'studio/:id',
    loadComponent: () => import('./features/editor/editor.component').then((m) => m.EditorComponent),
    canDeactivate: [(page: EditorComponent) => page.canLeave()],
  },
  {
    path: 'projects',
    loadComponent: () => import('./features/library/library.component').then((m) => m.LibraryComponent),
  },
  {
    path: 'templates',
    loadComponent: () => import('./features/library/library.component').then((m) => m.LibraryComponent),
    data: { templates: true },
  },
  {
    path: 'reviews',
    loadComponent: () => import('./features/reviews/reviews.component').then((m) => m.ReviewsComponent),
  },
  {
    path: 'produce',
    loadComponent: () => import('./features/produce/produce.component').then((m) => m.ProduceComponent),
  },
  {
    path: 'admin/integrations',
    loadComponent: () =>
      import('./features/integrations/integrations.component').then((m) => m.IntegrationsComponent),
    canDeactivate: [(page: IntegrationsComponent) => page.canLeave()],
  },
  { path: '**', redirectTo: 'studio/start' },
];
