import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server-lazy';
import { exigirEmpresa, restorePurchase } from '@/lib/purchase-db';
import { contextoDeEmpresa, respuestaDeErrorDeEmpresa } from '@/lib/tenant-resolver';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const empresa = exigirEmpresa(await contextoDeEmpresa(request));
    const { id } = await params;

    // Get user role from headers (set by middleware)
    const userRole = request.headers.get('x-user-role') || 'USER';

    // Only superadmins can restore deleted purchases
    if (userRole !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'No autorizado: solo superadministradores pueden restaurar compras eliminadas' }, { status: 403 });
    }

    const { error } = await restorePurchase(getSupabaseServer(), empresa, id);

    if (error) {
      console.error('Supabase error restoring purchase:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const r = respuestaDeErrorDeEmpresa(error);
    if (r) return r;
    console.error('Error restoring purchase:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}