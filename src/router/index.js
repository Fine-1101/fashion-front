import { createRouter, createWebHistory } from 'vue-router'
import Workbench from '../views/Workbench.vue'

const routes = [
  { path: '/', redirect: '/workbench' },
  { path: '/workbench', component: Workbench },
  { path: '/copywriting', component: () => import('../views/copywriting/Copywriting.vue') },
  { path: '/images', component: () => import('../views/image/Images.vue') },
  { path: '/documents', component: () => import('../views/document/Documents.vue') },
  { path: '/trace', component: () => import('../views/verification/Trace.vue') },
  { path: '/verification', component: () => import('../views/verification/Verification.vue') },
  { path: '/test-form', component: () => import('../views/copywriting/TestForm.vue') },
]
export default createRouter({ history: createWebHistory(), routes })
