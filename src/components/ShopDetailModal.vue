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
const nameParts = computed(() => {
  const full = String(props.shop?.shopName || '').trim()
  if (!full) return { lead: '', tail: '', keepTailTogether: false }
  const idx = full.lastIndexOf(' ')
  if (idx === -1) {
    return { lead: '', tail: full, keepTailTogether: full.length <= 20 }
  }
  const tail = full.slice(idx + 1)
  return {
    lead: full.slice(0, idx + 1),
    tail,
    keepTailTogether: tail.length <= 20
  }
})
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
            <span class="shop-modal__title">
              <template v-if="nameParts.lead">{{ nameParts.lead }}</template><span
                :class="{ 'shop-modal__title-tail': nameParts.keepTailTogether }"
              >{{ nameParts.tail }}&#8288;<span
                v-if="isVerified"
                class="shop-modal__tick"
                title="Shop đã xác minh"
                aria-label="Shop đã xác minh"
              >
                <svg viewBox="0 0 20 20" width="26" height="26" fill="none" aria-hidden="true">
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
              </span></span>
            </span>
          </div>
          <div class="shop-modal__bar-actions">
            <CopyButton
              v-if="shareUrl"
              :value="shareUrl"
              label="Copy link"
              copied-label="Đã chép link"
              icon="link"
              class="shop-modal__copy"
            />
            <button
              type="button"
              class="modal-close-x shop-modal__close"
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
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  background: linear-gradient(135deg, #0b4f5c 0%, #0d7480 58%, #0a5e68 100%);
  border-bottom: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 2px 12px rgba(11, 79, 92, 0.18);
}

.shop-modal__head-info {
  grid-column: 2;
  justify-self: center;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  text-align: center;
}

.shop-modal__bar-actions {
  grid-column: 3;
  justify-self: end;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.shop-modal__title {
  font-size: clamp(22px, 1.9vw, 26px);
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #ffffff;
  line-height: 1.25;
}

.shop-modal__title-tail {
  white-space: nowrap;
}

.shop-modal__tick {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: 7px;
  vertical-align: -5px;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.2));
}

.shop-modal__bar :deep(.shop-modal__copy) {
  background: rgba(255, 255, 255, 0.16);
  border-color: rgba(255, 255, 255, 0.34);
  color: #ffffff;
}

.shop-modal__bar :deep(.shop-modal__copy:hover) {
  background: rgba(255, 255, 255, 0.26);
  border-color: rgba(255, 255, 255, 0.6);
}

.shop-modal__bar :deep(.shop-modal__copy.is-copied) {
  background: #dcfce7;
  border-color: #86efac;
  color: #065f46;
}

.shop-modal__close {
  background: rgba(255, 255, 255, 0.94);
  border-color: rgba(255, 255, 255, 0.94);
}
</style>
