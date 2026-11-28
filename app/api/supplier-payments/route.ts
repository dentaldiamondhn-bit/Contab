import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { paidByRequerido, resolveRecordedByOrError } from '../../../lib/supplier-payment-audit';
import { payableForPurchasePayment } from '../../../lib/supplier-payment-payable';
import { recomputePurchase } from '../../../lib/purchase-db';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

interface PaymentBody {
  supplier_id: string;
  purchase_id: string;
  company_id: string;
  tenant_id: string;
  payment_date: string;
  amount: number;
  payment_method: string;
  reference_number?: string;
  paid_by?: string;
}

function getSupabase() {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase env vars required');
  }
  return createClient(supabaseUrl, supabaseKey);
}

// GET - List supplier payments
export async function GET(request: Request) {
  try {
    const supabase = getSupabase();

    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get('companyId');
    const supplierId = searchParams.get('supplierId');
    const tenantId = searchParams.get('tenantId');

    let query = supabase
      .from('supplier_payments')
      .select('*')
      .order('payment_date', { ascending: false });

    if (companyId) {
      query = query.eq('company_id', companyId);
    }
    if (supplierId) {
      query = query.eq('supplier_id', supplierId);
    }
    if (tenantId) {
      query = query.eq('tenant_id', tenantId);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Create new payment
export async function POST(request: Request) {
  try {
    const supabase = getSupabase();

    const body: PaymentBody = await request.json();
    const {
      supplier_id,
      purchase_id,
      company_id,
      tenant_id,
      payment_date,
      amount,
      payment_method,
      reference_number,
      paid_by,
    } = body;

    const paidBy = typeof paid_by === 'string' ? paid_by.trim() : '';

    if (!supplier_id || !purchase_id || !amount || amount <= 0) {
      return NextResponse.json(
        { error: 'Datos de pago incompletos' },
        { status: 400 }
      );
    }

    if (!paidByRequerido(paidBy)) {
      return NextResponse.json(
        { error: 'El campo Pagado por es obligatorio' },
        { status: 400 }
      );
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
      } else if (userEmail) {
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

    const { data: purchase, error: fetchError } = await supabase
      .from('Purchase')
      .select('id,company_id,tenant_id,total_amount,notes,status')
      .eq('id', purchase_id)
      .eq('company_id', company_id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    if (!purchase) {
      return NextResponse.json(
        { error: 'Cuenta por pagar no encontrada' },
        { status: 404 }
      );
    }

    const { data: pagosPrevios, error: pagosPreviosError } = await supabase
      .from('supplier_payments')
      .select('purchase_id,company_id,tenant_id,amount')
      .eq('purchase_id', purchase_id)
      .eq('company_id', company_id);

    if (pagosPreviosError) {
      return NextResponse.json({ error: pagosPreviosError.message }, { status: 500 });
    }

    const payable = payableForPurchasePayment(purchase, pagosPrevios || []);
    if (!payable) {
      return NextResponse.json(
        { error: 'Cuenta por pagar no encontrada' },
        { status: 404 }
      );
    }

    const currentBalance = payable.balanceDue;
    if (amount > currentBalance) {
      return NextResponse.json(
        { error: 'El monto excede el saldo pendiente' },
        { status: 400 }
      );
    }

    const newAmountPaid = payable.amountPaid + amount;
    const newBalanceDue = Math.max(0, currentBalance - amount);

    let newStatus = 'pending';
    if (newBalanceDue <= 0) {
      newStatus = 'completed';
    } else if (newAmountPaid > 0) {
      newStatus = 'partial';
    }

    const paymentInsert = {
      supplier_id,
      purchase_id,
      company_id,
      tenant_id,
      payment_date,
      amount,
      payment_method,
      reference_number: reference_number || null,
      paid_by: paidBy,
      recorded_by: recordedBy,
      created_at: new Date().toISOString(),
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
      return NextResponse.json({ error: paymentResult.error.message }, { status: 500 });
    }

    const newPayment = paymentResult.data;

    // 4. Registrar asiento contable (JournalEntry)
    const journalEntry = {
      company_id,
      tenant_id,
      transaction_id: newPayment.id,
      account_id: 'cuentas_por_pagar',
      amount: -amount,
      original_amount: -amount,
      currency: 'HNL',
      description: `Pago a proveedor ${supplier_id} - Factura ${purchase_id}`,
      cleared: false,
      date: payment_date,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { error: journalError } = await supabase
      .from('journal_entry')
      .insert(journalEntry);

    if (journalError) {
      console.error('Error creating journal entry:', journalError.message);
    }

    // 5. Registrar en Transaction (movimiento de caja/banco)
    const transactionRecord = {
      id: newPayment.id,
      transactionId: newPayment.id,
      companyId: company_id,
      company_id,
      tenant_id,
      tenantId: tenant_id,
      type: 'payment',
      account: 'bank_or_cash',
      amount: -amount,
      balance: 0,
      currency: 'HNL',
      description: `Pago a proveedor ${supplier_id}`,
      status: 'completed',
      date: payment_date,
      reference: reference_number || null,
      referenceNumber: reference_number || null,
      supplierId: supplier_id,
      supplier_id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { error: txError } = await supabase
      .from('transaction')
      .insert(transactionRecord);

    if (txError) {
      console.error('Error creating transaction:', txError.message);
    }

    let updatedPurchase;
    try {
      updatedPurchase = await recomputePurchase(
        supabase,
        { tenantId: tenant_id, companyId: company_id },
        purchase_id
      );
    } catch (recomputeError) {
      console.error('Error recomputing purchase after payment:', recomputeError);
      const message = recomputeError instanceof Error ? recomputeError.message : 'No se pudo actualizar la compra';
      return NextResponse.json({ error: message }, { status: 500 });
    }

    return NextResponse.json({
      ...newPayment,
      purchase_updated: updatedPurchase
        ? {
            amount_paid: updatedPurchase.amount_paid,
            balance_due: updatedPurchase.balance_due,
            status: updatedPurchase.status,
          }
        : {
            amount_paid: newAmountPaid,
            balance_due: newBalanceDue,
            status: newStatus,
          },
    }, { status: 201 });
  } catch (error) {
    console.error('Error creating payment:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
