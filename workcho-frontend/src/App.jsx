
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import { AuthProvider, useAuth } from "./context/AuthContext";

import ProtectedRoute from "./components/ProtectedRoute";

import AdminLayout from "./layouts/AdminLayout";
import EmployeeLayout from "./layouts/EmployeeLayout";

import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";

import AdminDashboard from "./pages/AdminDashboard";
import Employees from "./pages/Employees";
import WeeklyMenu from "./pages/WeeklyMenu";
import Orders from "./pages/Orders";
import Reports from "./pages/Reports";
import AuditLogs from "./pages/AuditLogs";

import EmployeeDashboard from "./pages/EmployeeDashboard";
import EmployeeMenu from "./pages/EmployeeMenu";
import EmployeeOrders from "./pages/EmployeeOrders";


function HomeRedirect() {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="text-center mt-5">
                Loading WorkCho...
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return (
        <Navigate
            to={user.role === "ADMIN" ? "/admin" : "/employee"}
            replace
        />
    );
}


export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>

                    {/* Home */}
                    <Route path="/" element={<HomeRedirect />} />

                    {/* Public Authentication Routes */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Register />} />
                    <Route
                        path="/forgot-password"
                        element={<ForgotPassword />}
                    />

                    {/* Admin Routes */}
                    <Route element={
                        <ProtectedRoute allowedRoles={["ADMIN"]} />
                    }>
                        <Route path="/admin" element={<AdminLayout />}>

                            <Route
                                index
                                element={<AdminDashboard />}
                            />

                            <Route
                                path="employees"
                                element={<Employees />}
                            />

                            <Route
                                path="menu"
                                element={<WeeklyMenu />}
                            />

                            <Route
                                path="orders"
                                element={<Orders />}
                            />

                            <Route
                                path="reports"
                                element={<Reports />}
                            />

                            <Route
                                path="audit"
                                element={<AuditLogs />}
                            />

                        </Route>
                    </Route>

                    {/* Employee Routes */}
                    <Route element={
                        <ProtectedRoute allowedRoles={["EMPLOYEE"]} />
                    }>
                        <Route path="/employee" element={<EmployeeLayout />}>

                            <Route
                                index
                                element={<EmployeeDashboard />}
                            />

                            <Route
                                path="menu"
                                element={<EmployeeMenu />}
                            />

                            <Route
                                path="orders"
                                element={<EmployeeOrders />}
                            />

                        </Route>
                    </Route>

                    {/* Unknown Routes */}
                    <Route
                        path="*"
                        element={<HomeRedirect />}
                    />

                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}
