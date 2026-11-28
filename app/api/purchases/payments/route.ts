import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server-lazy';
import { exigirEmpresa, recomputePurchase } from '@/lib/purchase-db';
import { contextoDeEmpresa, respuestaDeErrorDeEmpresa } from '@/lib/tenant-resolver';
import { paidByRequerido, resolveRecordedByOrError } from '@/lib/supplier-payment-audit';

function transformPayment(p: any): any {
  return {
    id: p.id,
    purchase_id: p.purchase_id,
    supplier_id: p.supplier_id,
    amount: p.amount === null || p.amount === undefined ? 0 : Number(p.amount) / 100,
    payment_date: p.payment_date,
    paid_by: p.paid_by || null,
    recorded_by: p.recorded_by || null,
    paymentDate: p.payment_date,
    paidBy: p.paid_by || null,
    recordedBy: p.recorded_by || null,
    payment_method: p.payment_method,
    reference: p.reference_number || null,
    reference_number: p.reference_number || null,
    notes: p.notes || null,
    created_at: p.created_at,
  };
}

/**
 * Los cuatro handlersickleaban el `tenant_id` a un `'1'` fijo, y ademas los tres
 * ultimos hacian `.eq('id', id)` sin filtro de empresa. El POST era el peor: la
 * compra salia del CUERPO (`purchase_id`), sin comprobar de que empresa era, asi
 * que un pago se podia colgar de una compra de cualquier empresa y recalcular su
 * saldo.
 *
 * Ahora los cuatroorman por la empresa del contexto, y la compra o el pago se
 * validan contra ella antes de tocar nada. Un id de otra empresa da 404, no 403:
 * no se le confirma que el objeto existe.
 */
