import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Form } from 'react-bootstrap';
import AppNavBar from '../../components/AppNavBar/AppNavBar';
import Loading from '../../components/Loading/Loading';
import { getCollection } from '../../api/firebaseRepository';

const monthNames = ['', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const series = [
  { key: 'perApartment', label: 'Condomínio por apartamento', color: '#155EEF' },
  { key: 'water', label: 'Água (Copasa)', color: '#00A6A6' },
  { key: 'energy', label: 'Energia (Cemig)', color: '#E79B00' },
  { key: 'externalCondo', label: 'Condomínio externo', color: '#D14343' },
  { key: 'conservadora', label: 'Conservadora', color: '#7A45B5' },
];

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const formatMoney = (value) => money.format(value || 0);

const parseMonthId = (id) => {
  const year = Number(String(id).slice(-4));
  const month = Number(String(id).slice(0, -4));
  return year > 1900 && month >= 1 && month <= 12 ? { year, month } : {};
};

const readExpense = (expenses, names) => {
  const key = names.find((name) => expenses[name] !== undefined);
  return key ? Number(expenses[key]) || 0 : 0;
};

const makeRows = (months, finances) => {
  const monthById = new Map(months.map((month) => [month.idCard || month.id, month]));
  const financeById = new Map(finances.map((finance) => [finance.id, finance]));
  const ids = new Set([...monthById.keys(), ...financeById.keys()]);

  return [...ids].map((id) => {
    const month = monthById.get(id) || {};
    const finance = financeById.get(id);
    const parsedId = parseMonthId(id);
    const year = Number(month.year || parsedId.year);
    const monthNumber = Number(month.month || parsedId.month);
    const expenses = finance?.expenses || {};
    const totalCents = Object.values(expenses).reduce((sum, amount) => sum + Math.round((Number(amount) || 0) * 100), 0);
    const divisor = Number(finance?.dividedBy) > 0 ? Number(finance.dividedBy) : 11;

    return {
      id,
      year,
      month: monthNumber,
      label: `${monthNames[monthNumber] || monthNumber}/${String(year).slice(-2)}`,
      perApartment: finance ? totalCents / 100 / divisor : null,
      water: finance ? readExpense(expenses, ['Água', 'Água (Copasa)', 'Copasa']) : null,
      energy: finance ? readExpense(expenses, ['Energia', 'Energia (Cemig)', 'Cemig']) : null,
      externalCondo: finance ? readExpense(expenses, ['Condomínio Externo', 'Condomínio externo']) : null,
      conservadora: finance ? readExpense(expenses, ['Conservadora']) : null,
    };
  }).filter((row) => row.year && row.month >= 1 && row.month <= 12)
    .sort((a, b) => a.year - b.year || a.month - b.month);
};

const getLast12Months = () => {
  const now = new Date();
  const current = now.getFullYear() * 12 + now.getMonth();
  return (year, month) => {
    const value = year * 12 + month - 1;
    return value >= current - 11 && value <= current;
  };
};

const Chart = ({ rows, visible }) => {
  const width = Math.max(720, rows.length * 76 + 82);
  const height = 410;
  const margin = { top: 24, right: 22, bottom: 76, left: 70 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const values = rows.flatMap((row) => series.filter((item) => visible[item.key]).map((item) => row[item.key]).filter((value) => Number.isFinite(value)));
  const maximum = Math.max(...values, 0);
  const stepBase = maximum > 0 ? maximum / 4 : 1;
  const magnitude = 10 ** Math.floor(Math.log10(stepBase));
  const step = Math.ceil(stepBase / magnitude) * magnitude;
  const yMaximum = Math.max(step * 4, step);
  const x = (index) => margin.left + (rows.length <= 1 ? plotWidth / 2 : (index / (rows.length - 1)) * plotWidth);
  const y = (value) => margin.top + plotHeight - (value / yMaximum) * plotHeight;
  const labelPositions = rows.map((row) => {
    const points = series.filter((item) => visible[item.key] && Number.isFinite(row[item.key]))
      .map((item) => ({ key: item.key, labelY: Math.max(margin.top + 11, y(row[item.key]) - 9) }))
      .sort((a, b) => a.labelY - b.labelY);
    const minY = margin.top + 11;
    const maxY = height - margin.bottom - 5;
    points.forEach((point, index) => {
      if (index > 0) point.labelY = Math.max(point.labelY, points[index - 1].labelY + 13);
    });
    if (points.length && points[points.length - 1].labelY > maxY) {
      const shift = points[points.length - 1].labelY - maxY;
      points.forEach((point) => { point.labelY -= shift; });
    }
    if (points.length && points[0].labelY < minY) {
      const shift = minY - points[0].labelY;
      points.forEach((point) => { point.labelY += shift; });
    }
    return Object.fromEntries(points.map((point) => [point.key, point.labelY]));
  });

  const makePath = (key) => {
    let activeSegment = false;
    return rows.map((row, index) => {
      const value = row[key];
      if (!Number.isFinite(value)) {
        activeSegment = false;
        return '';
      }
      const command = activeSegment ? 'L' : 'M';
      activeSegment = true;
      return `${command}${x(index)},${y(value)}`;
    }).filter(Boolean).join(' ');
  };

  if (!rows.length) return <Alert variant="light" className="text-center">Não há despesas registradas para o período selecionado.</Alert>;
  if (!series.some((item) => visible[item.key])) return <Alert variant="light" className="text-center">Marque ao menos uma série para exibir no gráfico.</Alert>;

  return (
    <div style={{ overflowX: 'auto', width: '100%' }}>
      <svg role="img" aria-label="Gráfico de evolução mensal das despesas por apartamento" viewBox={`0 0 ${width} ${height}`} style={{ display: 'block', width: '100%', minWidth: `${width}px`, height: 'auto' }}>
        {[0, 1, 2, 3, 4].map((tick) => {
          const value = yMaximum - tick * step;
          const yPosition = y(value);
          return <g key={tick}><line x1={margin.left} x2={width - margin.right} y1={yPosition} y2={yPosition} stroke="#D9DEE7" strokeDasharray="4 4" /><text x={margin.left - 10} y={yPosition + 4} textAnchor="end" fontSize="12" fill="#495467">{formatMoney(value)}</text></g>;
        })}
        <line x1={margin.left} x2={margin.left} y1={margin.top} y2={height - margin.bottom} stroke="#8792A2" />
        <line x1={margin.left} x2={width - margin.right} y1={height - margin.bottom} y2={height - margin.bottom} stroke="#8792A2" />
        {rows.map((row, index) => <text key={row.id} x={x(index)} y={height - margin.bottom + 22} textAnchor="end" transform={`rotate(-35 ${x(index)} ${height - margin.bottom + 22})`} fontSize="12" fill="#495467">{row.label}</text>)}
        {series.filter((item) => visible[item.key]).map((item) => (
          <g key={item.key}>
            <path d={makePath(item.key)} fill="none" stroke={item.color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            {rows.map((row, index) => Number.isFinite(row[item.key]) && (
              <g key={`${item.key}-${row.id}`}>
              <circle cx={x(index)} cy={y(row[item.key])} r="4" fill={item.color}>
                <title>{`${item.label} · ${row.label}: ${formatMoney(row[item.key])}`}</title>
              </circle>
              <text x={x(index)} y={labelPositions[index][item.key]} textAnchor="middle" fontSize="10" fontWeight="600" fill={item.color} stroke="#fff" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke">
                {formatMoney(row[item.key]).replace(/\u00a0/g, ' ')}
              </text>
              </g>
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
};

const Charts = () => {
  const [rows, setRows] = useState([]);
  const [period, setPeriod] = useState('last12');
  const [selectedYear, setSelectedYear] = useState(String(new Date().getFullYear()));
  const [visible, setVisible] = useState(Object.fromEntries(series.map((item) => [item.key, true])));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getCollection('months'), getCollection('monthFinances')])
      .then(([months, finances]) => { if (active) setRows(makeRows(months, finances)); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Não foi possível carregar os gráficos.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const years = useMemo(() => [...new Set(rows.map((row) => row.year))].sort((a, b) => b - a), [rows]);

  useEffect(() => {
    if (years.length && !years.includes(Number(selectedYear))) setSelectedYear(String(years[0]));
  }, [years, selectedYear]);

  const filteredRows = useMemo(() => {
    if (period === 'all') return rows;
    if (period === 'current') return rows.filter((row) => row.year === new Date().getFullYear());
    if (period === 'year') return rows.filter((row) => row.year === Number(selectedYear));
    const inRange = getLast12Months();
    return rows.filter((row) => inRange(row.year, row.month));
  }, [rows, period, selectedYear]);

  if (loading) return <Loading msgLoading="Carregando gráficos..." />;

  return (
    <section>
      <AppNavBar />
      <main className="container py-4">
        <h1 className="h3">Gráficos</h1>
        <p>Evolução mensal do condomínio por apartamento e das principais despesas.</p>
        {error && <Alert variant="danger">{error}</Alert>}
        <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
          <Form.Group>
            <Form.Label htmlFor="chart-period">Período</Form.Label>
            <Form.Select id="chart-period" value={period} onChange={(event) => setPeriod(event.target.value)}>
              <option value="last12">Últimos 12 meses</option>
              <option value="current">Ano atual</option>
              <option value="year">Ano específico</option>
              <option value="all">Todo o período</option>
            </Form.Select>
          </Form.Group>
          {period === 'year' && (
            <Form.Group>
              <Form.Label htmlFor="chart-year">Ano</Form.Label>
              <Form.Select id="chart-year" value={selectedYear} onChange={(event) => setSelectedYear(event.target.value)}>
                {years.map((year) => <option key={year} value={year}>{year}</option>)}
                {years.length === 0 && <option value={selectedYear}>{selectedYear}</option>}
              </Form.Select>
            </Form.Group>
          )}
        </div>
        <div className="d-flex flex-wrap gap-3 mb-3" aria-label="Séries do gráfico">
          {series.map((item) => (
            <Form.Check
              key={item.key}
              type="checkbox"
              id={`series-${item.key}`}
              label={<span><span aria-hidden="true" style={{ color: item.color, fontWeight: 700 }}>━ </span>{item.label}</span>}
              checked={visible[item.key]}
              onChange={(event) => setVisible((current) => ({ ...current, [item.key]: event.target.checked }))}
            />
          ))}
        </div>
        <Chart rows={filteredRows} visible={visible} />
      </main>
    </section>
  );
};

export default Charts;
