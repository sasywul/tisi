import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Auth check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify user
    const anonClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user: authUser }, error: authError } = await anonClient.auth.getUser();
    if (authError || !authUser) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const userId = authUser.id;

    // Parse request body
    const { transaction_id, payment_method } = await req.json();
    if (!transaction_id || !payment_method) {
      return new Response(
        JSON.stringify({ error: "transaction_id and payment_method are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[create-payment] User ${userId} creating payment for transaction ${transaction_id}, method: ${payment_method}`);

    // Get transaction details
    const { data: transaction, error: txnError } = await supabase
      .from("transactions")
      .select("*, ticket_categories(name)")
      .eq("id", transaction_id)
      .eq("user_id", userId)
      .eq("status", "pending")
      .maybeSingle();

    if (txnError || !transaction) {
      console.error(`[create-payment] Transaction not found or not pending:`, txnError);
      return new Response(
        JSON.stringify({ error: "Transaction not found or already processed" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if expired
    if (new Date(transaction.expires_at) < new Date()) {
      console.log(`[create-payment] Transaction ${transaction_id} has expired`);
      return new Response(
        JSON.stringify({ error: "Transaction has expired" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Pakasir credentials
    const projectSlug = Deno.env.get("PAKASIR_SLUG")!;
    const apiKey = Deno.env.get("PAKASIR_API_KEY")!;
    const orderId = `TISI-${transaction_id.slice(0, 8).toUpperCase()}`;

    console.log(`[create-payment] Calling Pakasir API with order_id: ${orderId}, amount: ${transaction.total_price}, method: ${payment_method}`);

    // Call Pakasir API - POST https://app.pakasir.com/api/transactioncreate/{method}
    const pakasirResponse = await fetch(`https://app.pakasir.com/api/transactioncreate/${payment_method}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        project: projectSlug,
        order_id: orderId,
        amount: transaction.total_price,
        api_key: apiKey,
      }),
    });

    const pakasirData = await pakasirResponse.json();
    console.log(`[create-payment] Pakasir response:`, JSON.stringify(pakasirData));

    if (!pakasirData.payment) {
      console.error(`[create-payment] Pakasir error:`, pakasirData);
      return new Response(
        JSON.stringify({ error: "Payment gateway error", details: pakasirData }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const payment = pakasirData.payment;

    // Update transaction with payment reference
    const { error: updateError } = await supabase
      .from("transactions")
      .update({
        payment_reference: orderId,
        payment_url: null,
      })
      .eq("id", transaction_id);

    if (updateError) {
      console.error(`[create-payment] Failed to update transaction:`, updateError);
    }

    // Log audit
    await supabase.from("audit_logs").insert({
      user_id: userId,
      action: "payment_created",
      table_name: "transactions",
      record_id: transaction_id,
      details: {
        order_id: orderId,
        payment_method: payment.payment_method,
        total_payment: payment.total_payment,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        data: {
          payment_method: payment.payment_method,
          payment_number: payment.payment_number,
          amount: payment.amount,
          fee: payment.fee,
          total_payment: payment.total_payment,
          expired_at: payment.expired_at,
          order_id: payment.order_id,
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(`[create-payment] Unexpected error:`, err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
