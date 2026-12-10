const PAGE = 1000

// La API de Supabase devuelve como máximo 1000 filas por pedido.
// makeQuery recibe (from, to) y devuelve la consulta con .range(from, to) aplicado.
// Ordená la consulta (por ejemplo .order('x').order('y')) para que las páginas sean estables.
export async function fetchAll<T>(
  makeQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await makeQuery(from, from + PAGE - 1)
    if (error) throw error
    const rows = data ?? []
    out.push(...rows)
    if (rows.length < PAGE) break
  }
  return out
}
