import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} from '@whiskeysockets/baileys'

import pino from 'pino'
import fs from 'fs-extra'
import qrcode from 'qrcode-terminal'
import { Boom } from '@hapi/boom'

// ===== MAIN FUNCTION =====
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth')

  const { version, isLatest } = await fetchLatestBaileysVersion()
  console.log(`🔰 Menggunakan Baileys versi ${version.join('.')} (latest: ${isLatest})`)

  const sock = makeWASocket({
    version,
    printQRInTerminal: false,
    logger: pino({ level: 'silent' }),
    auth: state,
    browser: ['Baileys Bot', 'Chrome', '1.0.0']
  })

  // ===== QR CODE EVENT =====
  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update

    if (qr) {
      qrcode.generate(qr, { small: true })
      console.log('📱 Scan QR di atas untuk login!')
    }

    if (connection === 'close') {
      const reason = new Boom(lastDisconnect?.error)?.output?.statusCode
      if (reason === DisconnectReason.loggedOut) {
        console.log('❌ Logout dari WhatsApp, hapus folder auth untuk login ulang.')
      } else {
        console.log('🔁 Terputus, mencoba menyambung kembali...')
        startBot()
      }
    } else if (connection === 'open') {
      console.log('✅ Tersambung ke WhatsApp!')
    }
  })

  // ===== SIMPAN SESSION =====
  sock.ev.on('creds.update', saveCreds)

  // ===== FITUR OTOMATIS =====
  sock.ev.on('messages.upsert', async (m) => {
    const msg = m.messages[0]
    if (!msg.message) return
    const sender = msg.key.remoteJid
    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      msg.message?.ephemeralMessage?.message?.extendedTextMessage?.text

    if (text) {
      console.log(`[Pesan dari ${sender}]: ${text}`)

      // contoh respon otomatis
      if (text.toLowerCase() === 'ping') {
        await sock.sendMessage(sender, { text: 'pong 🏓' })
      }

      if (text.toLowerCase() === 'menu') {
        await sock.sendMessage(sender, {
          text: '📜 *Menu Bot*\n1. ping\n2. halo\n3. info'
        })
      }

      if (text.toLowerCase() === 'halo') {
        await sock.sendMessage(sender, { text: 'Hai juga! 👋 Saya bot Baileys.' })
      }
    }
  })
}

// ===== START =====
startBot()
