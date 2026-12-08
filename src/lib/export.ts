import { format } from 'date-fns';
import { ptBR, enUS } from 'date-fns/locale';
import type { Service, Client } from '../types';

interface ExportFilters {
    filterClient?: string;
    startDate?: string;
    endDate?: string;
    minValue?: string;
    maxValue?: string;
    getClientName?: (id: string) => string;
}

// Escapa um campo CSV conforme RFC 4180: envolve em aspas e duplica as aspas internas.
// Sem isto, nomes como "Silva, Maria" ou "O'Brien" estragam a linha do relatório.
export const escapeCsvField = (value: string): string =>
    /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

// BOM garante que o Excel interpreta corretamente os caracteres € e acentos (UTF-8)
export const toCsv = (rows: string[][]): string =>
    '\uFEFF' + rows.map(row => row.map(escapeCsvField).join(',')).join('\r\n');

// Escapa texto injetado no HTML dos relatórios (nomes de clientes, filtros)
const escapeHtml = (value: string): string =>
    value.replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char] as string);

// Descarrega um Blob e liberta o ObjectURL passado um momento.
// Sem o revoke, cada export acumula memória até o utilizador fechar o separador.
const downloadBlob = (blob: Blob, filename: string): void => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Nome de ficheiro estável e sem caracteres problemáticos:
// Domestik_2026-12_Report.csv (não depende do idioma nem de espaços/acentos)
export const reportFileStem = (date: Date): string =>
    `Domestik_${format(date, 'yyyy-MM')}`;

// Nome do mês localizado: "dezembro 2026" em PT, "December 2026" em EN
const monthLabel = (date: Date, language: 'en' | 'pt'): string =>
    format(date, 'MMMM yyyy', { locale: language === 'pt' ? ptBR : enUS });

// ---------------------------------------------------------------------------
// Excel / CSV
// ---------------------------------------------------------------------------

export function exportToExcel(services: Service[], clients: Client[], language: 'en' | 'pt', selectedDate: Date): void {
    const currencySymbol = language === 'pt' ? '€' : '$';

    const rows = [
        [language === 'pt' ? 'Data' : 'Date', language === 'pt' ? 'Cliente' : 'Client', language === 'pt' ? 'Horas' : 'Hours', language === 'pt' ? 'Taxa/Hora' : 'Rate/Hr', language === 'pt' ? 'Total' : 'Total']
    ];

    services.forEach(service => {
        const client = clients.find(c => c.id === service.client_id);
        const clientName = client?.name ?? (language === 'pt' ? 'Desconhecido' : 'Unknown');
        rows.push([
            service.date,
            clientName,
            service.time_worked.toString(),
            service.hourly_rate.toString(),
            `${currencySymbol}${service.total.toFixed(2)}`
        ]);
    });

    const total = services.reduce((sum, s) => sum + s.total, 0);
    rows.push(['', '', '', language === 'pt' ? 'TOTAL' : 'TOTAL', `${currencySymbol}${total.toFixed(2)}`]);

    downloadBlob(
        new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8;' }),
        `${reportFileStem(selectedDate)}_Report.csv`,
    );
}

// ---------------------------------------------------------------------------
// PDF (via janela de impressão: o browser guarda como PDF com "Guardar como PDF")
// ---------------------------------------------------------------------------

/**
 * Constrói o HTML do relatório mensal - função pura, exportada para testes
 * (src/lib/export.test.ts). Todo o texto introduzido pelo utilizador passa
 * por escapeHtml antes de entrar no HTML.
 */
