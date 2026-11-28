import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { buildAccountsPayable } from '@/lib/accounts-payable';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function GET(request: Request) {
  try {
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: 'Supabase env vars required' }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get('companyId');
    const tenantId = searchParams.get('tenantId');

    let purchaseQuery = supabase
      .from('Purchase')
      .select('id,company_id,tenant_id,supplier_id,supplier_name,invoice_number,invoice_date,purchase_date,due_date,net_amount,tax_amount,total_amount,status,notes')
      .order('due_date', { ascending: true });
    let paymentQuery = supabase
      .from('supplier_payments')
      .select('purchase_id,amount,company_id,tenant_id,payment_date,created_at,paid_by,recorded_by');
    let supplierQuery = supabase
      .from('Supplier')
      .select('id,name,rtn,companyId');
    let itemQuery = supabase
      .from('PurchaseItem')
      .select('purchase_order_id,product_name,description,quantity,unit_price,subtotal,tax_amount,total');

    if (companyId) {
      purchaseQuery = purchaseQuery.eq('company_id', companyId);
      paymentQuery = paymentQuery.eq('company_id', companyId);
      supplierQuery = supplierQuery.eq('companyId', companyId);
      itemQuery = itemQuery.eq('company_id', companyId);
    }

    if (tenantId) {
      purchaseQuery = purchaseQuery.eq('tenant_id', tenantId);
      paymentQuery = paymentQuery.eq('tenant_id', tenantId);
      itemQuery = itemQuery.eq('tenant_id', tenantId);
    }

    const [purchasesResult, paymentsResultInicial, suppliersResult, itemsResult] = await Promise.all([
      purchaseQuery,
      paymentQuery,
      supplierQuery,
      itemQuery,
    ]);

    let paymentsResult: { data: any[] | null; error: any } = paymentsResultInicial;
    if (paymentsResult.error && /paid_by|recorded_by/i.test(paymentsResult.error.message)) {
      let fallbackPaymentQuery = supabase
        .from('supplier_payments')
        .select('purchase_id,amount,company_id,tenant_id');
      if (companyId) fallbackPaymentQuery = fallbackPaymentQuery.eq('company_id', companyId);
      if (tenantId) fallbackPaymentQuery = fallbackPaymentQuery.eq('tenant_id', tenantId);
      paymentsResult = await fallbackPaymentQuery;
    }

    if (purchasesResult.error) {
      console.error('Error fetching purchases:', purchasesResult.error);
      return NextResponse.json({ error: purchasesResult.error.message }, { status: 500 });
    }

    if (paymentsResult.error) {
      console.error('Error fetching supplier payments:', paymentsResult.error);
      return NextResponse.json({ error: paymentsResult.error.message }, { status: 500 });
    }

    if (suppliersResult.error) {
      console.error('Error fetching suppliers:', suppliersResult.error);
      return NextResponse.json({ error: suppliersResult.error.message }, { status: 500 });
    }

    if (itemsResult.error) {
      console.error('Error fetching purchase items:', itemsResult.error);
      return NextResponse.json({ error: itemsResult.error.message }, { status: 500 });
    }

    const transformedPayables = buildAccountsPayable(
      purchasesResult.data || [],
      paymentsResult.data || [],
      suppliersResult.data || [],
      itemsResult.data || []
    );

    return NextResponse.json(transformedPayables);
  } catch (error) {
    console.error('Error fetching accounts payable:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
