<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import TrustedShopForm from '@/components/TrustedShopForm.vue'
import CopyButton from '@/components/CopyButton.vue'
import { submitUserPendingShop } from '@/services/repository'
import { useSiteSeo } from '@/composables/useSiteSeo'

const router = useRouter()
const { contactTelegram } = useSiteSeo()

const submitting = ref(false)
const submittedOrder = ref(null) // { id, orderCode, shopName }
const submitError = ref('')
const formResetKey = ref(0)

const quickApproveText = computed(() => {
  if (!submittedOrder.value) return ''
  const code = String(submittedOrder.value.orderCode || submittedOrder.value.id || '').trim()
  const name = String(submittedOrder.value.shopName || '').trim()
  return `Duyệt đơn: ${code}-${name}`
})

const telegramQuickApproveUrl = computed(() => {
  const baseUrl = String(contactTelegram.value?.url || 'https://t.me/dakv88')
    .trim()
    .replace(/\?.*$/, '')
    .replace(/\/+$/, '')
  const text = quickApproveText.value
  if (!text) return baseUrl
  return `${baseUrl}?text=${encodeURIComponent(text)}`
})

async function handleCreatePendingShop(payload) {
  submitting.value = true
  submitError.value = ''
  try {
    const res = await submitUserPendingShop(payload)
    submittedOrder.value = res
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (err) {
    const rawMsg = String(err?.message || '')
    if (/permission_denied/i.test(rawMsg)) {
      submitError.value =
        'Hệ thống đang cập nhật quyền tiếp nhận đơn đăng ký mới. Vui lòng thử lại sau ít phút hoặc nhắn trực tiếp Telegram quản trị viên.'
    } else {
      submitError.value =
        rawMsg || 'Không thể gửi đơn đăng ký Shop lúc này. Vui lòng kiểm tra kết nối mạng và thử lại.'
    }
  } finally {
    submitting.value = false
  }
}

function registerAnother() {
  submittedOrder.value = null
  submitError.value = ''
  formResetKey.value += 1
}
</script>

<template>
  <section class="section shop-register-page">
    <div class="wrap">
      <div class="shop-register-page__head">
        <span class="label">Danh bạ Shop Việt uy tín tại Philippines</span>
        <h1>Đăng ký đưa Shop lên web</h1>
        <p class="muted measure">
          Điền đầy đủ thông tin Shop, tài khoản ngân hàng chính chủ, kênh mạng xã hội chính thức và hình ảnh giới thiệu. Sau khi gửi, bấm nút <strong>Duyệt nhanh</strong> để nhắn trực tiếp quản trị viên đối chiếu và kích hoạt danh thiếp Shop trên hệ thống.
        </p>
      </div>

      <!-- Confirmation after Firebase RTDB write -->
      <div v-if="submittedOrder" class="card confirmation-card" role="status">
        <span class="stamp stamp--verified">Đã tiếp nhận vào hàng chờ duyệt</span>
        <h2>Đơn đăng ký shop "{{ submittedOrder.shopName }}" đã được gửi thành công.</h2>
        <p class="muted measure">
          Mã đơn của bạn là <strong class="mono confirmation-code">{{ submittedOrder.orderCode }}</strong>.
          Để quản trị viên xác minh và đưa shop lên web sớm nhất, hãy bấm nút <strong>Duyệt nhanh</strong> bên dưới để mở Telegram kèm sẵn cú pháp đối chiếu.
        </p>

        <div class="quick-syntax-box">
          <div class="quick-syntax-box__text">
            <span class="label">Cú pháp duyệt nhanh gửi qua Telegram ({{ contactTelegram.displayHandle }})</span>
            <code class="mono quick-syntax-box__code">{{ quickApproveText }}</code>
          </div>
          <CopyButton
            :value="quickApproveText"
            label="Copy cú pháp"
            copied-label="Đã copy"
          />
        </div>

        <div class="btn-row">
          <a
            :href="telegramQuickApproveUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn--primary quick-approve-btn"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="11.5" fill="#FFFFFF" />
              <path
                fill="#24A1DE"
                d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"
              />
            </svg>
            <span>Duyệt nhanh qua Telegram</span>
          </a>

          <RouterLink to="/shops" class="btn btn--secondary">
            Xem danh bạ Shop uy tín
          </RouterLink>

          <button type="button" class="btn btn--secondary" @click="registerAnother">
            Đăng ký thêm Shop khác
          </button>
        </div>
      </div>

      <template v-else>
        <div v-if="submitError" class="error-banner" role="alert">
          {{ submitError }}
        </div>

        <TrustedShopForm
          :key="formResetKey"
          mode="public"
          :submitting="submitting"
          submit-label="Gửi đăng ký Shop chờ duyệt"
          @submit="handleCreatePendingShop"
          @cancel="router.push('/shops')"
        />
      </template>
    </div>
  </section>
</template>

<style scoped>
.shop-register-page {
  min-height: calc(100svh - var(--nav));
}

.shop-register-page__head {
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  margin-bottom: var(--s-6);
}

.confirmation-card {
  max-width: 780px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--s-4);
  padding: var(--s-7);
}

.confirmation-code {
  display: inline-block;
  padding: 2px 8px;
  border-radius: var(--r-sm);
  background: var(--p-accent-soft);
  color: var(--p-accent);
  font-weight: 700;
}

.quick-syntax-box {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--r-md);
  border: 1px solid rgba(13, 116, 128, 0.25);
  background: var(--p-surface);
}

.quick-syntax-box__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.quick-syntax-box__code {
  font-size: 15px;
  font-weight: 600;
  color: var(--p-ink);
  word-break: break-word;
}

.quick-approve-btn {
  background: #1b87c4;
  border-color: #1b87c4;
}

@media (hover: hover) and (pointer: fine) {
  .quick-approve-btn:hover {
    background: #146ea3;
    border-color: #146ea3;
  }
}

.error-banner {
  padding: 14px 18px;
  border-radius: var(--r-md);
  background: var(--p-danger-bg);
  border: 1px solid var(--p-danger-line);
  color: var(--p-danger);
  font-size: var(--t-small);
  font-weight: 500;
  margin-bottom: var(--s-5);
}

@media (max-width: 639px) {
  .confirmation-card {
    padding: var(--s-5);
  }
  .quick-approve-btn {
    width: 100%;
  }
}
</style>
