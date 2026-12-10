import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'

// Hash routing: a plain static file server does not redirect sub-paths to index.html.
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: HomeView },
    { path: '/practice/:category', component: () => import('./views/PracticeView.vue') },
    { path: '/programme/:id', component: () => import('./views/PracticeView.vue') },
    { path: '/sight-reading', component: () => import('./views/SightReadingView.vue') },
    { path: '/free-play', component: () => import('./views/FreePlayView.vue') },
    { path: '/stats', component: () => import('./views/StatsView.vue') },
    { path: '/reference', component: () => import('./views/ReferenceView.vue') },
    { path: '/settings', component: () => import('./views/SettingsView.vue') },
  ],
})