export async function GET(request: Request) {
  try {
    const empresa = exigirEmpresa(await contextoDeEmpresa(request));
    const { searchParams } = new URL(request.url);
    const purchaseId = searchParams.get('purchaseId');
    const supabase = getSupabaseServer();

    if (purchaseId) {
      const { data: purchase, error: purchaseError } = await supabase
        .from('Purchase')
        .select('id, company_id')
        .eq('id', purchaseId)
        .eq('company_id', empresa.companyId)
        .maybeSingle();

      if (purchaseError) {
        console.error('Error fetching purchase:', purchaseError);
        return NextResponse.json({ error: purchaseError.message }, { status: 500 });
      }
      if (!purchase) {
        return NextResponse.json({ error: 'Purchase not found' }, { status: 404 });
      }
    }

    let query = supabase
      .from('supplier_payments')
      .select('*')
      .eq('company_id', empresa.companyId)
      .order('created_at', { ascending: true });

    if (purchaseId) {
      query = query.eq('purchase_id', purchaseId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching payments:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json((data || []).map(transformPayment));
  } catch (error) {
    const r = respuestaDeErrorDeEmpresa(error);
    if (r) return r;
    console.error('Error fetching payments:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const empresa = exigirEmpresa(await contextoDeEmpresa(request));
    const body = await request.json();
    const { purchase_id, amount, payment_method, reference, notes, payment_date, paid_by } = body;

    if (!purchase_id || !amount || !payment_method) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }
    if (!paidByRequerido(paid_by)) {
      return NextResponse.json({ error: 'El campo Pagado por es obligatorio' }, { status: 400 });
    }

    const supabase = getSupabaseServer();

    // La compra tiene que ser DE ESTA empresa. Sin esto, el `purchase_id` del
    // cuerpo daba para colgar un pago de la compra de otra empresa.
    const { data: purchase, error: purchaseError } = await supabase
      .from('Purchase')
      .select('id, supplier_id, company_id')
      .eq('id', purchase_id)
      .eq('company_id', empresa.companyId)
      .maybeSingle();

    if (purchaseError) {
      return NextResponse.json({ error: purchaseError.message }, { status: 500 });
    }
    if (!purchase) {
      return NextResponse.json({ error: 'Purchase not found' }, { status: 404 });
    }
    if (!purchase.supplier_id) {
      return NextResponse.json({ error: 'La compra no tiene proveedor asignado' }, { status: 400 });
    }

    const userId = request.headers.get('x-user-id');
    const userEmail = request.headers.get('x-user-email');
    let usuarios: any[] = [];
    let usuariosError: { message?: string } | null = null;
    if (userId || userEmail) {
      let userQuery = supabase
        .from('users')
        .select('auth_id,email,first_name,last_name');
      if (userId) {
        userQuery = userQuery.eq('auth_id', userId);
      } else {
        userQuery = userQuery.eq('email', userEmail);
      }
      const { data: usuariosData, error: errorUsuarios } = await userQuery;
      usuarios = usuariosData || [];
      usuariosError = errorUsuarios;
    }

    const recordedBy = resolveRecordedByOrError(
      { userId, email: userEmail },
      usuarios,
      usuariosError
    ).recordedBy;

    const paymentInsert: any = {
      supplier_id: purchase.supplier_id,
      purchase_id: purchase.id,
      company_id: empresa.companyId,
      amount: Math.round(Number(amount) * 100),
      payment_date: payment_date || new Date().toISOString().split('T')[0],
      payment_method,
      reference_number: reference || null,
      notes: notes || null,
      paid_by: typeof paid_by === 'string' ? paid_by.trim() : paid_by,
      recorded_by: recordedBy,
      is_reconciled: false,
      tenant_id: empresa.tenantId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let paymentResult = await supabase
      .from('supplier_payments')
      .insert(paymentInsert)
      .select()
      .single();

    if (paymentResult.error && /paid_by|recorded_by/i.test(paymentResult.error.message)) {
      const legacyInsert: Record<string, any> = { ...paymentInsert };
      delete legacyInsert.paid_by;
      delete legacyInsert.recorded_by;
      paymentResult = await supabase
        .from('supplier_payments')
        .insert(legacyInsert)
        .select()
        .single();
    }

    if (paymentResult.error) {
      console.error('Error creating payment:', paymentResult.error);
      return NextResponse.json({ error: paymentResult.error.message }, { status: 500 });
    }

    const updatedPurchase = await recomputePurchase(supabase, empresa, purchase_id);

    return NextResponse.json({ payment: transformPayment(paymentResult.data), updatedPurchase }, { status: 201 });
  } catch (error) {
    const r = respuestaDeErrorDeEmpresa(error);
    if (r) return r;
    console.error('Error creating payment:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const empresa = exigirEmpresa(await contextoDeEmpresa(request));
    const { searchParams } = new URL(request.url);
    const paymentId = searchParams.get('id');
    const body = await request.json();

    if (!paymentId) {
      return NextResponse.json({ error: 'Payment ID is required' }, { status: 400 });
    }
    if (body.paid_by !== undefined && !paidByRequerido(body.paid_by)) {
      return NextResponse.json({ error: 'El campo Pagado por es obligatorio' }, { status: 400 });
    }

    const supabase = getSupabaseServer();

    const { data: existing } = await supabase
      .from('supplier_payments')
      .select('purchase_id')
      .eq('id', paymentId)
      .eq('company_id', empresa.companyId)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }

    const updates: any = { updated_at: new Date().toISOString() };
    if (body.amount !== undefined) updates.amount = Math.round(Number(body.amount) * 100);
    if (body.payment_method !== undefined) updates.payment_method = body.payment_method;
    if (body.reference !== undefined) updates.reference_number = body.reference;
    if (body.payment_date !== undefined) updates.payment_date = body.payment_date;
    if (body.paid_by !== undefined) updates.paid_by = body.paid_by.trim();

    let updateResult = await supabase
      .from('supplier_payments')
      .update(updates)
      .eq('id', paymentId)
      .eq('company_id', empresa.companyId)
      .select()
      .single();

    if (updateResult.error && /paid_by|recorded_by/i.test(updateResult.error.message) && 'paid_by' in updates) {
      const legacyUpdates: Record<string, any> = { ...updates };
      delete legacyUpdates.paid_by;
      delete legacyUpdates.recorded_by;
      updateResult = await supabase
        .from('supplier_payments')
        .update(legacyUpdates)
        .eq('id', paymentId)
        .eq('company_id', empresa.companyId)
        .select()
        .single();
    }

    if (updateResult.error) {
      console.error('Error updating payment:', updateResult.error);
      return NextResponse.json({ error: updateResult.error.message }, { status: 500 });
    }

    await recomputePurchase(supabase, empresa, updateResult.data.purchase_id);

    return NextResponse.json(transformPayment(updateResult.data));
  } catch (error) {
    const r = respuestaDeErrorDeEmpresa(error);
    if (r) return r;
    console.error('Error updating payment:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const empresa = exigirEmpresa(await contextoDeEmpresa(request));
    const { searchParams } = new URL(request.url);
    const paymentId = searchParams.get('id');

    if (!paymentId) {
      return NextResponse.json({ error: 'Payment ID is required' }, { status: 400 });
    }

    const supabase = getSupabaseServer();

    const { data: existing } = await supabase
      .from('supplier_payments')
      .select('purchase_id')
      .eq('id', paymentId)
      .eq('company_id', empresa.companyId)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }

    const { error } = await supabase
      .from('supplier_payments')
      .delete()
      .eq('id', paymentId)
      .eq('company_id', empresa.companyId);

    if (error) {
      console.error('Error deleting payment:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await recomputePurchase(supabase, empresa, existing.purchase_id);

    return NextResponse.json({ success: true });
  } catch (error) {
    const r = respuestaDeErrorDeEmpresa(error);
    if (r) return r;
    console.error('Error deleting payment:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}