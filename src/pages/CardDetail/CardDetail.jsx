import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Col, Row, Spinner, Table } from 'react-bootstrap';
import { useNavigate, useParams } from 'react-router-dom';
import AppNavBar from '../../components/AppNavBar/AppNavBar';
import CardDetailRegistration from '../../components/CardDetailRegistration/CardDetailRegistration';
import Loading from '../../components/Loading/Loading';
import { AuthContext } from '../../context/authContext';
import { getCollection, getDocByIDFirebase, postDoc, replaceDoc, updtDoc } from '../../api/firebaseRepository';
import { createMonthlyReportPdf } from '../../utils/monthlyReportPdf';

const emptyFinances = () => ({ entries: { Condomínio: 0 }, expenses: {} });
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const formatMoney = (value) => currency.format(Number(value) || 0);
const monthNames = ['', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const parseMonthId = (id) => ({
  month: Number(String(id).slice(0, -4)),
  year: Number(String(id).slice(-4)),
});

const CardDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const isAdmin = user?.isSuperUser === true || ['1', '3'].includes(String(user?.autorization));
  const [monthFinances, setMonthFinances] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [shareMessage, setShareMessage] = useState('');
  const [isSharingReport, setIsSharingReport] = useState(false);
  const [months, setMonths] = useState([]);
  const [historyFinances, setHistoryFinances] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [downloadPdf, setDownloadPdf] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getCollection('months'), getCollection('monthFinances')])
      .then(([monthResult, financeResult]) => {
        if (!active) return;
        if (monthResult.status === 'fulfilled') {
          setMonths(monthResult.value.sort((a, b) => Number(a.year) - Number(b.year) || Number(a.month) - Number(b.month)));
        }
        if (financeResult.status === 'fulfilled') setHistoryFinances(financeResult.value);
      })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    if (downloadPdf?.url) URL.revokeObjectURL(downloadPdf.url);
  }, [downloadPdf]);

  useEffect(() => {
    let active = true;
    const loadFinances = async () => {
      setIsLoading(true);
      setError('');
      try {
        const result = await getDocByIDFirebase('monthFinances', id);
        if (active) setMonthFinances(result);
      } catch (loadError) {
        if (active) setError(loadError.message || 'Não foi possível carregar as finanças.');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    loadFinances();
    return () => { active = false; };
  }, [id]);

  const saveFinances = async (nextFinances) => {
    setIsSaving(true);
    setError('');
    try {
      if (monthFinances) await replaceDoc('monthFinances', id, nextFinances);
      else await postDoc('monthFinances', id, nextFinances);
      if ((monthFinances?.isClosed === true) !== (nextFinances.isClosed === true)) {
        const parsed = parseMonthId(id);
        await updtDoc('months', id, { ...parsed, idCard: id, isClosed: nextFinances.isClosed === true });
      }
      setMonthFinances(nextFinances);
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível salvar as finanças.');
      throw saveError;
    } finally {
      setIsSaving(false);
    }
  };

  const deleteItem = async (description, type) => {
    if (!isAdmin || monthFinances?.isClosed === true || !monthFinances?.[type] || !(description in monthFinances[type])) return;
    const nextFinances = { ...monthFinances, [type]: { ...monthFinances[type] } };
    delete nextFinances[type][description];
    try { await saveFinances(nextFinances); } catch { /* The page shows the save error. */ }
  };

  const downloadMonthlyReport = () => {
    try {
      const pdf = createMonthlyReportPdf({ month: currentMonth, finance: monthFinances, finances: historyFinances });
      const fileName = `via-manzoni-relatorio-${currentMonth.year}-${String(currentMonth.month).padStart(2, '0')}.pdf`;
      const url = URL.createObjectURL(pdf);
      setDownloadPdf({ url, fileName });
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setShareMessage('Se o download n\u00e3o come\u00e7ar, clique no bot\u00e3o abaixo e anexe o PDF no WhatsApp ou no e-mail.');
    } catch (downloadError) {
      setShareMessage(downloadError.message || 'N\u00e3o foi poss\u00edvel gerar o PDF.');
    }
  };

  const shareMonthlyReport = async () => {
    setIsSharingReport(true);
    setShareMessage('');
    try {
      const pdf = createMonthlyReportPdf({ month: currentMonth, finance: monthFinances, finances: historyFinances });
      const fileName = `via-manzoni-relatorio-${currentMonth.year}-${String(currentMonth.month).padStart(2, '0')}.pdf`;
      const file = new File([pdf], fileName, { type: 'application/pdf' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Relat\u00f3rio Via Manzoni - ${monthTitle}`, text: `Presta\u00e7\u00e3o de contas de ${monthTitle}.` });
      } else {
        downloadMonthlyReport();
      }
    } catch (shareError) {
      if (shareError?.name !== 'AbortError') setShareMessage(shareError.message || 'N\u00e3o foi poss\u00edvel gerar ou compartilhar o PDF.');
    } finally {
      setIsSharingReport(false);
    }
  };
  const expenses = monthFinances?.expenses || {};
  const entries = monthFinances?.entries || emptyFinances().entries;
  const totalExpenses = useMemo(() => Object.values(expenses).reduce((sum, value) => sum + Math.round((Number(value) || 0) * 100), 0) / 100, [expenses]);
  const dividedBy = Number(monthFinances?.dividedBy) > 0 ? Number(monthFinances.dividedBy) : 11;
  const isClosed = monthFinances?.isClosed === true;
  const canEdit = isAdmin && !isClosed;
  const currentMonthIndex = months.findIndex((month) => (month.idCard || month.id) === id);
  const currentMonth = currentMonthIndex >= 0 ? months[currentMonthIndex] : parseMonthId(id);
  const previousMonth = currentMonthIndex > 0 ? months[currentMonthIndex - 1] : null;
  const nextMonth = currentMonthIndex >= 0 && currentMonthIndex < months.length - 1 ? months[currentMonthIndex + 1] : null;
  const monthTitle = monthNames[Number(currentMonth.month)]
    ? `${monthNames[Number(currentMonth.month)]} ${currentMonth.year}`
    : 'Mês';

  if (isLoading) return <Loading msgLoading="Carregando finanças..." />;

  return (
    <section>
      <AppNavBar />
      {error && <Alert variant="danger" className="m-3">{error}</Alert>}
      <header className="container d-flex align-items-center justify-content-between gap-3 py-3">
        <Button
          variant="outline-secondary"
          aria-label="Ir para o mês anterior"
          title="Mês anterior"
          disabled={!previousMonth}
          onClick={() => navigate(`/cardDetail/${previousMonth.idCard || previousMonth.id}`)}
        >←</Button>
        <div className="text-center">
          <h1 className="h3 mb-0">{monthTitle}</h1>
          {isClosed && <Badge bg="success" className="mt-2">Mês fechado</Badge>}
          {monthFinances?.period && <p className="text-muted mb-0">{monthFinances.period}</p>}
          {isClosed && <div className="d-flex justify-content-center flex-wrap gap-2 mt-2">
            <Button size="sm" variant="outline-secondary" disabled={isSharingReport || historyLoading} onClick={shareMonthlyReport}>
              {isSharingReport || historyLoading ? <><Spinner size="sm" className="me-2" />Preparando PDF...</> : 'Compartilhar PDF'}
            </Button>
            <Button size="sm" variant="outline-primary" disabled={historyLoading} onClick={downloadMonthlyReport}>Baixar PDF</Button>
          </div>}
        </div>
        <Button
          variant="outline-secondary"
          aria-label="Ir para o próximo mês"
          title="Próximo mês"
          disabled={!nextMonth}
          onClick={() => navigate(`/cardDetail/${nextMonth.idCard || nextMonth.id}`)}
        >→</Button>
      </header>
      {shareMessage && <Alert variant="info" className="container" dismissible onClose={() => setShareMessage('')}>
        {shareMessage}
        {downloadPdf && <div className="mt-2"><Button size="sm" variant="outline-primary" href={downloadPdf.url} download={downloadPdf.fileName}>Baixar PDF</Button></div>}
      </Alert>}
      {isAdmin && (
        <CardDetailRegistration
          key={id}
          createItem={saveFinances}
          cardData={monthFinances}
          disabled={isSaving}
        />
      )}
      <div className="centerContent">
        <Row className="justify-content-center my-3">
          <Col xs={12} md={5}>
            <Alert variant="info" className="text-center mb-0">
              <strong>Total das despesas: {formatMoney(totalExpenses)}</strong>
              <div>Dividido por {dividedBy} apartamentos: <strong>{formatMoney(totalExpenses / dividedBy)} por apartamento</strong></div>
            </Alert>
          </Col>
        </Row>
        <Row>
          <Col>
            <Table striped responsive>
              <thead><tr><th>Despesas</th><th className="text-end">Valor</th>{canEdit && <th />}</tr></thead>
              <tbody style={{ background: '#E3A4AD' }}>
                {Object.entries(expenses).map(([description, amount]) => (
                  <tr key={description}>
                    <td>{description}</td><td className="text-end">{formatMoney(amount)}</td>
                    {canEdit && <td className="text-end"><button type="button" className="btn btn-link" disabled={isSaving} onClick={() => deleteItem(description, 'expenses')}>Excluir</button></td>}
                  </tr>
                ))}
                {Object.keys(expenses).length === 0 && <tr><td colSpan={canEdit ? 3 : 2} className="text-center">Nenhuma despesa registrada.</td></tr>}
                <tr className="fw-bold"><td>Total</td><td className="text-end">{formatMoney(totalExpenses)}</td>{canEdit && <td />}</tr>
              </tbody>
            </Table>
          </Col>
          <Col>
            <Table striped responsive>
              <thead><tr><th>Entradas</th><th className="text-end">Valor</th>{canEdit && <th />}</tr></thead>
              <tbody style={{ background: '#B2D9F0' }}>
                {Object.entries(entries).map(([description, amount]) => (
                  <tr key={description}>
                    <td>{description}</td><td className="text-end">{formatMoney(amount)}</td>
                    {canEdit && description !== 'Condomínio' && <td className="text-end"><button type="button" className="btn btn-link" disabled={isSaving} onClick={() => deleteItem(description, 'entries')}>Excluir</button></td>}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Col>
        </Row>
      </div>
    </section>
  );
};

export default CardDetail;
