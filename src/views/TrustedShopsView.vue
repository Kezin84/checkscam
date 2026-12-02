<script>
const PAGE_SESSION_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
</script>

<script setup>
import { ref, computed, watch, defineAsyncComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  useRepository,
  fetchShopsPage,
  fetchShopBySlugOrId,
  searchRecordsOnServer
} from '@/services/repository'
import { useServerFeed } from '@/composables/useServerFeed'
import { useSiteSeo } from '@/composables/useSiteSeo'
import { getShopPublicSegment, normalizeShopSlug } from '@/utils/normalize'
import CategorySelect from '@/components/CategorySelect.vue'

const ShopDossierCard = defineAsyncComponent(() => import('@/components/ShopDossierCard.vue'))
const ShopDetailModal = defineAsyncComponent(() => import('@/components/ShopDetailModal.vue'))

const route = useRoute()
const router = useRouter()
const { siteMeta } = useRepository()
const { contactTelegram, applyClientSeo } = useSiteSeo()
const activeCategory = ref('all')

const routeSlug = computed(() =>
  String(route.params.slug || route.params.id || route.query.id || '').trim()
)

// Spotlight state (direct visit / F5 reload to /shops/:slug)
const spotlightParam = ref('')
const sharedShop = ref(null)
const sharedLoading = ref(false)

// Modal state (opened by clicking a shop card inside /shops)
const modalShop = ref(null)
const modalPushedHistory = ref(false)
const modalShopCache = new Map()
let routeReqId = 0

function isCurrentNavShopModal() {
  return (
    typeof window !== 'undefined' &&
    window.history.state?.shopModal === true &&
    window.history.state?.modalSession === PAGE_SESSION_ID
  )
}

function cacheShop(shop) {
  if (!shop || typeof shop !== 'object') return
  if (shop.id) modalShopCache.set(String(shop.id), shop)
  const slug = normalizeShopSlug(shop.slug || '')
  if (slug) modalShopCache.set(slug, shop)
  if (Array.isArray(shop.previousSlugs)) {
    for (const prev of shop.previousSlugs) {
      const cleanPrev = normalizeShopSlug(prev)
      if (cleanPrev) modalShopCache.set(cleanPrev, shop)
    }
  }
}

function findShopInMemory(param) {
  if (!param) return null
  const normalized = normalizeShopSlug(param)
  if (modalShopCache.has(param)) return modalShopCache.get(param)
  if (normalized && modalShopCache.has(normalized)) return modalShopCache.get(normalized)

  if (sharedShop.value) {
    const seg = getShopPublicSegment(sharedShop.value)
    if (sharedShop.value.id === param || seg === param || (normalized && seg === normalized)) {
      return sharedShop.value
    }
  }

  for (const item of visibleShops.value) {
    const seg = getShopPublicSegment(item)
    if (item.id === param || seg === param || (normalized && seg === normalized)) {
      return item
    }
  }
  return null
}

function openShopModal(shop) {
  if (!shop) return
  const segment = getShopPublicSegment(shop)
  cacheShop(shop)

  // If already viewing this exact shop in Spotlight, expand into modal without duplicating history entry
  if (segment && segment === routeSlug.value && !isCurrentNavShopModal()) {
    modalShop.value = shop
    modalPushedHistory.value = false
    return
  }

  modalShop.value = shop
  modalPushedHistory.value = true
  if (segment) {
    router.push({
      name: 'shops',
      params: { slug: segment },
      state: {
        shopModal: true,
        modalSession: PAGE_SESSION_ID
      }
    })
  }
}

function closeShopModal() {
  if (modalPushedHistory.value && isCurrentNavShopModal()) {
    router.back()
    return
  }
  modalShop.value = null
  modalPushedHistory.value = false
  if (isCurrentNavShopModal()) {
    router.replace('/shops')
  }
}

const dbCategories = computed(() => siteMeta.value.shopCategories || [])

watch(dbCategories, (list) => {
  if (activeCategory.value === 'all') return
  const exists = list.some((c) => c.label.toLowerCase() === activeCategory.value.toLowerCase())
  if (!exists) activeCategory.value = 'all'
})

const {
  items: visibleShops,
  loading,
  loadingMore,
  searching,
  hasMore,
  keyword,
  sentinelRef,
  loadNextPage,
  triggerSearchNow
} = useServerFeed({
  cacheKey: 'shops',
  batchSize: 6,
  filterRef: activeCategory,
  fetchPage: ({ batchSize, cursorKey, filter }) =>
    fetchShopsPage({ batchSize, cursorKey, category: filter }),
  searchFn: async (q, filter) => {
    const res = await searchRecordsOnServer(q, {
      includeReports: false,
      includeShops: true,
      category: filter
    })
    return res.shops.map((entry) => entry.item)
  }
})

