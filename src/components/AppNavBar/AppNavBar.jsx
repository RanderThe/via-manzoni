import React, { useContext } from 'react';
import { Navbar, Container, Nav, Button } from 'react-bootstrap';
import { AuthContext } from '../../context/authContext';

const AppNavBar = () => {
  const { logout, user } = useContext(AuthContext);
  const isAdmin = String(user?.autorization) === '1';

  return (
    <Navbar bg="light" expand="lg">
      <Container fluid>
        <Navbar.Brand href="/" style={{ fontFamily: 'GreatVibes', fontSize: '30px', color: 'inherit', textDecoration: 'none' }}>
          Via Manzoni
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="navbarScroll" />
        <Navbar.Collapse id="navbarScroll">
          <Nav className="me-auto my-2 my-lg-0" style={{ maxHeight: '100px' }} navbarScroll>
            <Nav.Link href="/receipts">Comprovantes</Nav.Link>
            <Nav.Link href="/charts">Gráficos</Nav.Link>
            <Nav.Link href="/reports">Relatórios</Nav.Link>
            {isAdmin && <Nav.Link href="/admin">Administração</Nav.Link>}
            <Nav.Link href="#" disabled>Votações (em construção)</Nav.Link>
            <Nav.Link href="#" disabled>Obras (em construção)</Nav.Link>
          </Nav>
          <Button onClick={logout} variant="outline-warning">Sair</Button>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default AppNavBar;
