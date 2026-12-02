/**
 * Vercel Serverless Function: forward new pending trusted shop registrations to Telegram.
 */

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeAttr(value = '') {
  return escapeHtml(value).replace(/"/g, '&quot;')
}

function truncateText(text = '', maxLen = 500) {
  const clean = String(text || '').trim()
  if (clean.length <= maxLen) return clean
  return `${clean.slice(0, maxLen - 1)}…`
}

function resolveAdminUrl(req) {
  const origin = req.headers?.origin
  if (typeof origin === 'string' && /^https?:\/\//i.test(origin)) {
    return `${origin.replace(/\/+$/, '')}/admin?tab=pending-shops`
  }
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host
  if (typeof host === 'string' && host.trim()) {
    const proto = req.headers?.['x-forwarded-proto'] === 'http' ? 'http' : 'https'
    return `${proto}://${host.trim()}/admin?tab=pending-shops`
  }
  return ''
}

function formatShopTelegramMessage({ submissionId, orderCode, shop, adminUrl, submitterIp }) {
  const lines = ['🏪 <b>ĐƠN ĐĂNG KÝ SHOP UY TÍN MỚI</b>']
  const displayCode = String(orderCode || shop.orderCode || submissionId || '').trim()
  const shopName = String(shop.shopName || '').trim()

  if (displayCode) lines.push(`🆔 <b>Mã đơn:</b> <code>${escapeHtml(displayCode)}</code>`)
  if (shopName) lines.push(`🏬 <b>Tên Shop:</b> ${escapeHtml(shopName)}`)
  if (displayCode && shopName) {
    lines.push(
      `💬 <b>Cú pháp duyệt nhanh:</b> <code>${escapeHtml(`Duyệt đơn: ${displayCode}-${shopName}`)}</code>`
    )
  }
  if (shop.category) lines.push(`📂 <b>Lĩnh vực:</b> ${escapeHtml(shop.category)}`)
  if (shop.ownerName) lines.push(`👤 <b>Chủ sở hữu:</b> ${escapeHtml(shop.ownerName)}`)
  if (shop.address) lines.push(`📍 <b>Địa chỉ:</b> ${escapeHtml(shop.address)}`)

  const banks = Array.isArray(shop.bankAccounts) ? shop.bankAccounts : []
  if (banks.length > 0) {
    lines.push('', '🏦 <b>Tài khoản ngân hàng chính chủ:</b>')
    for (const b of banks.slice(0, 6)) {
      const bankLabel = b.bankName || b.bankCode || 'Ngân hàng'
      const acc = b.accountNumber || '—'
      const holder = b.accountHolder ? ` (${b.accountHolder})` : ''
      lines.push(`• ${escapeHtml(bankLabel)}: <code>${escapeHtml(acc)}</code>${escapeHtml(holder)}`)
    }
  }

  const socials = Array.isArray(shop.socials) ? shop.socials : []
  if (socials.length > 0) {
    lines.push('', '📱 <b>Kênh MXH chính thức:</b>')
    for (const s of socials.slice(0, 6)) {
      const parts = [s.accountName, s.usernameOrPhone, s.url].filter(Boolean)
      if (parts.length > 0) {
        lines.push(`• <b>${escapeHtml(s.platform || 'MXH')}:</b> ${escapeHtml(parts.join(' · '))}`)
      }
    }
  }

  if (shop.description) {
    lines.push('', `📝 <b>Mô tả:</b> ${escapeHtml(truncateText(shop.description, 500))}`)
  }

  if (shop.submitterName || shop.submitterContact) {
    const contactParts = [shop.submitterName, shop.submitterContact].filter(Boolean)
    lines.push('', `🙋 <b>Liên hệ duyệt đơn:</b> ${escapeHtml(contactParts.join(' · '))}`)
  }

  const ipText = String(submitterIp || shop.submitterIp || '').trim()
  if (ipText) {
    lines.push(`🌐 <b>IP đăng ký:</b> <code>${escapeHtml(ipText)}</code>`)
  }

  if (adminUrl) {
    lines.push('', `🔗 <a href="${escapeAttr(adminUrl)}">Mở trang Admin duyệt Shop</a>`)
  }

  const fullText = lines.join('\n')
  return fullText.length > 4000 ? `${fullText.slice(0, 3990)}…` : fullText
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') return JSON.parse(req.body)

  const chunks = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  return raw ? JSON.parse(raw) : {}
}

export default async function handler(req, res) {
  const botToken = (process.env.TELEGRAM_SHOP_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim()
  const chatId = (process.env.TELEGRAM_SHOP_CHAT_ID || process.env.TELEGRAM_CHAT_ID || '').trim()

  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      endpoint: 'notify-shop',
      hasBotToken: Boolean(botToken),
      hasChatId: Boolean(chatId)
    })
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' })
  }

  if (!botToken || !chatId) {
    return res.status(500).json({
      ok: false,
      error: 'Server missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID'
    })
  }

  let body
  try {
    body = await readJsonBody(req)
  } catch {
    return res.status(400).json({ ok: false, error: 'Invalid JSON body' })
  }

  const submissionId = String(body?.submissionId || '').trim()
  const orderCode = String(body?.orderCode || '').trim()
  const shop = body?.shop
  if (!shop || typeof shop !== 'object') {
    return res.status(400).json({ ok: false, error: 'Missing shop payload' })
  }

  const submitterIp =
    String(req.headers?.['cf-connecting-ip'] || '').trim() ||
    String(req.headers?.['x-forwarded-for'] || '')
      .split(',')[0]
      .trim() ||
    req.socket?.remoteAddress ||
    ''

  const text = formatShopTelegramMessage({
    submissionId,
    orderCode,
    shop,
    adminUrl: resolveAdminUrl(req),
    submitterIp
  })

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(8000)
    })

    const tgJson = await tgRes.json().catch(() => ({}))
    if (!tgRes.ok || !tgJson?.ok) {
      return res.status(502).json({
        ok: false,
        error: tgJson?.description || `Telegram API returned ${tgRes.status}`
      })
    }

    return res.status(200).json({
      ok: true,
      messageId: tgJson.result?.message_id || null
    })
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err?.message || 'Failed to reach Telegram API'
    })
  }
}
