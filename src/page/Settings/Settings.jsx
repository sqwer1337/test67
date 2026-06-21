import React, { useState, useEffect, useRef } from "react";
import "./Settings.css";
import Alert from "../../components/Alert/Alert";
import { appVersion } from '../../components/appVersion';

export default function Settings() {
  const [active, setActive] = useState(false);
  const [avatar, setAvatar] = useState("");
  const [achNotifEnabled, setAchNotifEnabled] = useState(true);
  const [banner, setBanner] = useState("");
  const [login, setLogin] = useState("");
  const [email, setEmail] = useState("");
  const [description, setDescription] = useState("");

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showDescriptionModal, setShowDescriptionModal] = useState(false);
  const [newLogin, setNewLogin] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);

  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState("success");

  const [loading, setLoading] = useState(true);

  const fileInputRef = useRef(null);
  const bannerInputRef = useRef(null);

  const token = localStorage.getItem("token");

  // Универсальная функция показа алерта с авто-скрытием
  const showAlertMessage = (message, type = "success") => {
    setAlertMessage(message);
    setAlertType(type);
    setShowAlert(true);
    setTimeout(() => setShowAlert(false), 5000);
  };

  // Загрузка всех данных параллельно (один запрос на настройки + профиль)
  useEffect(() => {
    const fetchData = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const [settingsRes, profileRes] = await Promise.all([
          fetch("https://api.anitape.fun/api/user/settings", {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }),
          fetch("https://api.anitape.fun/api/user/profile", {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
        ]);

        // Обработка настроек (snow_enabled)
        if (settingsRes.ok) {
          const settings = await settingsRes.json();
          const snowSetting = settings.find((s) => s.name === "snow_enabled");
          const isSnowActive = snowSetting?.value === "true";
          setActive(isSnowActive);
          localStorage.setItem('snow_enabled', isSnowActive);
          window.dispatchEvent(new Event('storage'));

          const achNotifSetting = settings.find(s => s.name === "achievements_notifications_enabled");
          const isAchEnabled = achNotifSetting ? achNotifSetting.value === "true" : true;
          setAchNotifEnabled(isAchEnabled);
        } else {
          console.error("Ошибка загрузки настроек");
        }

        // Обработка профиля
        if (profileRes.ok) {
          const data = await profileRes.json();
          setAvatar(data.avatar || "https://aniplay.fun/icons/logo.jpg");
          setBanner(data.banner || "https://aniplay.fun/icons/channel2.jpg");
          setLogin(data.login || "");
          setEmail(data.email || "");
          setDescription(data.description || "");
        } else {
          console.error("Ошибка загрузки профиля");
        }
      } catch (error) {
        console.error("Ошибка при загрузке данных:", error);
        showAlertMessage("Не удалось загрузить данные", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [token]);

  // Переключение снегопада
  const toggleActive = async () => {
    const newActive = !active;

    try {
      const response = await fetch("https://api.anitape.fun/api/user/settings/snow_enabled", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ value: newActive.toString() }),
      });

      if (response.ok) {
        setActive(newActive);
        localStorage.setItem('snow_enabled', newActive);
        window.dispatchEvent(new Event('storage'));
        showAlertMessage(newActive ? "Снегопад включён!" : "Снегопад выключен!");
      } else {
        const errorText = await response.text();
        showAlertMessage(`Ошибка: ${errorText}`, "error");
      }
    } catch (error) {
      showAlertMessage("Ошибка при сохранении настройки", "error");
    }
  };

  const toggleAchNotif = async () => {
    const newValue = !achNotifEnabled;

    try {
      const response = await fetch(
        "https://api.anitape.fun/api/user/settings/achievements_notifications_enabled",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ value: newValue.toString() }),
        }
      );

      if (response.ok) {
        setAchNotifEnabled(newValue);
        showAlertMessage(
          newValue ? "Уведомления о достижениях включены!" : "Уведомления о достижениях выключены!"
        );
      } else {
        const errorText = await response.text();
        showAlertMessage(`Ошибка: ${errorText}`, "error");
      }
    } catch (error) {
      showAlertMessage("Ошибка при сохранении настройки уведомлений", "error");
    }
  };

  // Проверка доступности логина
  const checkLoginAvailability = async (enteredLogin) => {
    if (!enteredLogin.trim()) {
      setIsAvailable(false);
      return;
    }

    try {
      const response = await fetch(`https://api.anitape.fun/api/check-login?login=${encodeURIComponent(enteredLogin)}`);
      const result = await response.json();
      setIsAvailable(result.available);
    } catch (err) {
      console.error("Ошибка при проверке логина:", err);
      setIsAvailable(false);
    }
  };

  // Смена логина
  const changeLogin = async () => {
    const trimmed = newLogin.trim();
    if (!trimmed || trimmed.length > 9 || !isAvailable) return;

    try {
      const response = await fetch("https://api.anitape.fun/api/user/change-login", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ newLogin: trimmed }),
      });

      if (response.ok) {
        setLogin(trimmed);
        setNewLogin("");
        setShowLoginModal(false);
        showAlertMessage("Логин успешно изменён!");
      } else {
        const errorData = await response.json();
        showAlertMessage(errorData.message || "Ошибка при смене логина", "error");
      }
    } catch (err) {
      showAlertMessage("Ошибка при смене логина", "error");
    }
  };

  // Смена описания
  const changeDescription = async () => {
    const trimmed = newDescription.trim();
    if (!trimmed || trimmed.length > 200) return;

    try {
      const response = await fetch("https://api.anitape.fun/api/save-settings", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          avatar,
          banner,
          avatarColor: "",
          status: "",
          description: trimmed,
        }),
      });

      if (response.ok) {
        setDescription(trimmed);
        setShowDescriptionModal(false);
        showAlertMessage("Описание успешно обновлено!");
      } else {
        const errorData = await response.json();
        showAlertMessage(errorData.message || "Ошибка при сохранении описания", "error");
      }
    } catch (err) {
      showAlertMessage("Ошибка при сохранении описания", "error");
    }
  };

  // Универсальная валидация файла
  const validateImageFile = (file) => {
    const validTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!validTypes.includes(file.type)) {
      showAlertMessage("Поддерживаются только JPG, PNG, GIF, WebP", "error");
      return false;
    }
    if (file.size > 5 * 1024 * 1024) {
      showAlertMessage("Размер файла не должен превышать 5 МБ", "error");
      return false;
    }
    return true;
  };

  // Загрузка аватара
  const uploadAvatar = async (file) => {
    if (!validateImageFile(file)) return;

    const formData = new FormData();
    formData.append("avatar", file);

    try {
      const response = await fetch("https://api.anitape.fun/upload-avatar", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        setAvatar(data.avatarUrl);
        showAlertMessage("Аватар успешно обновлён!");
      } else {
        showAlertMessage(data.message || "Ошибка загрузки аватара", "error");
      }
    } catch (error) {
      showAlertMessage("Ошибка сети при загрузке аватара", "error");
    }
  };

  // Загрузка баннера
  const uploadBanner = async (file) => {
    if (!validateImageFile(file)) return;

    const formData = new FormData();
    formData.append("banner", file);

    try {
      const response = await fetch("https://api.anitape.fun/upload-banner", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        setBanner(data.bannerUrl);
        showAlertMessage("Баннер успешно обновлён!");
      } else {
        showAlertMessage(data.message || "Ошибка загрузки баннера", "error");
      }
    } catch (error) {
      showAlertMessage("Ошибка сети при загрузке баннера", "error");
    }
  };

  const handleAvatarClick = () => fileInputRef.current?.click();
  const handleBannerClick = () => bannerInputRef.current?.click();
  const handleFileChange = (e) => uploadAvatar(e.target.files[0]);
  const handleBannerChange = (e) => uploadBanner(e.target.files[0]);

  if (loading) {
    return (
      <div className="kp-loader">
        <div className="kp-loader-circle"></div>
      </div>
    );
  }

  return (
    <div className="settings">
      {showAlert && <Alert message={alertMessage} type={alertType} onClose={() => setShowAlert(false)} />}

      <div className="second_menu_list">
        <div className="settings_block">
          <div className="setting_item_version">Текущая версия: {appVersion}</div>
        </div>

        <div className="settings_block">
          <div className="settings_block_container">
            <div className="settings_block_title">Сезонное событие</div>
            <div className="settings_block_line"></div>
          </div>

          <div className="setting_item">
            <div className="setting_name_description_container">
              <div className="setting_item_name">Листопад</div>
              <div className="setting_item_description">Если включено, в приложении пойдет листопад</div>
            </div>

            <div className="setting_item_children">
              <div className={`toggler ${active ? "active" : ""}`} onClick={toggleActive}>
                <div className="toggler_i"></div>
              </div>
            </div>
          </div>
        </div>

        <div className="settings_block">
          <div className="settings_block_container">
            <div className="settings_block_title">Основная информация</div>
            <div className="settings_block_line"></div>
          </div>

          <div className="setting_item" onClick={handleAvatarClick}>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/jpeg,image/png,image/gif,image/webp"
              style={{ display: "none" }}
            />
            <div className="setting_name_description_container">
              <div className="setting_item_name">Аватар профиля</div>
              <div className="setting_item_description">Отражает вашу индивидуальность или настроение</div>
            </div>
            <div className="setting_item_children">
              <div className="change_avatar" style={{ backgroundImage: `url(${avatar})` }}></div>
            </div>
          </div>

          <div className="setting_item" onClick={() => {
            setNewLogin(login);
            setShowLoginModal(true);
          }}>
            <div className="setting_name_description_container">
              <div className="setting_item_name">Имя пользователя</div>
              <div className="setting_item_description">{login}</div>
            </div>
            <div className="setting_item_children">
              <svg width="auto" height="19" viewBox="0 0 17 36" style={{ transform: "rotate(180deg)" }} fill="none" xmlns="http://www.w3.org/2000/svg">
                <path fillRule="evenodd" clipRule="evenodd" d="M5.5001 17.9998L16.6001 3.1998L13.4001 0.799805L0.500097 17.9998L13.4001 35.1998L16.6001 32.7998L5.5001 17.9998Z" fill="white"/>
              </svg>
            </div>
          </div>

          <div className="setting_item">
            <div className="setting_name_description_container disabled">
              <div className="setting_item_name">Электронная почта</div>
              <div className="setting_item_description">{email}</div>
            </div>
          </div>
        </div>

        <div className="settings_block">
          <div className="settings_block_container">
            <div className="settings_block_title">Дополнительная информация</div>
            <div className="settings_block_line"></div>
          </div>

          <div className="setting_item" onClick={() => {
            setNewDescription(description);
            setShowDescriptionModal(true);
          }}>
            <div className="setting_name_description_container">
              <div className="setting_item_name">Описание</div>
              <div className="setting_item_description">{description || "Добавьте описание к вашему профилю"}</div>
            </div>
            <div className="setting_item_children">
              <svg width="auto" height="19" viewBox="0 0 17 36" style={{ transform: "rotate(180deg)" }} fill="none" xmlns="http://www.w3.org/2000/svg">
                <path fillRule="evenodd" clipRule="evenodd" d="M5.5001 17.9998L16.6001 3.1998L13.4001 0.799805L0.500097 17.9998L13.4001 35.1998L16.6001 32.7998L5.5001 17.9998Z" fill="white"/>
              </svg>
            </div>
          </div>

          <div className="setting_item" onClick={handleBannerClick}>
            <input
              type="file"
              ref={bannerInputRef}
              onChange={handleBannerChange}
              accept="image/jpeg,image/png,image/gif,image/webp"
              style={{ display: "none" }}
            />
            <div className="setting_name_description_container">
              <div className="setting_item_name">Баннер профиля</div>
              <div className="setting_item_description">Отражает вашу индивидуальность или настроение</div>
            </div>
            <div className="setting_item_children">
              <div className="change_banner" style={{ backgroundImage: `url(${banner})` }}></div>
            </div>
          </div>
        </div>

        <div className="settings_block">
          <div className="settings_block_container">
            <div className="settings_block_title">Уведомления</div>
            <div className="settings_block_line"></div>
          </div>

          <div className="setting_item">
            <div className="setting_name_description_container">
              <div className="setting_item_name">О получении новых достижений</div>
              <div className="setting_item_description">Вы будете получать уведомления при получении нового достижения</div>
            </div>
            <div className="setting_item_children">
              <div 
                className={`toggler ${achNotifEnabled ? "active" : ""}`} 
                onClick={toggleAchNotif}
              >
                <div className="toggler_i"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Модалка смены логина */}
      {showLoginModal && (
        <div className="modal_settings_name">
          <div className="modal_settings_name_content">
            <h3>Сменить имя пользователя</h3>
            <input
              type="text"
              value={newLogin}
              onChange={(e) => {
                const value = e.target.value.slice(0, 9);
                setNewLogin(value);
                checkLoginAvailability(value);
              }}
              placeholder="Введите новый логин"
              maxLength={9}
            />
            <div className={`character_counter ${newLogin.length > 7 ? 'warning' : ''} ${newLogin.length >= 9 ? 'errors' : ''}`}>
              {newLogin.length}/9
            </div>
            <div className="modal_settings_name_content_butt">
              <button className="cancel_btn" onClick={() => {
                setNewLogin("");
                setIsAvailable(true);
                setShowLoginModal(false);
              }}>
                Отмена
              </button>
              <button
                onClick={changeLogin}
                disabled={!newLogin.trim() || newLogin.length > 9 || !isAvailable}
                className={!newLogin.trim() || newLogin.length > 9 || !isAvailable ? 'disabled' : ''}
              >
                {!isAvailable ? "Имя занято" : "Сменить"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Модалка описания */}
      {showDescriptionModal && (
        <div className="modal_settings_name">
          <div className="modal_settings_name_content">
            <h3>Сменить описание профиля</h3>
            <div className="description_input_container">
              <input
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value.slice(0, 200))}
                placeholder="Введите новое описание"
                maxLength={200}
              />
              <div className={`character_counter ${newDescription.length > 180 ? 'warning' : ''} ${newDescription.length >= 200 ? 'error' : ''}`}>
                {newDescription.length}/200
              </div>
            </div>
            <div className="modal_settings_name_content_butt">
              <button className="cancel_btn" onClick={() => {
                setNewDescription(description);
                setShowDescriptionModal(false);
              }}>
                Отмена
              </button>
              <button
                onClick={changeDescription}
                disabled={!newDescription.trim() || newDescription.length > 200}
                className={!newDescription.trim() || newDescription.length > 200 ? 'disabled' : ''}
              >
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}