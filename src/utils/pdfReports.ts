import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CashEntry,
  MaterialItem,
  MonthlyReportSummary,
  OfficeSettings,
} from '../types/inugest';
import { formatCurrency, formatDateBR, getStockStatus } from './formatters';

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY: number };
}

function drawInstitutionalHeader(
  doc: jsPDF,
  settings: OfficeSettings,
  title: string,
  subtitle: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, pageWidth, 18, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('InuGest', 14, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Gestão de Estoque e Fluxo de Caixa (Kz)', pageWidth - 14, 12, {
    align: 'right',
  });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(title, 14, 28);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 14, 34);

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(14, 38, pageWidth - 14, 38);

  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`Escritório: ${settings.officeName}`, 14, 44);
  doc.text(`Unidade: ${settings.departmentCode} · ${settings.cityState}`, 14, 49.5);
  doc.text(
    `Responsável: ${settings.managerName} · Emitido em: ${new Date().toLocaleDateString('pt-PT')} às ${new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}`,
    14,
    55
  );

  doc.line(14, 59, pageWidth - 14, 59);
  return 65;
}

function addPageFooters(doc: jsPDF, settings: OfficeSettings) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 14, pageWidth - 14, pageHeight - 14);
    doc.text(`InuGest · ${settings.officeName}`, 14, pageHeight - 9);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 9, {
      align: 'right',
    });
  }
}

