/**
 * Dono de um cliente: um serviço registado para esse cliente pertence à
 * mesma conta do cliente. É o que garante que, depois de associar o cliente
 * a uma conta registada, os serviços futuros caem logo na conta certa.
 */
export function clientOwner(
    clients: Array<{ id: string; user_id?: string }>,
    clientId: string,
): string | undefined {
    return clients.find((client) => client.id === clientId)?.user_id;
}
