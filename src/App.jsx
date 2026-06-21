import { useState, useEffect } from "react";
import {
  Routes,
  Route,
  useLocation,
  useNavigate,
  Navigate
} from "react-router-dom";
import "./App.css";
import Welcome from "./page/Welcome";
import Header from "./components/Header/Header.jsx";
import Auth from "./components/Auth/Auth.jsx";
import Profile from "./page/Profile";
import Snow from "./components/Snow/Snow";
import Settings from "./page/Settings/Settings";
import Alert from "./components/Alert/Alert";
import Search from "./page/Search";
import Release from "./page/Release/Release";
import Player from "./page/Player/Player";
import ListCatalog from "./components/ListCatalog/ListCatalog";

function App() {
  const [activePage, setActivePage] = useState("welcome");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isVisible, setIsVisible] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  // 🔐 ПРОВЕРКА АВТОРИЗАЦИИ
  const isAuth = Boolean(localStorage.getItem("token"));
  const isPlayerPage = location.pathname.startsWith("/player");

  // 🧭 Прокрутка вверх + активная страница
  useEffect(() => {
    window.scrollTo(0, 0);
    const currentPage = location.pathname.split("/")[1] || "welcome";
    setActivePage(currentPage);
  }, [location.pathname]);

  // ⚡ Навигация из Electron
  useEffect(() => {
    if (!window.electronAPI) return;

    const handleNavigation = (path) => {
      const cleanPath = path.startsWith("/") ? path : `/${path}`;
      navigate(cleanPath);
      setActivePage(cleanPath.split("/")[1] || "welcome");
    };

    window.electronAPI.onNavigate(handleNavigation);

    return () => window.electronAPI.onNavigate(null);
  }, [navigate]);

  // 🔔 Сообщения об авторизации/выходе
  useEffect(() => {
    const loginSuccess = localStorage.getItem("loginSuccess");
    const logoutSuccess = localStorage.getItem("logoutSuccess");

    if (loginSuccess && location.pathname === "/profile") {
      showMessage("success", "Вход выполнен успешно!");
      localStorage.removeItem("loginSuccess");
    }

    if (logoutSuccess && location.pathname === "/auth") {
      showMessage("success", "Вы успешно вышли из аккаунта");
      localStorage.removeItem("logoutSuccess");
    }
  }, [location]);

  const showMessage = (type, message) => {
    if (type === "error") {
      setErrorMessage(message);
      setSuccessMessage("");
    } else {
      setSuccessMessage(message);
      setErrorMessage("");
    }
    setIsVisible(true);
  };

  const handleCloseAlert = () => {
    setIsVisible(false);
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handlePageChange = (page) => {
    setActivePage(page);
    navigate(`/${page}`);
  };

  // 🔒 Обёртка для защищённых роутов
  const ProtectedRoute = ({ children }) => {
    if (!isAuth) {
      return <Navigate to="/auth" replace state={{ from: location }} />;
    }
    return children;
  };

  return (
    <>
      <Snow />

      {/* Header скрываем на странице плеера */}
      {!isPlayerPage && (
        <Header activePage={activePage} onPageChange={handlePageChange} />
      )}

      {/* Уведомления */}
      {isVisible && (
        <Alert
          message={errorMessage || successMessage}
          type={errorMessage ? "error" : "success"}
          onClose={handleCloseAlert}
          duration={5000}
        />
      )}

      <Routes>
        <Route path="/*" element={<Welcome />} />
        <Route path="/" element={<Welcome />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/catalog" element={<ListCatalog />} />
        <Route path="/search" element={<Search />} />
        <Route path="/release/:id" element={<Release />} />

        {/* 🔒 Защищённый Player */}
        <Route
          path="/player/:animeId/:episodeNumber"
          element={
            <ProtectedRoute>
              <Player />
            </ProtectedRoute>
          }
        />

        {/* Профиль */}
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile showMessage={showMessage} />
            </ProtectedRoute>
          }
        />

        {/* Auth */}
        <Route
          path="/auth"
          element={<Auth showMessage={showMessage} />}
        />

        <Route path="/settings" element={<Settings />} />
      </Routes>
    </>
  );
}

export default App;
