import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const NGECHAT_API_URL = "https://ngechat.com/api/bot";

function normalizePhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");
  if (cleaned.startsWith("08")) {
    cleaned = "62" + cleaned.substring(1);
  } else if (cleaned.startsWith("+62")) {
    cleaned = cleaned.substring(1);
  }
  return cleaned;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
}

async function sendWhatsAppMessage(
  phone: string,
  message: string,
  apiKey: string,
  sessionId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch(`${NGECHAT_API_URL}/send-message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        sessionId,
        to: phone,
        message,
      }),
    });
    const result = await response.json();
    return { success: result.success, error: result.message };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

async function sendWhatsAppImage(
  phone: string,
  imageUrl: string,
  caption: string,
  apiKey: string,
  sessionId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    // Use /send-media endpoint with type: "image" and fileUrl
    const response = await fetch(`${NGECHAT_API_URL}/send-media`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        sessionId,
        to: phone,
        type: "image",
        fileUrl: imageUrl,
        caption,
      }),
    });
    const result = await response.json();
    console.log(`[send-ticket-wa] send-media response:`, JSON.stringify(result));
    return { success: result.success, error: result.message };
  } catch (err) {
    console.error(`[send-ticket-wa] send-media error:`, err);
    return { success: false, error: String(err) };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { transaction_id } = await req.json();

    if (!transaction_id) {
      return new Response(JSON.stringify({ error: "transaction_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    console.log(`[send-ticket-wa] Sending ticket for transaction: ${transaction_id}`);

    // Get transaction with ticket details
    const { data: transaction, error: txnError } = await supabase
      .from("transactions")
      .select("*, ticket_categories(name, description)")
      .eq("id", transaction_id)
      .eq("status", "paid")
      .maybeSingle();

    if (txnError || !transaction) {
      console.error("[send-ticket-wa] Transaction not found:", txnError);
      return new Response(JSON.stringify({ error: "Transaksi tidak ditemukan" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get issued tickets
    const { data: tickets } = await supabase
      .from("tickets_issued")
      .select("ticket_code")
      .eq("transaction_id", transaction_id);

    // Get user profile with phone
    const { data: profile } = await supabase
      .from("profiles")
      .select("phone, full_name")
      .eq("user_id", transaction.user_id)
      .maybeSingle();

    if (!profile?.phone) {
      console.log("[send-ticket-wa] No phone number for user");
      return new Response(JSON.stringify({ error: "Nomor HP tidak ditemukan" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const normalizedPhone = normalizePhone(profile.phone);
    const categoryName = (transaction as any).ticket_categories?.name || "Tiket";

    // Check API credentials
    const ngechatApiKey = Deno.env.get("NGECHAT_API_KEY");
    const ngechatSessionId = Deno.env.get("NGECHAT_SESSION_ID");

    if (!ngechatApiKey || !ngechatSessionId) {
      console.error("[send-ticket-wa] NGECHAT_API_KEY or NGECHAT_SESSION_ID not configured");
      return new Response(JSON.stringify({ error: "WhatsApp service not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build and send intro message first
    const siteUrl = "https://tisi.cezek.biz.id";
    const introMessage = [
      "\u{1F3AB} *TISI FEST - Tiket Berhasil!*",
      "",
      `Halo *${profile.full_name || "Pembeli"}*! \u{1F389}`,
      "",
      "Tiket kamu sudah berhasil dibeli:",
      "",
      `\u{1F4CC} *Tiket:* ${categoryName}`,
      `\u{1F522} *Jumlah:* ${transaction.quantity}`,
      `\u{1F4B0} *Total:* ${formatCurrency(transaction.total_price)}`,
      "",
      `\u26A0\uFE0F *PENTING:* Simpan QR Code di bawah ini dan tunjukkan kepada panitia saat check-in.`,
      "",
      `Atau buka di website: ${siteUrl}/dashboard`,
      "",
      `_Terima kasih sudah membeli tiket TISI FEST!_ \u{1F64F}`,
    ].join("\n");

    const introResult = await sendWhatsAppMessage(normalizedPhone, introMessage, ngechatApiKey, ngechatSessionId);

    console.log("[send-ticket-wa] Intro message result:", introResult);

    // Send QR codes for each ticket
    const ticketList = tickets || [];
    let qrSentCount = 0;

    for (let i = 0; i < ticketList.length; i++) {
      const ticket = ticketList[i];
      const ticketNumber = i + 1;

      // Generate QR code URL using free qrserver.com API
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(ticket.ticket_code)}&format=png`;

      const caption = [
        `\u{1F39F}\uFE0F *Tiket ${ticketNumber}/${ticketList.length}*`,
        `*${categoryName}*`,
        "",
        `Kode: \`${ticket.ticket_code}\``,
        "",
        `_Tunjukkan QR ini saat check-in_`,
      ].join("\n");

      const qrResult = await sendWhatsAppImage(normalizedPhone, qrUrl, caption, ngechatApiKey, ngechatSessionId);

      console.log(`[send-ticket-wa] QR ${ticketNumber} result:`, qrResult);

      if (qrResult.success) {
        qrSentCount++;
      }

      // Small delay between messages to avoid rate limiting
      if (i < ticketList.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    console.log(`[send-ticket-wa] Sent ${qrSentCount}/${ticketList.length} QR codes`);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Tiket dan QR Code berhasil dikirim via WhatsApp",
        qr_sent: qrSentCount,
        total_tickets: ticketList.length,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[send-ticket-wa] Unexpected error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
