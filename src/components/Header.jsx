import { NavLink, Link, useMatch } from 'react-router-dom';
import './Header.css';

const Header = () => {
  const isProgramPage = useMatch('/program/:programId');

  return (
    <header className="header">
      <div className="header-container">
        <div className="header-left">
          <Link to="/" className="logo">
            <img src="/logo.png" alt="" className="logo-image" />
            <span className="logo-name">Bob's Calta</span>
          </Link>
          <nav className="nav" aria-label="主選單">
            <NavLink to="/" end className={isProgramPage ? 'nav-link active' : 'nav-link'}>
              程式
            </NavLink>
            <NavLink to="/symbols" className="nav-link">符號</NavLink>
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Header;