watch(
  () => route.fullPath,
  async () => {
    const reqId = ++routeReqId
    const param = routeSlug.value

    // Branch A: Modal opened by clicking a shop card inside this page session
    if (isCurrentNavShopModal() && param) {
      modalPushedHistory.value = true
      let found = findShopInMemory(param)
      if (!found) {
        const res = await fetchShopBySlugOrId(param)
        if (reqId !== routeReqId) return
        found = res.shop
      }
      if (found) {
        cacheShop(found)
        modalShop.value = found
        const canonicalSeg = getShopPublicSegment(found)
        applyClientSeo({
          routeName: 'shops',
          path: `/shops/${encodeURIComponent(canonicalSeg)}`,
          dynamicType: 'shop',
          dynamicItem: found
        })
      } else {
        modalShop.value = null
      }
      return
    }

    // Branch B: Non-modal route (/shops list or direct visit Spotlight /shops/:slug)
    modalShop.value = null
    modalPushedHistory.value = false

    if (!param) {
      spotlightParam.value = ''
      sharedShop.value = null
      sharedLoading.value = false
      applyClientSeo({ routeName: 'shops', path: '/shops' })
      return
    }

    // Reuse already-loaded Spotlight shop if returning from a modal opened on a Spotlight page
    if (sharedShop.value) {
      const existingSeg = getShopPublicSegment(sharedShop.value)
      const normalizedParam = normalizeShopSlug(param)
      if (
        sharedShop.value.id === param ||
        existingSeg === param ||
        (normalizedParam && existingSeg === normalizedParam)
      ) {
        spotlightParam.value = existingSeg || param
        sharedLoading.value = false
        applyClientSeo({
          routeName: 'shops',
          path: `/shops/${encodeURIComponent(existingSeg || param)}`,
          dynamicType: 'shop',
          dynamicItem: sharedShop.value
        })
        return
      }
    }

    spotlightParam.value = param
    sharedLoading.value = true
    try {
      const { shop: found, matchedBy } = await fetchShopBySlugOrId(param)
      if (reqId !== routeReqId) return
      sharedShop.value = found

      if (found) {
        cacheShop(found)
        const canonicalSeg = getShopPublicSegment(found)
        if (
          canonicalSeg &&
          canonicalSeg !== param &&
          (matchedBy === 'redirect' || matchedBy === 'id' || matchedBy === 'slug-normalized')
        ) {
          spotlightParam.value = canonicalSeg
          router.replace({
            name: 'shops',
            params: { slug: canonicalSeg },
            query: route.query
          })
        }
        applyClientSeo({
          routeName: 'shops',
          path: `/shops/${encodeURIComponent(canonicalSeg || param)}`,
          dynamicType: 'shop',
          dynamicItem: found
        })
      } else {
        applyClientSeo({
          routeName: 'shops',
          path: route.path,
          dynamicType: null,
          dynamicItem: null
        })
      }
    } finally {
      if (reqId === routeReqId) sharedLoading.value = false
    }
  },
  { immediate: true }
)

const feedShops = computed(() => {
  if (!spotlightParam.value || !sharedShop.value?.id) return visibleShops.value
  return visibleShops.value.filter((shop) => shop.id !== sharedShop.value.id)
})
</script>

