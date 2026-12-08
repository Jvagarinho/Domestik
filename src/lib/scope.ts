/**
 * Âmbito de visualização do admin: null = todos os utilizadores da instância,
 * string = apenas os registos daquele utilizador.
 *
 * Os clientes nunca têm âmbito (os dados deles já são sempre só os seus,
 * garantido pela RLS no banco). O filtro é feito em memória porque a
 * consulta já devolve tudo o que o utilizador tem permissão para ver.
 */
export function applyScope<T extends { user_id?: string }>(
    rows: T[],
    scopeUserId: string | null,
): T[] {
    if (!scopeUserId) return rows;
    return rows.filter((row) => row.user_id === scopeUserId);
}
