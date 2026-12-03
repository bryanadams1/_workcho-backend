
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ allowedRoles }) {
    const { user, loading } = useAuth();

    if (loading) {
        return <div className="text-center mt-5">Loading WorkCho...</div>;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate
            to={user.role === "ADMIN" ? "/admin" : "/employee"}
            replace
        />;
    }

    return <Outlet />;
}
