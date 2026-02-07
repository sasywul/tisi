import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Helper to send ticket via WhatsApp after payment
async function sendTicketWhatsApp(transactionId: string) {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const response = await fetch(`${supabaseUrl}/functions/v1/send-ticket-wa`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ transaction_id: transactionId }),
    });
    const result = await response.json();
    console.log(`[webhook-pakasir] WhatsApp ticket send result:`, JSON.stringify(result));
  } catch (err) {
    console.error(`[webhook-pakasir] Failed to send WhatsApp ticket:`, err);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Parse webhook body from Pakasir
    // Expected format: { amount, order_id, project, status, payment_method, completed_at }
    const body = await req.json();
    console.log(`[webhook-pakasir] Received webhook:`, JSON.stringify(body));

    const { amount, order_id, project, status, payment_method, completed_at } = body;

    if (!order_id || !amount) {
      console.error("[webhook-pakasir] Invalid webhook payload - missing order_id or amount");
      return new Response(
        JSON.stringify({ status: false }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify project slug matches
    const expectedProject = Deno.env.get("PAKASIR_SLUG")!;
    if (project && project !== expectedProject) {
      console.error(`[webhook-pakasir] Project mismatch. Received: ${project}, Expected: ${expectedProject}`);
      return new Response(
        JSON.stringify({ status: false }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Only process completed payments
    if (status !== "completed") {
      console.log(`[webhook-pakasir] Status is not completed: ${status}`);
      return new Response(
        JSON.stringify({ status: true }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[webhook-pakasir] Processing completed payment for order_id: ${order_id}, amount: ${amount}`);

    // Find transaction by payment_reference (which stores order_id)
    const { data: transaction, error: findError } = await supabase
      .from("transactions")
      .select("*")
      .eq("payment_reference", order_id)
      .eq("status", "pending")
      .maybeSingle();

    if (findError || !transaction) {
      // Try finding by extracting transaction ID from order_id (format: TISI-XXXXXXXX)
      const txnIdPart = order_id.replace("TISI-", "").toLowerCase();
      const { data: txns, error: findError2 } = await supabase
        .from("transactions")
        .select("*")
        .eq("status", "pending")
        .like("id", `${txnIdPart}%`);

      if (findError2 || !txns || txns.length === 0) {
        console.error(`[webhook-pakasir] Transaction not found for order_id: ${order_id}`);
        return new Response(
          JSON.stringify({ status: true }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const txn = txns[0];

      // Verify amount matches
      if (txn.total_price !== amount) {
        console.error(`[webhook-pakasir] Amount mismatch for order_id: ${order_id}. Expected: ${txn.total_price}, Received: ${amount}`);
        return new Response(
          JSON.stringify({ status: false }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      console.log(`[webhook-pakasir] Found transaction by ID prefix: ${txn.id}`);
      const { data: result } = await supabase.rpc("process_payment", {
        p_transaction_id: txn.id,
        p_payment_reference: order_id,
      });
      console.log(`[webhook-pakasir] Payment processed for transaction ${txn.id}: ${result}`);

      // Send ticket via WhatsApp (await to ensure completion)
      if (result) {
        await sendTicketWhatsApp(txn.id);
      }
    } else {
      // Verify amount matches
      if (transaction.total_price !== amount) {
        console.error(`[webhook-pakasir] Amount mismatch. Expected: ${transaction.total_price}, Received: ${amount}`);
        return new Response(
          JSON.stringify({ status: false }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      console.log(`[webhook-pakasir] Found transaction by payment_reference: ${transaction.id}`);
      const { data: result } = await supabase.rpc("process_payment", {
        p_transaction_id: transaction.id,
        p_payment_reference: order_id,
      });
      console.log(`[webhook-pakasir] Payment processed for transaction ${transaction.id}: ${result}`);

      // Send ticket via WhatsApp (await to ensure completion)
      if (result) {
        await sendTicketWhatsApp(transaction.id);
      }
    }

    return new Response(
      JSON.stringify({ status: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(`[webhook-pakasir] Unexpected error:`, err);
    return new Response(
      JSON.stringify({ status: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