export function buildMonthlyReportHtml(
    services: Service[],
    clients: Client[],
    language: 'en' | 'pt',
    selectedDate: Date,
    filters?: ExportFilters,
): string {
    const currencySymbol = language === 'pt' ? '€' : '$';
    const monthName = monthLabel(selectedDate, language);

    const filterInfo: string[] = [];
    if (filters?.filterClient && filters.getClientName) {
        filterInfo.push(`${language === 'pt' ? 'Cliente' : 'Client'}: ${escapeHtml(filters.getClientName(filters.filterClient))}`);
    }
    if (filters?.startDate) {
        filterInfo.push(`${language === 'pt' ? 'De' : 'From'}: ${escapeHtml(filters.startDate)}`);
    }
    if (filters?.endDate) {
        filterInfo.push(`${language === 'pt' ? 'Até' : 'To'}: ${escapeHtml(filters.endDate)}`);
    }
    if (filters?.minValue) {
        filterInfo.push(`${language === 'pt' ? 'Valor Mín.' : 'Min Value'}: ${escapeHtml(`${currencySymbol}${filters.minValue}`)}`);
    }
    if (filters?.maxValue) {
        filterInfo.push(`${language === 'pt' ? 'Valor Máx.' : 'Max Value'}: ${escapeHtml(`${currencySymbol}${filters.maxValue}`)}`);
    }

    const rowsHtml = services.map(service => {
        const client = clients.find(c => c.id === service.client_id);
        return `
            <tr>
                <td>${escapeHtml(service.date)}</td>
                <td>${escapeHtml(client?.name ?? (language === 'pt' ? 'Desconhecido' : 'Unknown'))}</td>
                <td>${service.time_worked}</td>
                <td>${currencySymbol}${service.hourly_rate.toFixed(2)}</td>
                <td>${currencySymbol}${service.total.toFixed(2)}</td>
            </tr>
        `;
    }).join('');

    const total = services.reduce((sum, s) => sum + s.total, 0);

    return `<!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <style>
                @page { size: A4; margin: 15mm; }
                body { font-family: Arial, sans-serif; padding: 40px; color: #333; }
                h1 { color: #2F4F4F; border-bottom: 3px solid #2F4F4F; padding-bottom: 10px; }
                h2 { color: #555; margin-top: 30px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th { background: #2F4F4F; color: white; padding: 12px; text-align: left; }
                td { padding: 10px; border-bottom: 1px solid #ddd; }
                tr:nth-child(even) { background: #f9f9f9; }
                .total-row { background: #E8F4F8 !important; font-weight: bold; }
                .summary { margin-top: 30px; padding: 20px; background: #F8F9FA; border-radius: 8px; }
                .summary-item { display: flex; justify-content: space-between; padding: 8px 0; }
                .filter-info { margin-bottom: 20px; padding: 15px; background: #F0F9FF; border-radius: 8px; border-left: 4px solid #3B82F6; }
                .filter-info h3 { margin-top: 0; color: #1E40AF; }
                .filter-info ul { margin: 10px 0; padding-left: 20px; }
                .filter-info li { margin: 5px 0; }
                /* Impressão: sem margens de ecrã (o @page trata disso) e sem
                   cortar blocos a meio */
                @media print {
                    body { padding: 0; }
                    .filter-info, .summary, h1, h2 { break-inside: avoid; }
                    tr { break-inside: avoid; }
                }
            </style>
        </head>
        <body>
            <h1>${language === 'pt' ? 'Relatório Mensal' : 'Monthly Report'} - ${escapeHtml(monthName)}</h1>

            ${filterInfo.length > 0 ? `
            <div class="filter-info">
                <h3>${language === 'pt' ? 'Filtros Aplicados' : 'Applied Filters'}</h3>
                <ul>
                    ${filterInfo.map(info => `<li>${info}</li>`).join('')}
                </ul>
            </div>
            ` : ''}

            <h2>${language === 'pt' ? 'Resumo' : 'Summary'}</h2>
            <div class="summary">
                <div class="summary-item">
                    <span>${language === 'pt' ? 'Serviços' : 'Services'}:</span>
                    <span>${services.length}</span>
                </div>
                <div class="summary-item">
                    <span>${language === 'pt' ? 'Horas Totais' : 'Total Hours'}:</span>
                    <span>${services.reduce((sum, s) => sum + s.time_worked, 0).toFixed(1)}h</span>
                </div>
                <div class="summary-item">
                    <span>${language === 'pt' ? 'Total Geral' : 'Grand Total'}:</span>
                    <span>${currencySymbol}${total.toFixed(2)}</span>
                </div>
            </div>

            <h2>${language === 'pt' ? 'Detalhes dos Serviços' : 'Service Details'}</h2>
            <table>
                <thead>
                    <tr>
                        <th>${language === 'pt' ? 'Data' : 'Date'}</th>
                        <th>${language === 'pt' ? 'Cliente' : 'Client'}</th>
                        <th>${language === 'pt' ? 'Horas' : 'Hours'}</th>
                        <th>${language === 'pt' ? 'Taxa/Hora' : 'Rate/Hr'}</th>
                        <th>${language === 'pt' ? 'Total' : 'Total'}</th>
                    </tr>
                </thead>
                <tbody>
    ${rowsHtml}
                <tr class="total-row">
                    <td colspan="4">${language === 'pt' ? 'TOTAL GERAL' : 'GRAND TOTAL'}</td>
                    <td>${currencySymbol}${total.toFixed(2)}</td>
                </tr>
                </tbody>
            </table>

            <p style="margin-top: 40px; color: #999; font-size: 12px; text-align: center;">
                ${language === 'pt' ? 'Gerado por Domestik' : 'Generated by Domestik'} - ${format(new Date(), 'yyyy-MM-dd HH:mm')}
            </p>
        </body>
        </html>
    `;
}

/**
 * Abre a janela de impressão com o relatório - o utilizador escolhe
 * "Guardar como PDF" (é assim que sai um PDF de verdade, sem dependências).
 * Se o browser bloquear a janela, descarrega o HTML como alternativa.
 */
function printReport(html: string, fallbackFilename: string): void {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
        printWindow.document.write(html);
        printWindow.document.close();
        setTimeout(() => printWindow.print(), 250);
        return;
    }
    downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8;' }), fallbackFilename);
}

export function exportToPDF(services: Service[], clients: Client[], language: 'en' | 'pt', selectedDate: Date, filters?: ExportFilters): void {
    const html = buildMonthlyReportHtml(services, clients, language, selectedDate, filters);
    printReport(html, `${reportFileStem(selectedDate)}_Report.html`);
}
