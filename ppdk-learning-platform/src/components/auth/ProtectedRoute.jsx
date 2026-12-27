import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { getHomePathForRole, useAuth } from "../../context/AuthContext";

// AccessControl component (mirrors Assignment 1 Development View: Backend/AccessControl)
// Enforces Role-Based Access Control (RBAC) across Student, Teacher, and Administrator routes.
function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="ppdk-loading-screen">
        <div className="ppdk-loading-card">Checking your session...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    const home = getHomePathForRole(role);
    return (
      <div className="ppdk-loading-screen">
        <div className="ppdk-access-denied-card">
          <div style={{ fontSize: "3rem", marginBottom: "0.5rem" }}>🔒</div>
          <h2>Access Restricted</h2>
          <p>
            Your account role (<strong>{role}</strong>) does not have permission
            to view <code>{location.pathname}</code>.
          </p>
          <p style={{ fontSize: "0.9rem", opacity: 0.8, marginTop: "0.5rem" }}>
            Role-based access control protects student records and admin tools.
          </p>
          <button
            type="button"
            className="ppdk-primary-btn"
            style={{ marginTop: "1.25rem" }}
            onClick={() => navigate(home, { replace: true })}
          >
            Go Back Home
          </button>
        </div>
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
