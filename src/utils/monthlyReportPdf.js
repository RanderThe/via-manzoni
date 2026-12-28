const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;

const ascii = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/€/g, 'EUR ')
  .replace(/[–—]/g, '-')
  .replace(/[^\x20-\x7E]/g, '');

const escapePdfText = (value) => ascii(value).replace(/[\\()]/g, '\\$&');
const pdfMoney = (value) => ascii(new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0));
const monthLabels = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const text = (x, top, value, size = 11, bold = false, color = '0.16 0.20 0.22') => {
  const y = PAGE_HEIGHT - top;
  return `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfText(value)}) Tj ET\n`;
};

const line = (x1, top1, x2, top2, color = '0.84 0.87 0.88', width = 1) =>
  `${color} RG ${width} w ${x1.toFixed(2)} ${(PAGE_HEIGHT - top1).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_HEIGHT - top2).toFixed(2)} l S\n`;

const rect = (x, top, width, height, color) =>
  `${color} rg ${x.toFixed(2)} ${(PAGE_HEIGHT - top - height).toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f\n`;

const monthDetails = (month, financeById) => {
  const id = month.idCard || month.id;
  const finance = financeById.get(id) || {};
  const expenseItems = Object.entries(finance.expenses || {}).map(([description, amount]) => ({
    description,
    amount: Number(amount) || 0,
  }));
  const totalCents = expenseItems.reduce((sum, item) => sum + Math.round(item.amount * 100), 0);
  const divisor = Number(finance.dividedBy) > 0 ? Number(finance.dividedBy) : 11;
  return { id, finance, expenseItems, total: totalCents / 100, divisor, perApartment: totalCents / 100 / divisor };
};

const historyFor = (targetMonth, financeById) => {
  const targetIndex = Number(targetMonth.year) * 12 + Number(targetMonth.month) - 1;
  return Array.from({ length: 12 }, (_, index) => {
    const absoluteMonth = targetIndex - 11 + index;
    const year = Math.floor(absoluteMonth / 12);
    const monthNumber = absoluteMonth % 12 + 1;
    const id = `${monthNumber}${year}`;
    const finance = financeById.get(id);
    if (!finance) return { year, month: monthNumber, label: `${monthLabels[monthNumber]} ${String(year).slice(-2)}`, value: null };
    const totalCents = Object.values(finance.expenses || {}).reduce((sum, amount) => sum + Math.round((Number(amount) || 0) * 100), 0);
    const divisor = Number(finance.dividedBy) > 0 ? Number(finance.dividedBy) : 11;
    return { year, month: monthNumber, label: `${monthLabels[monthNumber]} ${String(year).slice(-2)}`, value: totalCents / 100 / divisor };
  });
};

const chartPage = (history, title) => {
  let stream = '';
  stream += text(48, 52, 'VIA MANZONI  |  RELATORIO MENSAL', 10, true, '0.36 0.43 0.45');
  stream += text(48, 82, `Evolucao do valor por apartamento - ${title}`, 17, true);
  stream += text(48, 104, 'Ultimos 12 meses ate o periodo fechado', 10, false, '0.42 0.47 0.49');

  const left = 78;
  const right = 550;
  const top = 150;
  const bottom = 680;
  const available = history.map((item) => item.value).filter(Number.isFinite);
  const maxValue = Math.max(...available, 1);
  const yMax = maxValue * 1.15;
  const x = (index) => left + index * (right - left) / 11;
  const y = (value) => bottom - value / yMax * (bottom - top);

  for (let tick = 0; tick <= 4; tick += 1) {
    const value = yMax * (4 - tick) / 4;
    const yPosition = top + tick * (bottom - top) / 4;
    stream += line(left, yPosition, right, yPosition, '0.88 0.90 0.91', .7);
    stream += text(12, yPosition + 3, pdfMoney(value), 8, false, '0.40 0.45 0.47');
  }
  stream += line(left, bottom, right, bottom, '0.58 0.64 0.66', .9);

  let previousPoint = null;
  history.forEach((item, index) => {
    if (!Number.isFinite(item.value)) { previousPoint = null; return; }
    const point = { x: x(index), y: PAGE_HEIGHT - y(item.value) };
    if (previousPoint) {
      stream += `0.28 0.48 0.51 RG 2.2 w ${previousPoint.x.toFixed(2)} ${previousPoint.y.toFixed(2)} m ${point.x.toFixed(2)} ${point.y.toFixed(2)} l S\n`;
    }
    stream += `0.28 0.48 0.51 rg ${(x(index) - 2.5).toFixed(2)} ${(PAGE_HEIGHT - y(item.value) - 2.5).toFixed(2)} 5 5 re f\n`;
    previousPoint = point;
  });

  history.forEach((item, index) => {
    stream += text(x(index) - 13, bottom + 22, item.label, 7, false, '0.35 0.40 0.42');
    if (Number.isFinite(item.value)) stream += text(x(index) - 17, y(item.value) - 10, pdfMoney(item.value), 7, true, '0.24 0.39 0.42');
  });
  stream += rect(48, 756, 10, 3, '0.28 0.48 0.51');
  stream += text(64, 761, 'Valor por apartamento', 9, false, '0.36 0.43 0.45');
  return stream;
};

