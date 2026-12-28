import React, { useState } from 'react';
import { Alert, Button, Col, Container, Form, Row } from 'react-bootstrap';
import './CardDetailRegistrationStyle.css';

const emptyFinances = () => ({ entries: { Condomínio: 0 }, expenses: {} });

const recurringExpenses = [
  { key: 'Condomínio Externo', label: 'Condomínio externo' },
  { key: 'Água', label: 'Água (Copasa)' },
  { key: 'Energia', label: 'Energia (Cemig)' },
  { key: 'Fundo de caixa do condomínio', label: 'Fundo de caixa' },
  { key: 'Conservadora', label: 'Conservadora' },
];

const parseAmount = (value) => {
  const normalized = value.trim().replace(/R\$\s?/gi, '').replace(/\s/g, '');
  if (!normalized) return NaN;
  const amount = normalized.includes(',')
    ? Number(normalized.replace(/\./g, '').replace(',', '.'))
    : Number(normalized);
  return Number.isFinite(amount) && amount >= 0 ? amount : NaN;
};

const CardDetailRegistration = ({ cardData, createItem, disabled = false }) => {
  const [period, setPeriod] = useState(cardData?.period || '');
  const [dividedBy, setDividedBy] = useState(String(cardData?.dividedBy || 11));
  const [isClosed, setIsClosed] = useState(cardData?.isClosed === true);
  const [recurringValues, setRecurringValues] = useState({});
  const [descExtra, setDescExtra] = useState('');
  const [valueExtra, setValueExtra] = useState('');
  const [descEntry, setDescEntry] = useState('');
  const [valueEntry, setValueEntry] = useState('');
  const [formError, setFormError] = useState('');

  const saveMetadata = async (event) => {
    event.preventDefault();
    const divisor = Number(dividedBy);
    if (!Number.isInteger(divisor) || divisor < 1) {
      setFormError('Informe uma quantidade de apartamentos válida.');
      return;
    }
    setFormError('');
    try {
      await createItem({
        ...(cardData || emptyFinances()),
        period: period.trim(),
        dividedBy: divisor,
        isClosed,
      });
    } catch { /* The parent shows the save error. */ }
  };

  const setMonthClosed = async (nextClosed) => {
    const divisor = Number(dividedBy);
    if (!Number.isInteger(divisor) || divisor < 1) {
      setFormError('Informe uma quantidade de apartamentos válida antes de fechar o mês.');
      return;
    }
    const previous = isClosed;
    setIsClosed(nextClosed);
    setFormError('');
    try {
      await createItem({
        ...(cardData || emptyFinances()),
        period: period.trim(),
        dividedBy: divisor,
        isClosed: nextClosed,
      });
    } catch {
      setIsClosed(previous);
    }
  };

  const saveRecurringExpenses = async (event) => {
    event.preventDefault();
    const filledValues = recurringExpenses.filter(({ key }) => recurringValues[key]?.trim());
    if (filledValues.length === 0) {
      setFormError('Informe ao menos um valor de despesa recorrente.');
      return;
    }
    const updatedExpenses = {};
    for (const { key } of filledValues) {
      const amount = parseAmount(recurringValues[key]);
      if (!Number.isFinite(amount)) {
        setFormError(`Informe um valor válido para ${key}.`);
        return;
      }
      updatedExpenses[key] = amount;
    }
    setFormError('');
    try {
      await createItem({
        ...(cardData || emptyFinances()),
        expenses: { ...(cardData?.expenses || {}), ...updatedExpenses },
      });
      setRecurringValues({});
    } catch { /* The parent shows the save error. */ }
  };

  const saveExtraExpense = async (event) => {
    event.preventDefault();
    const description = descExtra.trim();
    const amount = parseAmount(valueExtra);
    if (!description || !Number.isFinite(amount)) {
      setFormError('Informe a descrição e um valor válido para a despesa.');
      return;
    }
    setFormError('');
    try {
      await createItem({
        ...(cardData || emptyFinances()),
        expenses: { ...(cardData?.expenses || {}), [description]: amount },
      });
      setDescExtra('');
      setValueExtra('');
    } catch { /* The parent shows the save error. */ }
  };

  const saveEntry = async (event) => {
    event.preventDefault();
    const description = descEntry.trim();
    const amount = parseAmount(valueEntry);
    if (!description || !Number.isFinite(amount)) {
      setFormError('Informe a descrição e um valor válido para a entrada.');
      return;
    }
    setFormError('');
    try {
      await createItem({
        ...(cardData || emptyFinances()),
        entries: { ...(cardData?.entries || emptyFinances().entries), [description]: amount },
      });
      setDescEntry('');
      setValueEntry('');
    } catch { /* The parent shows the save error. */ }
  };

  if (cardData?.isClosed === true) {
    return (
      <div className="CardDetailRegistration">
        <Container fluid>
          <Alert variant="success" className="mb-0 d-flex flex-wrap justify-content-between align-items-center gap-3">
            <span><strong>Mês fechado.</strong> Os lançamentos estão bloqueados e o valor deste mês já pode aparecer na página inicial.</span>
            <Button size="sm" variant="outline-success" disabled={disabled} onClick={() => setMonthClosed(false)}>Reabrir mês</Button>
          </Alert>
          {formError && <Alert variant="danger" className="mt-3 mb-0">{formError}</Alert>}
        </Container>
      </div>
    );
  }

  return (
    <div className="CardDetailRegistration">
      <Container fluid>
        <h2 className="h5">Administração das despesas</h2>
        <Form onSubmit={saveMetadata} className="mb-3">
          <Row className="g-2 align-items-end">
            <Col xs={12} md={7}>
              <Form.Label>Referência / período de pagamento</Form.Label>
              <Form.Control maxLength={120} placeholder="Despesas de outubro pagas em novembro" value={period} onChange={(event) => setPeriod(event.target.value)} />
            </Col>
            <Col xs={6} md={3}>
              <Form.Label>Dividir por quantos apartamentos?</Form.Label>
              <Form.Control type="number" min="1" max="1000" step="1" value={dividedBy} onChange={(event) => setDividedBy(event.target.value)} required />
            </Col>
            <Col xs={12} md={2}>
              <Button type="submit" disabled={disabled} className="w-100">Salvar resumo</Button>
            </Col>
          </Row>
          <div className="mt-3">
            <Form.Check type="switch" id="close-condo-month" label="Marcar este mês como fechado" checked={isClosed} disabled={disabled} onChange={(event) => setMonthClosed(event.target.checked)} />
            <Form.Text>Ao ativar, o fecho é gravado imediatamente e os lançamentos ficam bloqueados. O valor por apartamento será calculado pelas despesas.</Form.Text>
          </div>
        </Form>

        <Form onSubmit={saveRecurringExpenses} className="mb-3">
          <Form.Label>Despesas recorrentes</Form.Label>
          <Row className="g-2">
            {recurringExpenses.map(({ key, label }) => (
              <Col xs={12} sm={6} lg key={key}>
                <Form.Label htmlFor={`expense-${key}`}>{label}</Form.Label>
                <Form.Control
                  id={`expense-${key}`}
                  type="text"
                  inputMode="decimal"
                  placeholder="Valor"
                  value={recurringValues[key] || ''}
                  onChange={(event) => setRecurringValues((current) => ({ ...current, [key]: event.target.value }))}
                />
              </Col>
            ))}
          </Row>
          <Form.Text>Preencha as despesas que se aplicam neste mês. Valor com ponto ou vírgula é aceito.</Form.Text>
          <div className="centerButton"><Button type="submit" disabled={disabled}>Registrar despesas recorrentes</Button></div>
        </Form>

        <Form onSubmit={saveExtraExpense} className="mb-3">
          <Form.Label>Despesa customizada</Form.Label>
          <Row className="g-2 align-items-end">
            <Col xs={12} md={6}>
              <Form.Label htmlFor="extra-expense-description">Descrição</Form.Label>
              <Form.Control id="extra-expense-description" required maxLength={100} placeholder="Ex.: Reparo no portão" value={descExtra} onChange={(event) => setDescExtra(event.target.value)} />
            </Col>
            <Col xs={8} md={4}>
              <Form.Label htmlFor="extra-expense-amount">Valor</Form.Label>
              <Form.Control id="extra-expense-amount" required type="text" inputMode="decimal" placeholder="Valor" value={valueExtra} onChange={(event) => setValueExtra(event.target.value)} />
            </Col>
            <Col xs={4} md={2}><Button type="submit" disabled={disabled} className="w-100">Adicionar</Button></Col>
          </Row>
        </Form>

        <Form onSubmit={saveEntry}>
          <Form.Label>Registrar entrada</Form.Label>
          <Row className="g-2 align-items-end">
            <Col xs={12} md={5}><Form.Control required maxLength={100} aria-label="Descrição da entrada" placeholder="Descrição" value={descEntry} onChange={(event) => setDescEntry(event.target.value)} /></Col>
            <Col xs={8} md={4}><Form.Control required type="text" inputMode="decimal" aria-label="Valor da entrada" placeholder="Valor" value={valueEntry} onChange={(event) => setValueEntry(event.target.value)} /></Col>
            <Col xs={4} md={3}><Button type="submit" disabled={disabled} className="w-100">Registrar entrada</Button></Col>
          </Row>
        </Form>
        {formError && <Alert variant="danger" className="mt-3 mb-0">{formError}</Alert>}
      </Container>
    </div>
  );
};

export default CardDetailRegistration;