<template>
  <section class="section page-section">
    <div class="wrap">
      <!-- Shared Shop Spotlight (when opened directly via /shops/:slug) -->
      <div v-if="spotlightParam" class="shared-spotlight">
        <div class="shared-spotlight__bar">
          <span class="stamp stamp--verified">Danh thiếp Shop được chia sẻ</span>
          <button
            type="button"
            class="btn btn--secondary btn--sm"
            @click="router.push('/shops')"
          >
            Xem tất cả Shop uy tín
          </button>
        </div>

        <div v-if="sharedLoading" class="card skeleton-card" aria-busy="true">
          <div class="skeleton-line skeleton-line--lg"></div>
          <div class="skeleton-line skeleton-line--md"></div>
          <div class="skeleton-line skeleton-line--sm"></div>
        </div>

        <div v-else-if="sharedShop" class="shared-spotlight__card">
          <ShopDossierCard :shop="sharedShop" external-modal @open-modal="openShopModal" />
        </div>

        <div v-else class="card status-box">
          <h3>Không tìm thấy danh thiếp Shop này.</h3>
          <p class="muted">Liên kết có thể không chính xác hoặc hồ sơ đã được gỡ bỏ khỏi danh bạ.</p>
        </div>
      </div>

      <div class="page-head">
        <div class="page-head__copy">
          <span class="label">Danh bạ Shop uy tín tại Philippines</span>
          <h1>{{ spotlightParam && sharedShop ? 'Các Shop uy tín khác tại Philippines' : 'Shop uy tín đã xác minh tại Philippines' }}</h1>
          <p class="muted measure">
            Danh sách các Shop Việt hoạt động tại Philippines (đổi tiền Peso - VND, đồ ăn &amp; tạp hóa Việt, đặt vé, thuê Condo, trung gian giao dịch...) đã được xác minh kênh liên hệ chính thức và tài khoản nhận tiền chính chủ.
          </p>
        </div>
        <a
          :href="contactTelegram.url"
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn--secondary"
        >
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="11.5" fill="#FFFFFF" />
            <path
              fill="#24A1DE"
              d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"
            />
          </svg>
          <span>Liên hệ đưa shop lên web: <strong class="mono">{{ contactTelegram.displayHandle }}</strong></span>
        </a>
      </div>

      <div class="filter-bar">
        <div class="field filter-bar__search">
          <label for="shop-filter-q" class="field__label">Tìm theo tên shop, SĐT hoặc số tài khoản</label>
          <div class="search-pill">
            <svg class="search-pill__icon" viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true">
              <circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="1.7" />
              <path d="M13.5 13.5L17.5 17.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" />
            </svg>
            <input
              id="shop-filter-q"
              v-model="keyword"
              type="search"
              class="search-pill__input"
              placeholder="Nhập tên shop, chủ tài khoản, SĐT hoặc STK..."
              @keydown.enter.prevent="triggerSearchNow"
            />
          </div>
        </div>

        <div class="field filter-bar__select">
          <label for="shop-filter-cat" class="field__label">Lĩnh vực hoạt động</label>
          <CategorySelect
            input-id="shop-filter-cat"
            v-model="activeCategory"
            :categories="dbCategories"
            :total-count="siteMeta.shopsCount"
          />
        </div>
      </div>

      <div v-if="loading && visibleShops.length === 0" class="cards-grid" aria-busy="true">
        <div v-for="n in 4" :key="n" class="card skeleton-card">
          <div class="skeleton-line skeleton-line--lg"></div>
          <div class="skeleton-line skeleton-line--md"></div>
          <div class="skeleton-line skeleton-line--sm"></div>
        </div>
      </div>

      <template v-else-if="feedShops.length > 0">
        <div class="cards-grid">
          <ShopDossierCard
            v-for="shop in feedShops"
            :key="shop.id"
            :shop="shop"
            external-modal
            @open-modal="openShopModal"
          />
        </div>

        <div v-if="hasMore" ref="sentinelRef" class="lazy-more">
          <button
            type="button"
            class="btn btn--secondary btn--sm"
            :disabled="loadingMore"
            @click="loadNextPage"
          >
            {{ loadingMore ? 'Đang tải thêm...' : 'Hiển thị thêm shop xác minh' }}
          </button>
        </div>
      </template>

      <div v-else-if="searching" class="status-box">
        Đang tìm kiếm thêm trên hệ thống...
      </div>

      <div v-else-if="!spotlightParam || !sharedShop" class="card status-box">
        <h3>Không có hồ sơ shop nào phù hợp với bộ lọc hiện tại.</h3>
        <p class="muted">Thử xóa từ khóa tìm kiếm hoặc chuyển sang lĩnh vực khác.</p>
      </div>
    </div>

    <ShopDetailModal :shop="modalShop" @close="closeShopModal" />
  </section>
</template>

<style scoped>
.page-section {
  min-height: calc(100svh - var(--nav));
}

.shared-spotlight {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
  margin-bottom: var(--s-7);
  padding-bottom: var(--s-7);
  border-bottom: 1px solid var(--p-line-strong);
}

.shared-spotlight__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.shared-spotlight__card {
  max-width: 780px;
}

.page-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s-5);
  margin-bottom: var(--s-6);
}

.page-head__copy {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
}

.filter-bar {
  position: relative;
  z-index: 10;
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: var(--s-4);
  margin-bottom: var(--s-6);
}

.search-pill {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1.5px solid rgba(13, 116, 128, 0.34);
  background: var(--p-card);
  transition: border-color 140ms var(--ease), box-shadow 140ms var(--ease);
}

.search-pill:hover {
  border-color: rgba(13, 116, 128, 0.58);
}

.search-pill:focus-within {
  border-color: var(--p-accent);
  box-shadow: 0 0 0 3px rgba(13, 116, 128, 0.12);
}

.search-pill__icon {
  color: var(--p-accent);
  flex-shrink: 0;
}

.search-pill__input {
  flex: 1;
  min-width: 0;
  height: 44px;
  border: none;
  background: transparent;
  font-size: 16px;
  color: var(--p-ink);
}

.search-pill__input::placeholder {
  color: rgba(85, 100, 107, 0.72);
}

.search-pill__input:focus {
  outline: none;
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--s-5);
  align-items: start;
}

.skeleton-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 220px;
}

.skeleton-line {
  height: 16px;
  border-radius: var(--r-sm);
  background: var(--p-surface);
}

.skeleton-line--lg {
  width: 65%;
  height: 22px;
}

.skeleton-line--md {
  width: 85%;
}

.skeleton-line--sm {
  width: 45%;
}

.lazy-more {
  display: flex;
  justify-content: center;
  padding-top: var(--s-6);
}

.status-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: var(--s-6);
}

@media (max-width: 960px) {
  .filter-bar,
  .cards-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
