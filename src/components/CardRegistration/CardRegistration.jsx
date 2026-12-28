import React, { useState } from 'react';
import { Button, Form } from 'react-bootstrap';
import './CardRegistrationStyle.css';
import '../../assets/App.css';

const monthOptions = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const CardRegistration = ({ createCard, disabled = false }) => {
  const currentYear = new Date().getFullYear();
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [year, setYear] = useState(String(currentYear));
  const [text, setText] = useState('');
  const years = Array.from({ length: 20 }, (_, index) => currentYear - 10 + index);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const created = await createCard(year, month, text);
    if (created) setText('');
  };

  return (
    <div style={{ margin: '10px' }} className="CardRegistration">
      <Form onSubmit={handleSubmit}>
        <Form.Text>Cadastrar um novo mês</Form.Text>
        <Form.Select aria-label="Mês" value={month} onChange={(event) => setMonth(event.target.value)}>
          {monthOptions.map((monthName, index) => <option key={monthName} value={index + 1}>{monthName}</option>)}
        </Form.Select>
        <Form.Select aria-label="Ano" value={year} onChange={(event) => setYear(event.target.value)}>
          {years.map((optionYear) => <option key={optionYear} value={optionYear}>{optionYear}</option>)}
        </Form.Select>
        <Form.Text>Gostaria de relatar algum fato relevante?</Form.Text>
        <Form.Group size="lg">
          <Form.Control as="textarea" rows={2} placeholder="Escreva sua nota..." value={text} onChange={(event) => setText(event.target.value)} />
        </Form.Group>
        <div className="centerButton">
          <Button type="submit" disabled={disabled}>Criar mês</Button>
        </div>
      </Form>
    </div>
  );
};

export default CardRegistration;
