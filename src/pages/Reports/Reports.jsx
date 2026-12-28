import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Row } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import AppNavBar from '../../components/AppNavBar/AppNavBar';
import Loading from '../../components/Loading/Loading';
import { getCollection } from '../../api/firebaseRepository';

const monthNames = ['', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const formatMoney = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);

const Reports = () => {
  const [months, setMonths] = useState([]);
  const [finances, setFinances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getCollection('months'), getCollection('monthFinances')])
      .then(([monthList, financeList]) => {
        if (!active) return;
        setMonths(monthList.sort((a, b) => Number(b.year) - Number(a.year) || Number(b.month) - Number(a.month)));
        setFinances(financeList);
      })
      .catch((loadError) => { if (active) setError(loadError.message || 'Não foi possível carregar os relatórios.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const financeById = useMemo(() => new Map(finances.map((finance) => [finance.id, finance])), [finances]);

  if (loading) return <Loading msgLoading="A carregar relatórios..." />;

  return <section className="min-vh-100 bg-light">
    <AppNavBar />
    <main className="container py-4 py-md-5">
      <header className="mb-4">
        <p className="small fw-bold text-uppercase text-secondary mb-1" style={{ letterSpacing: '.12em' }}>Via Manzoni</p>
        <h1 className="h3 mb-2">Relatórios mensais</h1>
        <p className="text-muted mb-0">Consulte despesas, entradas e o resumo de cada mês.</p>
      </header>
      {error && <Alert variant="danger">{error}</Alert>}
      {months.length ? <Row xs={1} md={2} xl={3} className="g-3">
        {months.map((month) => {
          const id = month.idCard || month.id;
          const finance = financeById.get(id);
          const expensesCents = Object.values(finance?.expenses || {}).reduce((sum, amount) => sum + Math.round((Number(amount) || 0) * 100), 0);
          const divisor = Number(finance?.dividedBy) > 0 ? Number(finance.dividedBy) : 11;
          return <Col key={id}>
            <Card className="h-100 border-0 shadow-sm">
              <Card.Body className="d-flex flex-column p-4">
                <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                  <h2 className="h5 mb-0">{monthNames[Number(month.month)]} {month.year}</h2>
                  {finance?.isClosed && <Badge bg="success">Fechado</Badge>}
                </div>
                {month.text && <p className="text-muted small">{month.text}</p>}
                {finance ? <div className="small text-muted mb-3">
                  <div className="d-flex justify-content-between gap-2"><span>Despesas totais</span><strong className="text-body">{formatMoney(expensesCents / 100)}</strong></div>
                  <div className="d-flex justify-content-between gap-2 mt-1"><span>Por apartamento</span><strong className="text-body">{formatMoney(expensesCents / 100 / divisor)}</strong></div>
                </div> : <p className="small text-muted mb-3">Ainda sem valores lançados.</p>}
                <Button as={Link} to={`/cardDetail/${id}`} variant="outline-primary" className="mt-auto">Abrir relatório</Button>
              </Card.Body>
            </Card>
          </Col>;
        })}
      </Row> : !error && <Alert variant="light" className="text-center">Ainda não há relatórios mensais disponíveis.</Alert>}
    </main>
  </section>;
};

export default Reports;
