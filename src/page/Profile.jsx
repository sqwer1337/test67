import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../components/Alert/Alert";
import Error from '../components/Error/Error'

export default function Profile() {
  const navigate = useNavigate();

  const [avatar, setAvatar] = useState(null);
  const [login, setLogin] = useState(null);
  const [email, setEmail] = useState(null);
  const [banner, setBanner] = useState(null);
  const [description, setDescription] = useState(null); // исправлено serDescription → setDescription
  const [achievements, setAchievements] = useState([]);
  const [hoveredAchievement, setHoveredAchievement] = useState(null);
  const [frames, setFrames] = useState([]);
  const [activeFrame, setActiveFrame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");

  const [favoriteAnime, setFavoriteAnime] = useState([]);

  const token = localStorage.getItem("token");
  const isAuthenticated = !!token;

  // Загрузка достижений
  const fetchAchievements = async () => {
    try {
      const response = await fetch("https://api.anitape.fun/api/user/achievements", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) throw new Error("Ошибка при получении достижений");
      const data = await response.json();
      setAchievements(data);
    } catch (err) {
      console.error("Ошибка при загрузке достижений:", err);
      setError(err.message);
    }
  };

  // Загрузка рамок и активной рамки
  const fetchFrames = async () => {
    try {
      const response = await fetch("https://api.anitape.fun/api/user/frames", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error("Ошибка при получении рамок");
      }

      const data = await response.json();

      setFrames(data);
      setActiveFrame(data.find((f) => f.is_active) || null);
    } catch (err) {
      console.error(err);
      setError(err.message);
    }
  };


  // Активация рамки
  const activateFrame = async (frameId) => {
    try {
      const response = await fetch("https://api.anitape.fun/api/user/frames/activate", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ frame_id: frameId }),
      });

      if (!response.ok) throw new Error("Ошибка при установке рамки");

      await fetchFrames(); // обновляем рамки и активную

      const frame = frames.find((f) => f.id === frameId);
      setAlertMessage(`Рамка "${frame?.name || "неизвестная"}" успешно установлена!`);
      setShowAlert(true);
    } catch (err) {
      console.error("Ошибка при установке рамки:", err);
      setError(err.message);
    }
  };

  // Деактивация рамки
  const deactivateFrame = async () => {
    try {
      const response = await fetch("https://api.anitape.fun/api/user/frames/deactivate", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) throw new Error("Ошибка при снятии рамки");

      setActiveFrame(null);
      await fetchFrames();
      setAlertMessage("Рамка успешно снята!");
      setShowAlert(true);
    } catch (err) {
      console.error("Ошибка при снятии рамки:", err);
      setError(err.message);
    }
  };

  const fetchFavoriteAnime = async () => {
    const res = await fetch("https://api.anitape.fun/api/user/favorite-anime", {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.ok) {
      setFavoriteAnime(await res.json());
    }
  };

  // Основная загрузка профиля (один useEffect)
  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/auth");
      return;
    }

    const fetchProfile = async () => {
      try {
        setLoading(true);
        setError(null);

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

        if (!response.ok) throw new Error("Ошибка при получении данных пользователя");

        const data = await response.json();

        setAvatar(data.avatar);
        setBanner(data.banner);
        setLogin(data.login);
        setEmail(data.email);
        setDescription(data.description);

        // Параллельно загружаем достижения и рамки
        await Promise.all([
          fetchAchievements(),
          fetchFrames(),
          fetchFavoriteAnime()
        ]);
      } catch (err) {
        console.error("Ошибка при загрузке профиля:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate, isAuthenticated, token]);

  if (loading) {
    return (
      <div className="kp-loader">
        <div className="kp-loader-circle"></div>
      </div>
    );
  }

  if (error) return <Error />;

  return (
    <div className="profile">
      {showAlert && (
        <Alert message={alertMessage} onClose={() => setShowAlert(false)} />
      )}

      <div className="profile-info">
        <div className="profile-info-blok-1">
          {banner && (
            <div className="profile-banner" title="Баннер">
              <img className="profile-banner-image" src={banner} alt="Баннер" />
            </div>
          )}

          <div className="profile_avatar_status">
            <div style={{display: 'flex', alignItems: 'center'}}>
              {avatar && (
                <div className="profile-avatar" title="Аватар">
                  <img className="profile-avatar-image" src={avatar} alt="Аватар" />
                  {activeFrame && (
                    <img className="ramka" src={activeFrame.image_url} alt="Рамка" />
                  )}
                </div>
              )}

              <div className="profile_user_info">
                {login && <span className="profile_main_user_info_username" title="Имя пользователя">@{login}</span>}
                {email && <p className="profile_main_user_info_email" title="Эл. почта">{email}</p>}
                <p className="profile_main_user_info_description" title="Описание">
                  {description || "Нет описания"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '25px', justifyContent: 'center', width: '100%' }}>
          <div className="profile-block-2">
            <span className="span-frames-list">Мои достижения <svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#FFFFFF"><path d="M371.01-324 480-390.22 589-324l-29-124 97-84-127-11-50-117-50 117-127 11 96.89 83.95L371.01-324ZM480-72 360-192H192v-168L72-480l120-120v-168h168l120-120 120 120h168v168l120 120-120 120v168H600L480-72Zm0-102 90-90h126v-126l90-90-90-90v-126H570l-90-90-90 90H264v126l-90 90 90 90v126h126l90 90Zm0-306Z"/></svg></span>
            <div className="achievements-list">
              {achievements.map((achievement) => (
                <div
                  key={achievement.name}
                  className="achievement-container"
                  onMouseEnter={() => setHoveredAchievement(achievement)}
                  onMouseLeave={() => setHoveredAchievement(null)}
                >
                  <div
                    className="badges_item_placeholder"
                    style={{ filter: `drop-shadow( 0px 0px 50px ${achievement.color})` }}
                  >
                    <div className="badges_item_placeholder_emoji_and_date">
                      <div className="badges_item_placeholder_emoji">{achievement.emoji}</div>
                      <div className="badges_item_placeholder_title">{achievement.name}</div>
                      <div className="badges_item_placeholder_description">{new Date(achievement.unlocked_at).toLocaleDateString()}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="favorite-anime-showcase">
              <span className="span-frames-list">
                Любимые аниме
                <svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#FFFFFF"><path d="m480-144-50-45q-100-89-165-152.5t-102.5-113Q125-504 110.5-545T96-629q0-89 61-150t150-61q49 0 95 21t78 59q32-38 78-59t95-21q89 0 150 61t61 150q0 43-14 83t-51.5 89q-37.5 49-103 113.5T528-187l-48 43Zm0-97q93-83 153-141.5t95.5-102Q764-528 778-562t14-67q0-59-40-99t-99-40q-35 0-65.5 14.5T535-713l-35 41h-40l-35-41q-22-26-53.5-40.5T307-768q-59 0-99 40t-40 99q0 33 13 65.5t47.5 75.5q34.5 43 95 102T480-241Zm0-264Z"/></svg>
              </span>

              {favoriteAnime.length > 0 ? (
                <div className="favorite-anime-content">
                  <div className="favorite-anime-titles">
                    {favoriteAnime.map((a) => (
                      <div key={a.anime_id} className="favorite-anime-title">
                        {a.russian}
                      </div>
                    ))}
                  </div>
                  <div className="favorite-anime-fan">
                    {favoriteAnime.map((a, index) => (
                      <img
                        key={a.anime_id}
                        src={a.poster}
                        alt={a.russian}
                        className="fan-poster"
                        style={{ "--i": index }}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <p className="empty">Выберите до 3 любимых аниме, чтобы они появились в этой витрине</p>
              )}

                            {/* Кнопка очистки */}
              {favoriteAnime.length > 0 && (
                <div
                  className="clear-favorites-btn"
                  onClick={async () => {
                    try {
                      const res = await fetch("https://api.anitape.fun/api/user/favorite-anime", {
                        method: "DELETE",
                        headers: {
                          Authorization: `Bearer ${token}`,
                          "Content-Type": "application/json",
                        },
                      });

                      if (!res.ok) throw new Error("Ошибка при очистке любимых аниме");

                      setFavoriteAnime([]); // очищаем локально
                    } catch (err) {
                      console.error(err);
                      alert("Не удалось очистить любимые аниме");
                    }
                  }}
                >
                  Очистить витрину <svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#FFFFFF"><path d="M312-144q-29.7 0-50.85-21.15Q240-186.3 240-216v-480h-48v-72h192v-48h192v48h192v72h-48v479.57Q720-186 698.85-165T648-144H312Zm336-552H312v480h336v-480ZM384-288h72v-336h-72v336Zm120 0h72v-336h-72v336ZM312-696v480-480Z"/></svg>
                </div>
              )}
            </div>
          </div>
          
          <div className="profile-block-2">
            <span className="span-frames-list">Доступные рамки <svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#FFFFFF"><path d="M480-288q60 0 102-42t42-102H336q0 60 42 102t102 42ZM288-600h144q0-30-21.21-51t-51-21Q330-672 309-650.85T288-600Zm240 0h144q0-30-21.21-51t-51-21Q570-672 549-650.85T528-600ZM480-96q-70 0-131.13-26.6-61.14-26.6-106.4-71.87-45.27-45.26-71.87-106.4Q144-362 144-432v-432h672v432q0 70-26.6 131.13-26.6 61.14-71.87 106.4-45.26 45.27-106.4 71.87Q550-96 480-96Zm0-72q109.37 0 186.69-77.31Q744-322.63 744-432v-360H216v360q0 109 77.31 186.5Q370.63-168 480-168Zm0-312Z"/></svg></span>
            <div className="frames-list">
              {frames.map((frame) => {
                const isActive = activeFrame?.id === frame.id;

                return (
                  <div
                    key={frame.id}
                    className={`frame ${isActive ? "active" : ""}`}
                  >
                    {/* Левая часть */}
                    <div className="frame-main">
                      <img
                        className="frame-image"
                        src={frame.image_url}
                        alt={frame.name}
                      />

                      <div className="frame-info">
                        <span className="frame-name">{frame.name}</span>
                        <p className="frame-description">{frame.description}</p>
                      </div>
                    </div>

                    {/* Кнопка */}
                    <div className="frame-buttons">
                      <button
                        className={`frame-toggle-btn ${isActive ? "active" : ""}`}
                        onClick={() =>
                          isActive
                            ? deactivateFrame()
                            : activateFrame(frame.id)
                        }
                      >
                        {isActive ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            height="20"
                            viewBox="0 -960 960 960"
                            width="20"
                            fill="#000000"
                          >
                            <path d="M576-529 441-664l50-51 85 85 187-187 51 51-238 237ZM336-228l264 81 165-50-67-67H556q-17 0-34-2.5t-33-8.5l-68-26 22-69 70 26q11 4 21.5 6.5T556-335h70l-47-47-207-74h-36v228ZM96-96v-432h274q8 0 15 1.5t14 3.5l63 23 360 360-221 68-265-81v57H96Zm72-72h96v-288h-96v288Zm686 60-51 51L56-803l51-51 747 746Z" />
                          </svg>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            height="20"
                            viewBox="0 -960 960 960"
                            width="20"
                            fill="#000000"
                          >
                            <path d="M576-529 441-664l50-51 85 85 187-187 51 51-238 237ZM336-228l264 81 235-72q-8-21-26.5-33T767-264H556q-17 0-34-2.5t-33-8.5l-68-26 22-69 70 26q11 4 21.5 6t21.5 2h92q0-10-5-17t-15-11l-256-92h-36v228ZM96-96v-432h274q8 0 15 1.5t14 3.5l256 92q30 11 47.5 37t17.5 58h47q60 0 102.5 42T912-192v24L601-72l-265-81v57H96Zm72-72h96v-288h-96v288Z" />
                          </svg>
                        )}
                      </button>
                    </div>

                    {/* Hover-изображение */}
                    <img
                      className="frame-hover-image"
                      src={frame.image_url}
                      alt=""
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}