import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import AppNavBar from '../../components/AppNavBar/AppNavBar';
import CardList from '../../components/CardList/CardList';
import CardRegistration from '../../components/CardRegistration/CardRegistration';
import Loading from '../../components/Loading/Loading';
import { createDocIfNotExists, getCollection, getDocByIDFirebase, postDoc, removeDoc } from '../../api/firebaseRepository';
import { AuthContext } from '../../context/authContext';
import './HomePage.css';

const monthNames = ['', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const formatMoney = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);
const parseMonthId = (id) => ({ month: Number(String(id).slice(0, -4)), year: Number(String(id).slice(-4)) });
const sortMonthsNewestFirst = (monthList) => [...monthList].sort((a, b) => Number(b.year) - Number(a.year) || Number(b.month) - Number(a.month));

const HomePage = () => {
  const [cards, setCards] = useState([]);
  const [finances, setFinances] = useState([]);
  const [notice, setNotice] = useState(null);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingCard, setIsCreatingCard] = useState(false);
  const [isSavingNotice, setIsSavingNotice] = useState(false);
  const [error, setError] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const { user } = useContext(AuthContext);
  const isAdmin = user?.isSuperUser === true || ['1', '3'].includes(String(user?.autorization));
  const canManageNotice = user?.isSuperUser === true || String(user?.autorization) === '1';

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getCollection('months'),
      getCollection('monthFinances'),
      getDocByIDFirebase('specialNotices', 'current'),
    ])
      .then(([monthsResult, financesResult, noticeResult]) => {
        if (!active) return;
        const loadErrors = [];
        if (monthsResult.status === 'fulfilled') setCards(sortMonthsNewestFirst(monthsResult.value));
        else loadErrors.push(`Meses: ${monthsResult.reason?.message || 'sem permissão de leitura.'}`);
        if (financesResult.status === 'fulfilled') setFinances(financesResult.value);
        else loadErrors.push(`Finanças: ${financesResult.reason?.message || 'sem permissão de leitura.'}`);
        if (noticeResult.status === 'fulfilled') {
          setNotice(noticeResult.value);
          setNoticeTitle(noticeResult.value?.title || '');
          setNoticeBody(noticeResult.value?.body || '');
        } else loadErrors.push('Comunicado: sem permissão de leitura; publique as regras atualizadas do Firestore.');
        if (loadErrors.length) setError(`Falha ao carregar ${loadErrors.join(' ')}`);
      })
      .catch((loadError) => { if (active) setError(loadError.message || 'Não foi possível carregar a página inicial.'); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const closedMonth = useMemo(() => {
    const monthById = new Map(cards.map((month) => [month.idCard || month.id, month]));
    return finances.filter((finance) => finance.isClosed === true || monthById.get(finance.id)?.isClosed === true)
      .map((finance) => {
        const month = monthById.get(finance.id) || {};
        const parsed = parseMonthId(finance.id);
        const year = Number(month.year || parsed.year);
        const monthNumber = Number(month.month || parsed.month);
        const expenseCents = Object.values(finance.expenses || {}).reduce((sum, amount) => sum + Math.round((Number(amount) || 0) * 100), 0);
        const dividedBy = Number(finance.dividedBy) > 0 ? Number(finance.dividedBy) : 11;
        return { ...finance, year, month: monthNumber, expenseTotal: expenseCents / 100, dividedBy, perApartment: expenseCents / 100 / dividedBy };
      })
      .filter((finance) => finance.year > 1900 && finance.month >= 1 && finance.month <= 12)
      .sort((a, b) => b.year - a.year || b.month - a.month)[0] || null;
  }, [cards, finances]);

  const createCard = async (year, month, text) => {
    const numericYear = Number(year);
    const numericMonth = Number(month);
    const idCard = `${numericMonth}${numericYear}`;
    if (cards.some((card) => Number(card.year) === numericYear && Number(card.month) === numericMonth)) {
      setError('Este mês já está cadastrado.');
      return false;
    }
    const newCard = { year: numericYear, month: numericMonth, text: text || '', idCard };
    setIsCreatingCard(true);
    try {
      const created = await createDocIfNotExists('months', idCard, newCard);
      if (!created) { setError('Este mês já está cadastrado.'); return false; }
      setCards((current) => sortMonthsNewestFirst([...current, newCard]));
      setError('');
      return true;
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível criar o mês.');
      return false;
    } finally { setIsCreatingCard(false); }
  };

  const deleteCard = async (indexCard) => {
    const card = cards[indexCard];
    if (!card) return;
    const idCard = card.idCard || card.id;
    try {
      await removeDoc('months', idCard);
      setCards((current) => current.filter((item) => (item.idCard || item.id) !== idCard));
      setError('');
    } catch (deleteError) { setError(deleteError.message || 'Não foi possível excluir o mês.'); }
  };

  const saveNotice = async (event) => {
    event.preventDefault();
    const nextNotice = { title: noticeTitle.trim(), body: noticeBody.trim(), updatedAt: new Date().toISOString() };
    if (!nextNotice.title || !nextNotice.body) { setNoticeMessage('Preencha o título e o comunicado.'); return; }
    setIsSavingNotice(true);
    setNoticeMessage('');
    try {
      await postDoc('specialNotices', 'current', nextNotice);
      setNotice(nextNotice);
      setNoticeMessage('Comunicado publicado.');
    } catch (saveError) { setNoticeMessage(saveError.message || 'Não foi possível publicar o comunicado.'); }
    finally { setIsSavingNotice(false); }
  };

  const clearNotice = async () => {
    setIsSavingNotice(true);
    setNoticeMessage('');
    try {
      await removeDoc('specialNotices', 'current');
      setNotice(null);
      setNoticeTitle('');
      setNoticeBody('');
      setNoticeMessage('Comunicado removido.');
    } catch (deleteError) { setNoticeMessage(deleteError.message || 'Não foi possível remover o comunicado.'); }
    finally { setIsSavingNotice(false); }
  };

  if (isLoading) return <Loading msgLoading="A carregar o condomínio..." />;

  return (
    <section className="home-page">
      <AppNavBar />
      <main className="container home-content py-4 py-md-5">
        <header className="home-greeting mb-4">
          <div>
            <p className="home-eyebrow mb-1">CONDOMÍNIO VIA MANZONI</p>
            <h1 className="h3 mb-1">Olá{user?.name ? `, ${user.name.split(' ')[0]}` : ''}</h1>
            <p className="text-muted mb-0">{user?.apartment ? `Apartamento ${user.apartment}` : 'Acompanhe as informações do condomínio.'}</p>
          </div>
          <span className="home-greeting-mark" aria-hidden="true">VM</span>
        </header>

        {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}

        <Row className="g-4">
          <Col xs={12} lg={7}>
            <Card className="home-summary-card h-100">
              <Card.Body className="p-4 p-md-5">
                <div className="d-flex justify-content-between align-items-start gap-3">
                  <div>
                    <p className="home-eyebrow mb-2">RESUMO DA PRESTAÇÃO DE CONTAS</p>
                    <h2 className="h4 mb-1">{closedMonth ? `${monthNames[closedMonth.month]} ${closedMonth.year}` : 'Ainda sem mês fechado'}</h2>
                  </div>
                  {closedMonth && <Badge bg="success" className="home-closed-badge">Fechado</Badge>}
                </div>
                {closedMonth ? <>
                  <p className="home-amount-label mt-4 mb-1">Valor por apartamento</p>
                  <p className="home-amount mb-3">{formatMoney(closedMonth.perApartment)}</p>
                  <div className="home-summary-meta">
                    <span>Despesas totais</span><strong>{formatMoney(closedMonth.expenseTotal)}</strong>
                    <span>Dividido por</span><strong>{closedMonth.dividedBy} apartamentos</strong>
                  </div>
                  {closedMonth.period && <p className="small mt-3 mb-0 opacity-75">{closedMonth.period}</p>}
                  <Button as={Link} to={`/cardDetail/${closedMonth.id}`} variant="light" className="mt-4">Ver detalhes do mês</Button>
                </> : <>
                  <p className="text-muted mt-4 mb-0">Quando o síndico lançar as despesas e marcar um mês como fechado, o valor por apartamento aparecerá aqui.</p>
                  {isAdmin && cards.length > 0 && <Button as={Link} to={`/cardDetail/${cards[0].idCard || cards[0].id}`} variant="outline-primary" className="mt-3">Abrir mês mais recente</Button>}
                </>}
              </Card.Body>
            </Card>
          </Col>
          <Col xs={12} lg={5}>
            <Card className="home-notice-card h-100">
              <Card.Body className="p-4">
                <div className="home-notice-heading mb-3"><span aria-hidden="true">✦</span><h2 className="h5 mb-0">Comunicado especial</h2></div>
                {notice ? <div className="home-notice-content">
                  <h3 className="h6">{notice.title}</h3>
                  <p className="mb-0">{notice.body}</p>
                </div> : <p className="text-muted mb-0">Não há comunicados especiais neste momento.</p>}
                {canManageNotice && <details className="home-notice-editor mt-4">
                  <summary>{notice ? 'Editar comunicado' : 'Publicar comunicado'}</summary>
                  <Form onSubmit={saveNotice} className="mt-3">
                    <Form.Group className="mb-2" controlId="special-notice-title">
                      <Form.Label>Título</Form.Label>
                      <Form.Control value={noticeTitle} onChange={(event) => setNoticeTitle(event.target.value)} maxLength={90} required />
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="special-notice-body">
                      <Form.Label>Mensagem</Form.Label>
                      <Form.Control as="textarea" rows={4} value={noticeBody} onChange={(event) => setNoticeBody(event.target.value)} maxLength={700} required />
                    </Form.Group>
                    <div className="d-flex flex-wrap gap-2">
                      <Button type="submit" size="sm" disabled={isSavingNotice}>{isSavingNotice ? <><Spinner size="sm" className="me-2" />A guardar</> : 'Publicar'}</Button>
                      {notice && <Button type="button" size="sm" variant="outline-danger" disabled={isSavingNotice} onClick={clearNotice}>Remover</Button>}
                    </div>
                    {noticeMessage && <p className="small mt-2 mb-0" role="status">{noticeMessage}</p>}
                  </Form>
                </details>}
              </Card.Body>
            </Card>
          </Col>
        </Row>

        {isAdmin && <div className="mt-4"><CardRegistration createCard={createCard} disabled={isCreatingCard} /></div>}
        <section className="home-history mt-5" aria-labelledby="home-history-title">
          <div className="d-flex justify-content-between align-items-end mb-3 gap-3">
            <div><p className="home-eyebrow mb-1">CONSULTA</p><h2 id="home-history-title" className="h4 mb-0">Histórico mensal</h2></div>
            <Button as={Link} to="/charts" variant="outline-secondary" size="sm">Ver gráficos</Button>
          </div>
          {cards.length ? <CardList deleteCard={deleteCard} cards={cards} /> : <p className="text-muted">Ainda não há meses cadastrados.</p>}
        </section>
      </main>
    </section>
  );
};

export default HomePage;
