
import {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
    useRef,
} from "react";

import {
    apiRequest,
    initializeCsrf,
    clearCsrfToken,
    registerUnauthorizedHandler,
} from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const restoringRef = useRef(null);

    // Handle expired sessions globally
    useEffect(() => {
        const unregister = registerUnauthorizedHandler(() => {
            setUser(null);

            if (window.location.pathname !== "/login") {
                window.location.assign("/login");
            }
        });

        return unregister;
    }, []);

    // Restore existing login session
    const restoreSession = useCallback(async () => {
        if (restoringRef.current) {
            return restoringRef.current;
        }

        restoringRef.current = (async () => {
            try {
                await initializeCsrf();

                const currentUser = await apiRequest("/auth/me");

                setUser(currentUser);
            } catch (error) {
                setUser(null);

                if (error.message?.includes("Access denied")) {
                    clearCsrfToken();
                }

                console.warn("Session restoration:", error.message);
            } finally {
                setLoading(false);
                restoringRef.current = null;
            }
        })();

        return restoringRef.current;
    }, []);

    useEffect(() => {
        restoreSession();
    }, [restoreSession]);

    // Login
    async function login(identifier, password) {
        await initializeCsrf();

        await apiRequest("/auth/login", {
            method: "POST",
            body: JSON.stringify({
                identifier,
                password,
            }),
        });

        const currentUser = await apiRequest("/auth/me");

        setUser(currentUser);

        return currentUser;
    }

    // Logout
    async function logout() {
        try {
            await apiRequest("/auth/logout", {
                method: "POST",
            });
        } finally {
            setUser(null);
            clearCsrfToken();
        }
    }

    // Refresh authenticated user
    async function refreshUser() {
        const currentUser = await apiRequest("/auth/me");

        setUser(currentUser);

        return currentUser;
    }

    const isAdmin = user?.role === "ADMIN";
    const isEmployee = user?.role === "EMPLOYEE";

    const value = {
        user,
        loading,
        login,
        logout,
        refreshUser,
        isAdmin,
        isEmployee,
        isAuthenticated: !!user,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth must be used inside an AuthProvider."
        );
    }

    return context;
}
