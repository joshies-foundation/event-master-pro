import { Routes } from '@angular/router';

const profileRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./profile-page/profile-page.component'),
    data: { pageAnimationLayer: 0 },
  },
];

export default profileRoutes;