const makePdf = (streams) => {
  const objects = [];
  const pageIds = streams.map((_, index) => 5 + index * 2);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  streams.forEach((stream, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}endstream`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
};

export const createMonthlyReportPdf = ({ month, finance, finances }) => {
  const financeById = new Map(finances.map((item) => [item.id, item]));
  financeById.set(month.idCard || month.id, finance);
  const details = monthDetails(month, financeById);
  const monthTitle = `${monthNamesFull[Number(month.month)]} ${month.year}`;
  const pages = [];
  let stream = '';
  stream += text(48, 48, 'VIA MANZONI  |  RELATORIO DE DESPESAS', 10, true, '0.36 0.43 0.45');
  stream += text(48, 82, `Prestacao de contas - ${monthTitle}`, 21, true);
  stream += text(48, 104, 'Mes fechado', 10, true, '0.18 0.48 0.36');
  stream += line(48, 122, 547, 122);
  stream += text(48, 151, 'Despesas totais', 10, false, '0.43 0.48 0.50');
  stream += text(48, 180, pdfMoney(details.total), 19, true);
  stream += text(310, 151, 'Apartamentos', 10, false, '0.43 0.48 0.50');
  stream += text(310, 180, String(details.divisor), 19, true);
  stream += rect(48, 202, 499, 76, '0.95 0.97 0.97');
  stream += text(64, 229, 'Valor do condominio por apartamento', 11, false, '0.35 0.42 0.44');
  stream += text(64, 263, pdfMoney(details.perApartment), 24, true, '0.22 0.39 0.42');
  stream += text(48, 314, 'Despesas do mes', 14, true);
  stream += line(48, 330, 547, 330);
  stream += text(48, 351, 'Descricao', 9, true, '0.42 0.47 0.49');
  stream += text(480, 351, 'Valor', 9, true, '0.42 0.47 0.49');
  let rowTop = 376;
  const expenseItems = details.expenseItems.sort((a, b) => a.description.localeCompare(b.description, 'pt-BR'));
  for (const [index, item] of expenseItems.entries()) {
    if (rowTop > 775) {
      pages.push(stream);
      stream = '';
      stream += text(48, 50, `Despesas do mes - continuacao (${monthTitle})`, 15, true);
      stream += line(48, 68, 547, 68);
      rowTop = 94;
    }
    stream += text(48, rowTop, item.description.slice(0, 62), 10);
    stream += text(465, rowTop, pdfMoney(item.amount), 10, true);
    if (index < expenseItems.length - 1) stream += line(48, rowTop + 9, 547, rowTop + 9, '0.91 0.93 0.94', .5);
    rowTop += 22;
  }
  if (!expenseItems.length) stream += text(48, rowTop, 'Nenhuma despesa lancada.', 10, false, '0.43 0.48 0.50');
  pages.push(stream);
  const history = historyFor(month, financeById);
  pages.push(chartPage(history, monthTitle));
  return makePdf(pages);
};

const monthNamesFull = ['', 'Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
