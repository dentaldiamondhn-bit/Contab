import { NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase/server-lazy';
import { exigirEmpresa, fetchDeletedPurchases } from '@/lib/purchase-db';
import { contextoDeEmpresa, respuestaDeErrorDeEmpresa } from '@/lib/tenant-resolver';

export async function GET(request: Request) {
  try {
    const empresa = exigirEmpresa(await contextoDeEmpresa(request));

    // Get user role from headers (set by middleware)
    const userRole = request.headers.get('x-user-role') || 'USER';

    // Only superadmins can view deleted purchases
    if (userRole !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'No autorizado: solo superadministradores pueden ver compras eliminadas' }, { status: 403 });
    }

    const { data, error } = await fetchDeletedPurchases(getSupabaseServer(), empresa);

    if (error) {
      console.error('Supabase error fetching deleted purchases:', error);
      return NextResponse.json({ error: 'Failed to fetch deleted purchases' }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (error) {
    const r = respuestaDeErrorDeEmpresa(error);
    if (r) return r;
    console.error('Error fetching deleted purchases:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}