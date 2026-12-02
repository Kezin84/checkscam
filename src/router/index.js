import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import { applyClientSeo } from '@/composables/useSiteSeo'

const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { title: 'CHECK LỪA ĐẢO: Tra cứu Shop Việt tại Philippines & Danh sách lừa đảo' }
  },
  {
    path: '/shops/:slug?',
    name: 'shops',
    component: () => import('@/views/TrustedShopsView.vue'),
    meta: { title: 'Shop uy tín tại Philippines — CHECK LỪA ĐẢO' }
  },
  {
    path: '/alerts/:id?',
    name: 'alerts',
    component: () => import('@/views/AlertsView.vue'),
    meta: { title: 'Danh sách lừa đảo cộng đồng Việt tại Philippines — CHECK LỪA ĐẢO' }
  },
  {
    path: '/report',
    name: 'report',
    component: () => import('@/views/SubmitReportView.vue'),
    meta: { title: 'Gửi hồ sơ tố cáo lừa đảo — CHECK LỪA ĐẢO' }
  },
  {
    path: '/register-shop',
    name: 'register-shop',
    component: () => import('@/views/SubmitShopView.vue'),
    meta: { title: 'Đăng ký Shop uy tín lên web — CHECK LỪA ĐẢO' }
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('@/views/AdminView.vue'),
    meta: { title: 'Quản trị hệ thống — CHECK LỪA ĐẢO' }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

let currentIsShopModal = false
let prevWasShopModal = false

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (to.name === 'shops' && from.name === 'shops' && (currentIsShopModal || prevWasShopModal)) {
      return false
    }
    if (savedPosition) return savedPosition
    if (to.path === from.path && to.query.q !== from.query.q) return false
    return { top: 0 }
  }
})

router.beforeEach(() => {
  prevWasShopModal = currentIsShopModal
})

router.afterEach((to) => {
  currentIsShopModal = Boolean(typeof window !== 'undefined' && window.history.state?.shopModal)
  applyClientSeo({
    routeName: String(to.name || 'home'),
    path: to.path || '/'
  })
})

export default router
