import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { appVersion } from '../appVersion';
import "./Header.css";

export default function Header() {
  const notificationsModalRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const [avatar, setAvatar] = useState(
    () => localStorage.getItem("avatar")
  );
  const [login, setLogin] = useState(
    () => localStorage.getItem("login")
  );
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [notificationsActive, setNotificationsActive] = useState(false);
  const notificationsIconRef = useRef(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(
    () => Number(localStorage.getItem("unreadCount")) || 0
  );

  const token = localStorage.getItem("token");
  const isAuthenticated = !!token;
  const activePage = location.pathname.split("/")[1] || "welcome";

  // Загрузка профиля (один раз при монтировании и при входе)
  useEffect(() => {
    if (!isAuthenticated) return;

    const fetchProfile = async () => {
      if (!isAuthenticated) return;

      try {
        const response = await fetch("https://api.anitape.fun/api/user/profile", {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        if (response.status === 401) {
          navigate("/auth");
          return;
        }

        if (!response.ok) {
          throw new Error("Ошибка профиля");
        }

        const data = await response.json();

        // avatar
        if (data.avatar && data.avatar !== avatar) {
          setAvatar(data.avatar);
          localStorage.setItem("avatar", data.avatar);
        }

        // login
        if (data.login && data.login !== login) {
          setLogin(data.login);
          localStorage.setItem("login", data.login);
        }

      } catch (err) {
        console.error("Ошибка загрузки профиля:", err);
      }
    };

    fetchProfile();
  }, [isAuthenticated, navigate, token]);

  // Загрузка уведомлений и счётчика
  const fetchNotifications = async () => {
    if (!isAuthenticated) return;

    try {
      const response = await fetch("https://api.anitape.fun/api/user/notifications", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.ok) {
        const data = await response.json();
        setNotifications(data);
      }
    } catch (error) {
      console.error("Ошибка загрузки уведомлений:", error);
    }
  };

  const fetchUnreadCount = async () => {
    if (!isAuthenticated) return;

    try {
      const response = await fetch(
        "https://api.anitape.fun/api/user/notifications/unread-count",
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) return;

      const data = await response.json();

      if (typeof data.count === "number" && data.count !== unreadCount) {
        setUnreadCount(data.count);
        localStorage.setItem("unreadCount", data.count);
      }

    } catch (error) {
      console.error("Ошибка загрузки unread count:", error);
    }
  };

  // Поллинг только для уведомлений и счётчика (каждые 60 сек)
  useEffect(() => {
    if (!isAuthenticated) return;

    fetchNotifications();
    fetchUnreadCount();

    const interval = setInterval(() => {
      fetchNotifications();
      fetchUnreadCount();
    }, 60000);

    return () => clearInterval(interval);
  }, [isAuthenticated, token]);

  // Закрытие модалки уведомлений по клику вне
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        showNotificationsModal &&
        notificationsModalRef.current &&
        !notificationsModalRef.current.contains(event.target) &&
        notificationsIconRef.current &&                              // ← добавлено
        !notificationsIconRef.current.contains(event.target)         // ← добавлено
      ) {
        setShowNotificationsModal(false);
        setNotificationsActive(false);
      }
    };

    if (showNotificationsModal) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showNotificationsModal]);

  const handleProfileClick = () => navigate("/profile");
  const handleWelcomeClick = () => navigate("/welcome");
  const handleSettingsClick = () => navigate("/settings");

  const handleLogoutClick = () => setShowLogoutModal(true);
  const handleConfirmLogout = () => {
    localStorage.removeItem('token');
    localStorage.setItem('logoutSuccess', 'true');
    setShowLogoutModal(false);
    navigate('/auth', { replace: true });
  };
  const handleCancelLogout = () => setShowLogoutModal(false);

  const handleNotificationsClick = () => {
    const willBeOpen = !showNotificationsModal;

    setShowNotificationsModal(willBeOpen);
    setNotificationsActive(willBeOpen);

    if (willBeOpen) {
      fetchNotifications();
      markAllAsRead();
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      const response = await fetch(
        `https://api.anitape.fun/api/user/notifications/${notificationId}/read`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) throw new Error("Ошибка при отметке уведомления");

      const updatedNotification = await response.json();

      // Обновляем локально уведомление
      setNotifications(prev =>
        prev.map(n => (n.id === notificationId ? updatedNotification : n))
      );

      // Обновляем счётчик и localStorage
      setUnreadCount(prev => {
        const newCount = prev > 0 ? prev - 1 : 0;
        localStorage.setItem("unreadCount", newCount);
        return newCount;
      });
    } catch (error) {
      console.error("Ошибка отметки как прочитанного:", error);
    }
  };


  const deleteNotification = async (notificationId) => {
    try {
      await fetch(`https://api.anitape.fun/api/user/notifications/${notificationId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const wasUnread = notifications.find(n => n.id === notificationId)?.is_read === false;
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
      if (wasUnread) {
        setUnreadCount(prev => {
          const newCount = prev > 0 ? prev - 1 : 0;
          localStorage.setItem("unreadCount", newCount);
          return newCount;
        });
      }
    } catch (error) {
      console.error("Ошибка удаления уведомления:", error);
    }
  };

  const maskIP = (ip) => {
    if (!ip) return "";
    const parts = ip.split(".");
    if (parts.length !== 4) return ip;
    return `${parts[0]}.***.${parts[3]}`;
  };

  const renderNotificationMessage = (message) => {
    const ipRegex = /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g;
    const parts = message.split(ipRegex);
    const ips = message.match(ipRegex);

    if (!ips) return message;

    return parts.map((part, i) => (
      <React.Fragment key={i}>
        {part}
        {ips[i] && <span className="ip-blur">{maskIP(ips[i])}</span>}
      </React.Fragment>
    ));
  };

  const markAllAsRead = async () => {
    const unreadIds = notifications
      .filter(n => !n.is_read)
      .map(n => n.id);

    if (unreadIds.length === 0) return;

    try {
      await Promise.all(
        unreadIds.map(id =>
          fetch(`https://api.anitape.fun/api/user/notifications/${id}/read`, {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          })
        )
      );

      // локально обновляем состояние
      setNotifications(prev =>
        prev.map(n => ({ ...n, is_read: true }))
      );

      setUnreadCount(0);
      localStorage.setItem("unreadCount", 0);

    } catch (e) {
      console.error("Ошибка markAllAsRead:", e);
    }
  };



  return (
    <>
      {/* Модалка уведомлений */}
      {showNotificationsModal && (
        <div className="notifications-modal" ref={notificationsModalRef}>
          <div className="header_notifications-modal">
            <h3>Уведомления {unreadCount > 0 && `(${unreadCount})`}</h3>
            <svg onClick={() => { setShowNotificationsModal(false); setNotificationsActive(false); }} width="20px" height="20px" viewBox="0 0 24 24" version="1.1" xmlns="http://www.w3.org/2000/svg" data-tid="SliderDownClose"><path fill="#ffff" clip-rule="evenodd" d="M10.303 11.999 4.15 5.847 5.848 4.15 12 10.302 18.15 4.15l1.697 1.697L13.697 12l6.151 6.151-1.697 1.697L12 13.696l-6.152 6.151-1.697-1.697L10.303 12Z"></path></svg>
          </div>
          <div className="notifications-content">
            {notifications.length > 0 ? (
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {notifications.map((notification) => (
                  <li
                    key={notification.id}
                    className={`notification-item ${!notification.is_read ? "unread" : ""}`}
                  >
                    <div className="notification-text">
                      <div style={{ display: "flex", alignItems: "center", marginBottom: "20px" }}>
                        <div>
                          <h4>{notification.title}</h4>
                          <p>{renderNotificationMessage(notification.message)}</p>
                        </div>
                      </div>
                      <small>{new Date(notification.created_at).toLocaleString()}</small>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="notification-dont-item">Новых уведомлений нет</p>
            )}
          </div>
        </div>
      )}

      {/* Основной хедер */}
      <div className="header">
        <div className="header_cont">
          <div className={`header_block ${activePage === "profile" || activePage === "auth" ? "active" : ""}`} onClick={handleProfileClick}>
            {isAuthenticated ? (
              <div className="picture_user" title={login || "Профиль"}>
                <img src={avatar} alt="" />
              </div>
            ) : (
              <div className="user_avatar" title="Профиль">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path fillRule="evenodd" clipRule="evenodd" d="M15.4814 10.0983C16.7793 10.0983 17.8314 9.04616 17.8314 7.74829C17.8314 6.45042 16.7793 5.39829 15.4814 5.39829C14.1835 5.39829 13.1314 6.45042 13.1314 7.74829C13.1314 9.04616 14.1835 10.0983 15.4814 10.0983ZM20.2314 7.74829C20.2314 10.3716 18.1048 12.4983 15.4814 12.4983C12.8581 12.4983 10.7314 10.3716 10.7314 7.74829C10.7314 5.12494 12.8581 2.99829 15.4814 2.99829C18.1048 2.99829 20.2314 5.12494 20.2314 7.74829ZM21.5503 21.2483C21.256 18.8806 18.9013 16.6483 15.4814 16.6483C12.0615 16.6483 9.70682 18.8806 9.41257 21.2483H7C7.2916 17.3393 10.9774 14.2483 15.4814 14.2483C19.9854 14.2483 23.6712 17.3393 23.9628 21.2483H21.5503ZM3.05 7.49829V10.5483H0V12.9483H3.05V15.9983H5.45V12.9483H8.5V10.5483H5.45V7.49829H3.05Z" /></svg>
              </div>
            )}
          </div>

          <div className={`header_block ${activePage === "search" ? "active" : ""}`} title="Поиск" onClick={() => navigate("/search")}>
            <svg width="23" height="23" viewBox="0 0 23 23" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M15.7996 10.1455C15.7996 11.645 15.2039 13.0832 14.1436 14.1436C13.0832 15.2039 11.645 15.7996 10.1455 15.7996C8.64589 15.7996 7.20773 15.2039 6.14737 14.1436C5.087 13.0832 4.4913 11.645 4.4913 10.1455C4.4913 8.64589 5.087 7.20773 6.14737 6.14737C7.20773 5.087 8.64589 4.4913 10.1455 4.4913C11.645 4.4913 13.0832 5.087 14.1436 6.14737C15.2039 7.20773 15.7996 8.64589 15.7996 10.1455ZM14.7991 16.8318C13.1284 17.9945 11.0829 18.4897 9.0654 18.2197C7.04787 17.9497 5.20453 16.9342 3.89834 15.373C2.59216 13.8119 1.91778 11.8183 2.00801 9.78475C2.09825 7.75124 2.94654 5.82519 4.38587 4.38587C5.82519 2.94654 7.75124 2.09825 9.78475 2.00801C11.8183 1.91778 13.8119 2.59216 15.373 3.89834C16.9342 5.20453 17.9497 7.04787 18.2197 9.0654C18.4897 11.0829 17.9945 13.1284 16.8318 14.7991L20.7456 18.712L18.712 20.7456L14.7991 16.8318Z" fill="white"/>
            </svg>
          </div>

          <div className={`header_block ${activePage === "welcome" ? "active" : ""}`} title="Главная" onClick={handleWelcomeClick}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M12 5.884L18.6 10.284V19.35H14.25V13.25H9.75V19.35H5.4V10.284L12 5.884ZM9.75 21.75H3V9L12 3L21 9V21.75H9.75Z" fill="white"/>
            </svg>
          </div>

          {isAuthenticated && (
            <>
              <div ref={notificationsIconRef} className={`header_block ${notificationsActive ? "active" : ""}`} title="Уведомления" onClick={handleNotificationsClick}>
                <div className="notification-badge-container">
                  <svg width="19" height="19" viewBox="0 0 19 19" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path fill-rule="evenodd" clip-rule="evenodd" d="M10.5 0.95C10.5 0.425329 10.0747 0 9.55 0C9.02533 0 8.6 0.425329 8.6 0.95V1.02891C6.3485 1.40647 4.49695 3.10502 3.96986 5.38906L3.36196 8.02332C3.03831 9.4258 2.56028 10.7881 1.93663 12.0853L1.09381 13.8384C0.952285 14.1328 0.971911 14.4791 1.14578 14.7557C1.31965 15.0322 1.62337 15.2 1.95 15.2H17.15C17.4766 15.2 17.7803 15.0322 17.9543 14.7557C18.1281 14.4791 18.1477 14.1328 18.0062 13.8384L17.1634 12.0853C16.5397 10.7881 16.0617 9.4258 15.738 8.02333L15.1301 5.38907C14.603 3.10502 12.7515 1.40647 10.5 1.02891V0.95ZM9.55 2.85C7.76803 2.85 6.2219 4.07996 5.8212 5.8163L5.2133 8.45055C4.8581 9.98972 4.33346 11.4849 3.64901 12.9086L3.46082 13.3H15.6392L15.451 12.9086C14.7665 11.4849 14.2419 9.98973 13.8867 8.45056L13.2787 5.8163C12.8781 4.07996 11.332 2.85 9.55 2.85Z" fill="black"/>
                    <path d="M7.47447 16.2777C7.92863 16.015 8.50977 16.1701 8.77249 16.6243C8.93818 16.9107 9.24553 17.1 9.59598 17.1C9.94641 17.1 10.2538 16.9107 10.4195 16.6243C10.6822 16.1701 11.2633 16.015 11.7175 16.2777C12.1716 16.5403 12.3268 17.1215 12.0642 17.5756C11.5728 18.425 10.6521 19 9.59598 19C8.53987 19 7.61918 18.425 7.12783 17.5756C6.86512 17.1215 7.02031 16.5403 7.47447 16.2777Z" fill="black"/>
                  </svg>

                  {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
                </div>
              </div>

              <div className={`header_block ${activePage === "settings" ? "active" : ""}`} title="Настройки" onClick={handleSettingsClick}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="m20.788 5.276 1.427 2.483v.001a1.403 1.403 0 0 1-.365 1.81l-1.858 1.412.002 2.038 1.854 1.41a1.402 1.402 0 0 1 .365 1.814l-1.425 2.479a1.402 1.402 0 0 1-1.755.593l-2.192-.92-1.72.982-.304 2.398A1.404 1.404 0 0 1 13.427 23h-2.853a1.404 1.404 0 0 1-1.39-1.224l-.308-2.421-1.69-.97-2.22.93a1.398 1.398 0 0 1-1.754-.592l-1.427-2.482a1.402 1.402 0 0 1 .365-1.81l1.86-1.413-.004-2.038-1.855-1.41a1.403 1.403 0 0 1-.364-1.814l1.426-2.479a1.4 1.4 0 0 1 1.756-.593l2.191.92 1.72-.982.303-2.398A1.403 1.403 0 0 1 10.573 1h2.853a1.403 1.403 0 0 1 1.39 1.223l.307 2.422 1.69.97 2.22-.93a1.399 1.399 0 0 1 1.755.591zm-2.792 8.739-.007-4.023 2.23-1.694-.9-1.565-2.642 1.109-3.412-1.956L12.898 3h-1.796l-.364 2.864L7.294 7.83 4.682 6.733l-.9 1.565 2.222 1.69.007 4.02-2.229 1.694.9 1.565 2.641-1.109 3.412 1.956.367 2.886h1.796l.364-2.864 3.443-1.966 2.613 1.097.9-1.565-2.222-1.687zM9.172 9.172a4 4 0 1 1 5.656 5.656 4 4 0 0 1-5.656-5.656zm1.414 4.242a2 2 0 1 0 2.828-2.828 2 2 0 0 0-2.828 2.828z"></path></svg>
              </div>

              <div className="header_block" title="Сменить аккаунт" onClick={handleConfirmLogout}>
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M3.1 3H10.4333V5.2H4.2V17.6667H10.4333V19.8667H3.1H2V18.7667V4.1V3H3.1ZM14.1001 12.3041V17.2083L20.0584 11.0208L14.1001 4.83333V10.1041H7.86666V12.3041H14.1001Z" fill="#FEB42D"/>
                </svg>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}