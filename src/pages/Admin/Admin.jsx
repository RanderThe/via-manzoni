import React, { useContext, useEffect, useState } from 'react';
import { Alert, Badge, Button, Table } from 'react-bootstrap';
import AppNavBar from '../../components/AppNavBar/AppNavBar';
import Loading from '../../components/Loading/Loading';
import { getCollection, updtDoc } from '../../api/firebaseRepository';
import { AuthContext } from '../../context/authContext';

const Admin = () => {
  const { user } = useContext(AuthContext);
  const isAdmin = String(user?.autorization) === '1';
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    getCollection('users')
      .then((items) => { if (active) setUsers(items); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Não foi possível carregar os moradores.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isAdmin]);

  const changeAuthorization = async (resident) => {
    const currentAuthorization = String(resident.autorization);
    const nextAuthorization = currentAuthorization === '0' ? '2' : '0';
    setSavingId(resident.id);
    setError('');
    try {
      await updtDoc('users', resident.id, { autorization: nextAuthorization });
      setUsers((current) => current.map((item) => item.id === resident.id
        ? { ...item, autorization: nextAuthorization }
        : item));
    } catch (saveError) {
      setError(saveError.message || 'Não foi possível alterar a permissão.');
    } finally {
      setSavingId('');
    }
  };

  if (!isAdmin) {
    return <section><AppNavBar /><Alert variant="danger" className="m-3">Esta área é exclusiva do síndico.</Alert></section>;
  }
  if (loading) return <Loading msgLoading="Carregando administração..." />;

  return (
    <section>
      <AppNavBar />
      <main className="container py-4">
        <h1 className="h3">Administração</h1>
        <p>Cadastros aprovados podem acessar as informações do condomínio. Somente administradores podem alterar despesas e permissões.</p>
        {error && <Alert variant="danger">{error}</Alert>}
        <Table striped responsive>
          <thead><tr><th>Morador</th><th>Apartamento</th><th>E-mail</th><th>Acesso</th><th>Ação</th></tr></thead>
          <tbody>
            {users.map((resident) => {
              const authorization = String(resident.autorization);
              const approved = authorization === '1' || authorization === '2';
              return (
                <tr key={resident.id}>
                  <td>{resident.name || '—'}</td>
                  <td>{resident.apartment || '—'}</td>
                  <td>{resident.email || '—'}</td>
                  <td><Badge bg={authorization === '1' ? 'primary' : approved ? 'success' : 'secondary'}>{authorization === '1' ? 'Síndico' : approved ? 'Morador aprovado' : 'Pendente'}</Badge></td>
                  <td>
                    <Button size="sm" variant={approved ? 'outline-danger' : 'outline-success'} disabled={savingId === resident.id} onClick={() => changeAuthorization(resident)}>
                      {savingId === resident.id ? 'Salvando...' : approved ? 'Revogar acesso' : 'Aprovar morador'}
                    </Button>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 && <tr><td colSpan="5" className="text-center">Nenhum cadastro encontrado.</td></tr>}
          </tbody>
        </Table>
      </main>
    </section>
  );
};

export default Admin;
