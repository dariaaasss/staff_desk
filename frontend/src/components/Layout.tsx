import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="site-header">
        <div className="container header-content">
          <Link className="brand" to="/">
            <span>StaffDesk</span>
          </Link>
          <nav className="main-nav">
            <NavLink to="/">Служащие</NavLink>
            {user && <NavLink to="/profile">Мой кабинет</NavLink>}
            {user?.role === "admin" && <NavLink to="/admin">Кадры</NavLink>}
          </nav>
          <div className="header-actions">
            {user ? (
              <>
                <span className="user-name">{user.name}</span>
                <button className="button button-ghost" onClick={logout}>Выйти</button>
              </>
            ) : (
              <Link className="button button-primary" to="/login">Войти</Link>
            )}
          </div>
        </div>
      </header>
      <main className="container main-content">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container">StaffDesk · справочник служащих организации</div>
      </footer>
    </>
  );
}
