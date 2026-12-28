import React, { useContext, useEffect, useState } from 'react';
import { Alert, Badge, Button, Form, Table } from 'react-bootstrap';
import AppNavBar from '../../components/AppNavBar/AppNavBar';
import Loading from '../../components/Loading/Loading';
import { getCollection, removeDoc, updtDoc } from '../../api/firebaseRepository';
import { AuthContext } from '../../context/authContext';

const elevatedRoles = ['1', '3'];
const Admin = () => {
  const { user } = useContext(AuthContext);
  const isAdmin = user?.isSuperUser === true || elevatedRoles.includes(String(user?.autorization));
  const isSuperUser = user?.isSuperUser === true;
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAdmin) { setLoading(false); return undefined; }
    let active = true;
    getCollection('users').then((items) => { if (active) setUsers(items); })
      .catch((loadError) => { if (active) setError(loadError.message || 'Não foi possível carregar os moradores.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isAdmin]);

  const changeAuthorization = async (resident) => {
    const current = String(resident.autorization);
    if (elevatedRoles.includes(current)) return;
    const next = current === '0' ? '2' : '0';
    setSavingId(resident.id); setError('');
    try {
      await updtDoc('users', resident.id, { autorization: next });
      setUsers((items) => items.map((item) => item.id === resident.id ? { ...item, autorization: next } : item));
    } catch (saveError) { setError(saveError.message || 'Não foi possível alterar a permissão.'); }
    finally { setSavingId(''); }
  };

  const changeRole = async (resident, role) => {
    if (!isSuperUser || resident.id === user.id) return;
    const count = users.filter((item) => elevatedRoles.includes(String(item.autorization)) && item.id !== resident.id).length;
    if (elevatedRoles.includes(role) && count >= 2) { setError('Já existem duas pessoas com poderes de síndico. Remova um cargo antes de atribuir outro.'); return; }
    setSavingId(resident.id); setError('');
    try {
      await updtDoc('users', resident.id, { autorization: role });
      setUsers((items) => items.map((item) => item.id === resident.id ? { ...item, autorization: role } : item));
    } catch (saveError) { setError(saveError.message || 'Não foi possível alterar o cargo.'); }
    finally { setSavingId(''); }
  };

  const deleteUser = async (resident) => {
    if (!isSuperUser || resident.id === user.id) return;
    if (!window.confirm(`Apagar o perfil de ${resident.name || resident.email || 'este utilizador'}?`)) return;
    setSavingId(resident.id); setError('');
    try {
      await removeDoc('users', resident.id);
      setUsers((items) => items.filter((item) => item.id !== resident.id));
    } catch (deleteError) { setError(deleteError.message || 'Não foi possível apagar o utilizador.'); }
    finally { setSavingId(''); }
  };

  if (!isAdmin) return <section><AppNavBar /><Alert variant="danger" className="m-3">Esta área é exclusiva do síndico e subsíndico.</Alert></section>;
  if (loading) return <Loading msgLoading="A carregar administração..." />;

  return <section>
    <AppNavBar />
    <main className="container py-4">
      <h1 className="h3">Administração</h1>
      <p>Cadastros aprovados podem aceder às informações do condomínio. Apenas o superutilizador pode atribuir cargos e apagar perfis.</p>
      {error && <Alert variant="danger">{error}</Alert>}
      <Table striped responsive>
        <thead><tr><th>Morador</th><th>Apartamento</th><th>E-mail</th><th>Acesso</th><th>Ação</th>{isSuperUser && <th>Gestão de cargos</th>}</tr></thead>
        <tbody>{users.map((resident) => {
          const role = String(resident.autorization ?? '0');
          const elevated = elevatedRoles.includes(role);
          const approved = elevated || role === '2';
          return <tr key={resident.id}>
            <td>{resident.name || '—'}</td><td>{resident.apartment || '—'}</td><td>{resident.email || '—'}</td>
            <td><Badge bg={elevated ? 'primary' : approved ? 'success' : 'secondary'}>{role === '1' ? 'Síndico' : role === '3' ? 'Subsíndico' : approved ? 'Morador aprovado' : 'Pendente'}</Badge></td>
            <td>{!elevated && <Button size="sm" variant={approved ? 'outline-danger' : 'outline-success'} disabled={savingId === resident.id} onClick={() => changeAuthorization(resident)}>{savingId === resident.id ? 'A guardar…' : approved ? 'Revogar acesso' : 'Aprovar morador'}</Button>}</td>
            {isSuperUser && <td className="admin-role-actions">
              <Form.Select size="sm" aria-label={`Cargo de ${resident.name || resident.email}`} value={role} disabled={savingId === resident.id || resident.id === user.id} onChange={(event) => changeRole(resident, event.target.value)}>
                <option value="0">Pendente</option><option value="2">Morador</option><option value="1">Síndico</option><option value="3">Subsíndico</option>
              </Form.Select>
              <Button className="mt-2" size="sm" variant="outline-danger" disabled={savingId === resident.id || resident.id === user.id} onClick={() => deleteUser(resident)}>Apagar perfil</Button>
            </td>}
          </tr>;
        })}{users.length === 0 && <tr><td colSpan={isSuperUser ? 6 : 5} className="text-center">Nenhum cadastro encontrado.</td></tr>}</tbody>
      </Table>
    </main>
  </section>;
};
export default Admin;
