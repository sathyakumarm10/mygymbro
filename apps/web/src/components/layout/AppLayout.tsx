import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const NAV_ITEMS = [
  { label: "Home", route: "/" },
  { label: "Exercises", route: "/exercises" },
  { label: "Workout", route: "/workout" },
  { label: "Nutrition", route: "/nutrition" },
  { label: "Sleep", route: "/sleep" },
  { label: "Progress", route: "/progress" },
  { label: "Profile", route: "/profile" },
];

export function AppLayout() {
  const { state, logout } = useAuth();
  const user = state.status === "authenticated" ? state.user : null;
  const userInitial = user ? user.email.charAt(0).toUpperCase() : "?";

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            M
          </span>
          <span className="brand-name">MyGymBro</span>
        </div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.route}
              to={item.route}
              end={item.route === "/"}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {user && (
          <div className="sidebar-footer">
            <div className="sidebar-user">
              <span className="sidebar-user-avatar" aria-hidden="true">
                {userInitial}
              </span>
              <span className="sidebar-user-email">{user.email}</span>
            </div>
            <button type="button" className="sidebar-logout-btn" onClick={() => void logout()}>
              Sign out
            </button>
          </div>
        )}
      </aside>

      <main className="main-content">
        <Outlet />
      </main>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.route}
            to={item.route}
            end={item.route === "/"}
            className={({ isActive }) => `bottom-nav-link${isActive ? " active" : ""}`}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
