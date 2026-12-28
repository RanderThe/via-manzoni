import React, { useContext, useEffect, useState } from 'react';
import { Alert } from 'react-bootstrap';
import CardList from '../../components/CardList/CardList';
import CardRegistration from '../../components/CardRegistration/CardRegistration';
import AppNavBar from '../../components/AppNavBar/AppNavBar';
import Loading from '../../components/Loading/Loading';
import { createDocIfNotExists, getCollection, removeDoc } from '../../api/firebaseRepository';
import { AuthContext } from '../../context/authContext';

const sortMonthsNewestFirst = (monthList) => [...monthList].sort((a, b) =>
  Number(b.year) - Number(a.year) || Number(b.month) - Number(a.month));

const HomePage = () => {
  const [cards, setCards] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingCard, setIsCreatingCard] = useState(false);
  const [error, setError] = useState('');
  const { user } = useContext(AuthContext);

  useEffect(() => {
    let active = true;
    getCollection('months')
      .then((monthList) => { if (active) setCards(sortMonthsNewestFirst(monthList)); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Não foi possível carregar os meses.'); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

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
      if (!created) {
        setError('Este mês já está cadastrado.');
        return false;
      }
      setCards((current) => sortMonthsNewestFirst([...current, newCard]));
      setError('');
      return true;
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível criar o mês.');
      return false;
    } finally {
      setIsCreatingCard(false);
    }
  };

  const deleteCard = async (indexCard) => {
    const card = cards[indexCard];
    if (!card) return;
    const idCard = card.idCard || card.id;
    try {
      await removeDoc('months', idCard);
      setCards((current) => current.filter((item) => (item.idCard || item.id) !== idCard));
      setError('');
    } catch (deleteError) {
      setError(deleteError.message || 'Não foi possível excluir o mês.');
    }
  };

  if (isLoading) return <Loading msgLoading="Carregando meses..." />;

  return (
    <section>
      <AppNavBar />
      {error && <Alert variant="danger" className="m-3">{error}</Alert>}
      {String(user?.autorization) === '1' && <CardRegistration createCard={createCard} disabled={isCreatingCard} />}
      <CardList deleteCard={deleteCard} cards={cards} />
    </section>
  );
};

export default HomePage;
