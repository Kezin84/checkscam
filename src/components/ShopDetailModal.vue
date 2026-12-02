<script setup>
import { computed, watch, onMounted, onBeforeUnmount } from 'vue'
import CopyButton from './CopyButton.vue'
import ShopDossierCard from './ShopDossierCard.vue'
import { getShopPublicSegment } from '@/utils/normalize'

const props = defineProps({
  shop: {
    type: Object,
    default: null
  },
  matchInfo: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['close'])

const isOpen = computed(() => Boolean(props.shop))
const isVerified = computed(() => props.shop?.verified !== false)
const galleryCount = computed(() =>
  Array.isArray(props.shop?.galleryImages) ? props.shop.galleryImages.filter(Boolean).length : 0
)

const shareUrl = computed(() => {
  const segment = getShopPublicSegment(props.shop)
  if (!segment || typeof window === 'undefined') return ''
  return `${window.location.origin}/shops/${encodeURIComponent(segment)}`
})

function closeModal() {
  emit('close')
}

function onGlobalKeydown(e) {
  if (e.key !== 'Escape' || !isOpen.value) return
  if (typeof document !== 'undefined' && document.querySelector('.lightbox')) return
  closeModal()
}

watch(
  isOpen,
  (open) => {
    if (typeof document === 'undefined') return
    document.body.style.overflow = open ? 'hidden' : ''
  },
  { immediate: true }
)

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  if (isOpen.value && typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="shop"
      class="shop-modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="`Chi tiết shop ${shop.shopName}`"
      @click.self="closeModal"
    >
      <div class="shop-modal" :class="{ 'shop-modal--no-gallery': galleryCount === 0 }">
        <div class="shop-modal__bar">
          <div class="shop-modal__head-info">
            <span class="shop-modal__title">{{ shop.shopName }}</span>
            <span
              v-if="isVerified"
              class="shop-modal__tick"
              title="Shop đã xác minh"
              aria-label="Shop đã xác minh"
            >
              <svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true">
                <path
                  d="M10 1.4L12.3 2.8L14.9 2.6L16.1 5L18.4 6.3L18.1 8.9L19.4 11.2L17.6 13.1L17.4 15.7L14.9 16.5L13.3 18.6L10.7 17.9L8.3 19.1L6.3 17.3L3.7 17.2L3 14.7L1 13L1.8 10.5L0.9 8L2.9 6.3L3.4 3.7L6 3.3L7.8 1.5L10 1.4Z"
                  fill="#1877F2"
                />
                <path
                  d="M6.7 10.3L8.9 12.5L13.6 7.7"
                  stroke="#ffffff"
                  stroke-width="2.1"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </span>
            <span v-if="shop.category" class="shop-modal__cat">{{ shop.category }}</span>
          </div>
          <div class="shop-modal__bar-actions">
            <CopyButton
              v-if="shareUrl"
              :value="shareUrl"
              label="Copy link"
              copied-label="Đã chép link"
              icon="link"
            />
            <button
              type="button"
              class="modal-close-x"
              aria-label="Đóng chi tiết shop"
              title="Đóng (Esc)"
              @click="closeModal"
            >
              <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
                <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </svg>
            </button>
          </div>
        </div>
        <ShopDossierCard
          :shop="shop"
          :match-info="matchInfo"
          :expandable="false"
          in-modal
        />
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.shop-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 75;
  background: rgba(16, 25, 29, 0.72);
  display: flex;
  align-items: stretch;
  justify-content: stretch;
  padding: 0;
}

.shop-modal {
  width: 100%;
  height: 100svh;
  max-height: 100svh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  background: #f3f6f8;
  border: none;
  border-radius: 0;
  box-shadow: none;
}

.shop-modal--no-gallery {
  width: 100%;
}

.shop-modal :deep(.shop-card--in-modal) {
  flex: 1;
}

.shop-modal__bar {
  position: sticky;
  top: 0;
  z-index: 15;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--p-line);
}

.shop-modal__head-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.shop-modal__bar-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.shop-modal__title {
  font-size: 16px;
  font-weight: 700;
  color: var(--p-ink);
}

.shop-modal__tick {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transform: translateY(1px);
}

.shop-modal__cat {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--p-accent-soft);
  border: 1px solid rgba(13, 116, 128, 0.2);
  font-size: 12px;
  font-weight: 600;
  color: var(--p-accent);
}
</style>