export function exportMonthlyReportPDF(
  report: MonthlyReportSummary,
  settings: OfficeSettings
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();

  let cursorY = drawInstitutionalHeader(
    doc,
    settings,
    `Relatório Mensal Automático — ${report.monthLabel}`,
    `Fechamento consolidado de caixa diário, saídas de materiais e situação do estoque`
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Resumo Executivo do Mês', 14, cursorY);
  cursorY += 4;

  autoTable(doc, {
    startY: cursorY,
    head: [['Indicador Financeiro / Operacional', 'Valor Consolidado']],
    body: [
      ['Total de Entradas de Valores', formatCurrency(report.totalCashIn, settings.currency)],
      ['Total de Saídas de Caixa (Despesas)', formatCurrency(report.totalCashOut, settings.currency)],
      ['Saldo Líquido do Mês', formatCurrency(report.netBalance, settings.currency)],
      [
        'Média Diária de Entradas',
        `${formatCurrency(report.dailyAverageIn, settings.currency)} (${report.activeDaysCount} dias ativos)`,
      ],
      [
        'Total de Saídas de Materiais',
        `${report.totalMaterialExits} unidades em ${report.materialExitEvents} requisições`,
      ],
      ['Reposições de Estoque no Mês', `${report.totalMaterialRestocks} unidades`],
      ['Itens em Alerta de Estoque', `${report.lowStockItems.length} item(ns)`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 9.5 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY) + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Entradas por Serviço e Forma de Pagamento', 14, cursorY);
  cursorY += 4;

  autoTable(doc, {
    startY: cursorY,
    head: [['Serviço / Categoria', 'Qtd.', 'Total Recebido']],
    body:
      report.byCategory.length > 0
        ? report.byCategory.map((item) => [
            item.category,
            String(item.count),
            formatCurrency(item.total, settings.currency),
          ])
        : [['Nenhuma entrada registada neste mês', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY) + 6;

  autoTable(doc, {
    startY: cursorY,
    head: [['Forma de Pagamento', 'Lançamentos', 'Total Recebido']],
    body:
      report.byPaymentMethod.length > 0
        ? report.byPaymentMethod.map((item) => [
            item.method,
            String(item.count),
            formatCurrency(item.total, settings.currency),
          ])
        : [['Nenhuma entrada registada neste mês', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY) + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('3. Fechamento Diário de Caixa', 14, cursorY);
  cursorY += 4;

  autoTable(doc, {
    startY: cursorY,
    head: [['Data', 'Registos', 'Entradas', 'Saídas', 'Saldo do Dia']],
    body:
      report.dailySummaries.length > 0
        ? report.dailySummaries.map((d) => [
            formatDateBR(d.date),
            String(d.entryCount),
            formatCurrency(d.totalIn, settings.currency),
            formatCurrency(d.totalOut, settings.currency),
            formatCurrency(d.net, settings.currency),
          ])
        : [['Sem movimentação financeira no período', '-', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY) + 8;

  if (cursorY > 230) {
    doc.addPage();
    cursorY = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('4. Saída de Materiais por Setor e Itens Mais Consumidos', 14, cursorY);
  cursorY += 4;

  autoTable(doc, {
    startY: cursorY,
    head: [['Material', 'Unidade', 'Qtd. Retirada']],
    body:
      report.topConsumedMaterials.length > 0
        ? report.topConsumedMaterials.map((m) => [
            m.materialName,
            m.unit,
            String(m.quantity),
          ])
        : [['Nenhuma saída de material registada neste mês', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY) + 6;

  autoTable(doc, {
    startY: cursorY,
    head: [['Setor Solicitante', 'Requisições', 'Total de Unidades']],
    body:
      report.consumptionBySector.length > 0
        ? report.consumptionBySector.map((s) => [
            s.sector,
            String(s.events),
            String(s.totalUnits),
          ])
        : [['Sem consumo por setor registado', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY) + 8;

  if (report.lowStockItems.length > 0) {
    if (cursorY > 235) {
      doc.addPage();
      cursorY = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('5. Materiais com Necessidade de Reposição', 14, cursorY);
    cursorY += 4;

    autoTable(doc, {
      startY: cursorY,
      head: [['Código', 'Material', 'Saldo Atual', 'Mínimo', 'Situação']],
      body: report.lowStockItems.map((item) => [
        item.code,
        item.name,
        `${item.quantity} ${item.unit}`,
        `${item.minStock} ${item.unit}`,
        getStockStatus(item).label,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [180, 83, 9], textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
      margin: { left: 14, right: 14 },
    });

    cursorY = (doc.lastAutoTable?.finalY || cursorY) + 12;
  }

  if (cursorY > 250) {
    doc.addPage();
    cursorY = 30;
  }
  doc.setDrawColor(148, 163, 184);
  doc.line(20, cursorY + 12, 95, cursorY + 12);
  doc.line(pageWidth - 95, cursorY + 12, pageWidth - 20, cursorY + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(settings.operatorName, 57.5, cursorY + 17, { align: 'center' });
  doc.text('Operador / Caixa', 57.5, cursorY + 21.5, { align: 'center' });

  doc.text(settings.managerName, pageWidth - 57.5, cursorY + 17, { align: 'center' });
  doc.text('Direção / Gerência do Escritório', pageWidth - 57.5, cursorY + 21.5, { align: 'center' });

  addPageFooters(doc, settings);
  doc.save(`InuGest_Relatorio_Mensal_${report.monthKey}.pdf`);
}

export function exportCashFlowPDF(
  entries: CashEntry[],
  periodLabel: string,
  settings: OfficeSettings
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  let cursorY = drawInstitutionalHeader(
    doc,
    settings,
    `Extrato de Caixa Diário — ${periodLabel}`,
    `Registo detalhado de entradas de valores e saídas operacionais`
  );

  const totalIn = entries
    .filter((e) => e.type === 'entrada')
    .reduce((acc, e) => acc + e.amount, 0);
  const totalOut = entries
    .filter((e) => e.type === 'saida')
    .reduce((acc, e) => acc + e.amount, 0);

  autoTable(doc, {
    startY: cursorY,
    head: [['Data / Hora', 'Tipo', 'Descrição', 'Forma', 'Doc.', 'Valor']],
    body:
      entries.length > 0
        ? entries.map((e) => [
            `${formatDateBR(e.date)} ${e.time}`,
            e.type === 'entrada' ? 'Entrada' : 'Saída',
            `${e.description} (${e.category})`,
            e.paymentMethod,
            e.documentRef || '-',
            `${e.type === 'saida' ? '- ' : ''}${formatCurrency(e.amount, settings.currency)}`,
          ])
        : [['Nenhum lançamento encontrado no filtro atual', '-', '-', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: {
      5: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY) + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Entradas: ${formatCurrency(totalIn, settings.currency)}   ·   Saídas: ${formatCurrency(totalOut, settings.currency)}   ·   Saldo: ${formatCurrency(totalIn - totalOut, settings.currency)}`,
    14,
    cursorY
  );

  addPageFooters(doc, settings);
  doc.save(`InuGest_Caixa_${periodLabel.replace(/\s+/g, '_')}.pdf`);
}

export function exportInventoryPDF(
  materials: MaterialItem[],
  settings: OfficeSettings
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  const cursorY = drawInstitutionalHeader(
    doc,
    settings,
    'Inventário Atual de Materiais em Estoque',
    'Posição consolidada de materiais, quantidades mínimas e localização física'
  );

  autoTable(doc, {
    startY: cursorY,
    head: [['Código', 'Produto', 'Categoria', 'Preço', 'Qtd. Atual', 'Mínimo', 'Situação']],
    body:
      materials.length > 0
        ? materials.map((item) => [
            item.code,
            item.name,
            item.category,
            formatCurrency(item.unitPrice, settings.currency),
            `${item.quantity} ${item.unit}`,
            `${item.minStock} ${item.unit}`,
            getStockStatus(item).label,
          ])
        : [['Nenhum material registado', '-', '-', '-', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
      5: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  addPageFooters(doc, settings);
  doc.save(`InuGest_Inventario_${new Date().toISOString().slice(0, 10)}.pdf`);
}
