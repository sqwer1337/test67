import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import "./Anime.css";

import Error from '../Error/Error';
import Alert from '../Alert/Alert';
import EpisodePreview from './EpisodePreview';
import defaultPreview from '../../assets/preview_default.png';
import { getAverageColorFromImage  } from  '../getAverageColor';

const defaultPoster = defaultPreview;

// ────────────────────────────────────────────────
// Хук управления избранным
// ────────────────────────────────────────────────
function useFavorite(animeId, anime) {
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);

  const checkFavorite = useCallback(async () => {
    if (!animeId) return;
    setLoading(true);

    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const res = await fetch("https://api.anitape.fun/api/user/favorite-anime", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Не удалось загрузить избранное");

      const data = await res.json();
      const exists = data.some(fav => fav.anime_id === animeId);
      setIsFavorite(exists);
    } catch (err) {
      console.error("Ошибка проверки избранного:", err);
    } finally {
      setLoading(false);
    }
  }, [animeId]);

  const toggleFavorite = useCallback(async () => {
    if (mutating || !animeId) return;

    const nextState = !isFavorite;
    setIsFavorite(nextState); // оптимистичный апдейт
    setMutating(true);

    try {
      const token = localStorage.getItem("token");
      if (!token) throw new Error("Нет токена");

      const res = await fetch("https://api.anitape.fun/api/user/favorite-anime", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          anime_id: animeId,
          russian: anime?.russian || "",
          poster: anime?.poster || "",
          action: nextState ? "add" : "remove",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Ошибка ${res.status}`);
      }

      // Успех — состояние остаётся
    } catch (err) {
      console.error("Ошибка изменения избранного:", err);
      setIsFavorite(!nextState); // откат
      throw err; // для показа алерта
    } finally {
      setMutating(false);
    }
  }, [animeId, isFavorite, anime?.russian, anime?.poster, mutating]);

  useEffect(() => {
    checkFavorite();
  }, [checkFavorite]);

  return { isFavorite, loading, mutating, toggleFavorite };
}

// ────────────────────────────────────────────────
// Основной компонент
// ────────────────────────────────────────────────
export default function Anime({ anime }) {
  const navigate = useNavigate();

  const [sortOrder, setSortOrder] = useState('asc');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('episodes');
  const [showAgeConfirm, setShowAgeConfirm] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [error, setError] = useState(false);

  const [episodeScreens, setEpisodeScreens] = useState({});
  const [episodeAltPlayers, setEpisodeAltPlayers] = useState({});
  const [translations, setTranslations] = useState({});
  const [currentTranslation, setCurrentTranslation] = useState('');

  const [translationsLoading, setTranslationsLoading] = useState(true);
  const [episodesLoading, setEpisodesLoading] = useState(true);

  const [translationOpen, setTranslationOpen] = useState(false);
  const [translations4K, setTranslations4K] = useState(new Set());

  const [alertMessage, setAlertMessage] = useState('');
  const [alertType, setAlertType] = useState('success');
  const [showAlert, setShowAlert] = useState(false);

  const [comments, setComments] = useState([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [watchHistory, setWatchHistory] = useState(null);
  const [watchHistoryLoading, setWatchHistoryLoading] = useState(false);

  const MIN_RIGHT_PX = 280;
  const MAX_RIGHT_PX = 342;
  const RESIZER_PX = 25;

  const wrapperRef = useRef(null);
  const draggingRef = useRef(false);
  const contentRef = useRef(null);

  // ширина правой панели (в px)
  const [rightWidth, setRightWidth] = useState(MIN_RIGHT_PX); // старт 200px

  const [groupColor, setGroupColor] = useState('rgb(80, 80, 80)');
  const [tabsBgProgress, setTabsBgProgress] = useState(0);

  const toRgba = useCallback((color, alpha = 1) => {
    if (!color) return `rgba(80, 80, 80, ${alpha})`;

    const match = color.match(/\d+/g);
    if (!match || match.length < 3) {
      return `rgba(80, 80, 80, ${alpha})`;
    }

    const [r, g, b] = match.map(Number);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }, []);

  const {
    isFavorite,
    loading: loadingFavorite,
    mutating: mutatingFavorite,
    toggleFavorite,
  } = useFavorite(anime?.id, anime);


  // Проверка авторизации
  useEffect(() => {
    setIsAuthenticated(!!localStorage.getItem("token"));
  }, []);

  // Загрузка комментариев при переключении на вкладку
  const loadComments = useCallback(async () => {
    if (!anime?.id) return;
    setCommentsLoading(true);
    try {
      const res = await fetch(`https://api.anitape.fun/api/comments/${anime.id}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setComments(data);
    } catch (err) {
      console.error("Ошибка загрузки комментариев", err);
      setAlertMessage("Не удалось загрузить комментарии");
      setAlertType("error");
      setShowAlert(true);
    } finally {
      setCommentsLoading(false);
    }
  }, [anime?.id]);

  useEffect(() => {
    if (activeTab === 'comit') {
      loadComments();
    }
  }, [activeTab, loadComments]);

  // Отправка комментария
  const handleSubmitComment = async (e) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;

    if (!isAuthenticated) {
      setAlertMessage("Войдите в аккаунт, чтобы оставить комментарий");
      setAlertType("warning");
      setShowAlert(true);
      return;
    }

    try {
      const token = localStorage.getItem("token");
      const res = await fetch("https://api.anitape.fun/api/comments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          anime_id: anime.id,
          comment: newCommentText.trim(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Ошибка сервера");
      }

      // ─── КЛЮЧЕВОЕ ИЗМЕНЕНИЕ ───────────────────────────────────────
      // Не добавляем вручную, а перезагружаем весь список
      await loadComments();

      setNewCommentText('');
      setAlertMessage("Комментарий добавлен");
      setAlertType("success");
      setShowAlert(true);
    } catch (err) {
      console.error("Ошибка:", err);
      setAlertMessage(err.message || "Не удалось добавить комментарий");
      setAlertType("error");
      setShowAlert(true);
    }
  };


  // Возрастное подтверждение
  useEffect(() => {
    if (!anime?.minimal_age) return;

    if (anime.minimal_age >= 18) {
      const confirmed = localStorage.getItem('ageConfirmed') === 'true';
      setAgeConfirmed(confirmed);
      setShowAgeConfirm(!confirmed);
    } else {
      setAgeConfirmed(true);
      setShowAgeConfirm(false);
    }
  }, [anime?.minimal_age]);

  const confirmAge = useCallback(() => {
    localStorage.setItem('ageConfirmed', 'true');
    setAgeConfirmed(true);
    setShowAgeConfirm(false);
  }, []);

  const cancelAge = useCallback(() => {
    window.history.back();
  }, []);

  const handleTabClick = useCallback((e, tab) => {
    e.preventDefault();
    setActiveTab(tab);
  }, []);

  // Получение переводов
  useEffect(() => {
    if (!anime?.id) return;

    const fetchTranslations = async () => {
      setTranslationsLoading(true);
      try {
        const res = await fetch(`https://player.anitape.fun/${anime.id}/translations`);
        if (!res.ok) return;
        const data = await res.json();
        setTranslations(data.translations || {});
      } catch (err) {
        console.error('Ошибка загрузки переводов:', err);
      } finally {
        setTranslationsLoading(false);
      }
    };

    fetchTranslations();
  }, [anime?.id]);

  // Небольшая задержка чтобы избежать мерцания loading
  useEffect(() => {
    if (!currentTranslation) return;

    setEpisodesLoading(true);
    const timer = setTimeout(() => {
      setEpisodesLoading(false);
    }, 120);

    return () => clearTimeout(timer);
  }, [currentTranslation]);

  // Дефолтный перевод по приоритету
  useEffect(() => {
    if (Object.keys(translations).length > 0) {
      const priorityList = ['AniLibria.TV', 'AniLiberty'];
      const preferred =
        priorityList.find(t => Object.keys(translations).includes(t)) ||
        Object.keys(translations)[0];

      setCurrentTranslation(preferred);
    }
  }, [translations]);

  // Kodik — скриншоты и альтернативные плееры
  useEffect(() => {
    if (!anime?.id) return;

    const fetchKodik = async () => {
      try {
        const res = await fetch(
          `https://kodikapi.com/search?token=ff8663756df2b1693b9c376998bdb4c5&shikimori_id=${anime.id}&with_episodes=true&with_episodes_data=true`
        );
        if (!res.ok) return;

        const data = await res.json();
        const episodesObj = data?.results?.[0]?.seasons?.["1"]?.episodes || {};

        const screens = {};
        const altPlayers = {};

        for (const [epNumber, epData] of Object.entries(episodesObj)) {
          if (epData?.screenshots?.[0]) {
            screens[epNumber] = epData.screenshots[0];
          }
          if (epData?.link) {
            altPlayers[epNumber] = epData.link;
          }
        }

        setEpisodeScreens(screens);
        setEpisodeAltPlayers(altPlayers);
      } catch (err) {
        console.error('Ошибка загрузки Kodik:', err);
      }
    };

    fetchKodik();
  }, [anime?.id]);

  useEffect(() => {
    if (!ageConfirmed) return;

    const el = contentRef.current;
    if (!el) return;

    const handleScroll = () => {
      const scrollTop = el.scrollTop;
      const fadeDistance = 120;
      const progress = Math.min(1, Math.max(0, scrollTop / fadeDistance));

      setTabsBgProgress(progress);
    };

    requestAnimationFrame(handleScroll);

    el.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      el.removeEventListener('scroll', handleScroll);
    };
  }, [ageConfirmed, activeTab]);

  // Закрытие выпадающего списка озвучек по клику вне
  useEffect(() => {
    const close = () => setTranslationOpen(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  // 4K озвучки
  useEffect(() => {
    if (!anime?.id) return;

    const fetch4K = async () => {
      try {
        const res = await fetch(`https://api.anitape.fun/db/anime/${anime.id}`);
        if (!res.ok) return;

        const data = await res.json();
        const fourKSet = new Set();

        data?.list?.forEach(item => {
          if (item.translation) {
            Object.keys(item.translation).forEach(name => fourKSet.add(name));
          }
        });

        setTranslations4K(fourKSet);
      } catch (e) {
        console.error('Ошибка загрузки 4K озвучек', e);
      }
    };

    fetch4K();
  }, [anime?.id]);


  useEffect(() => {
    const fetchWatchHistory = async () => {
      if (!anime?.id) return;

      const token = localStorage.getItem('token');
      if (!token) return;

      setWatchHistoryLoading(true);

      try {
        const res = await fetch(
          `https://api.anitape.fun/api/user/watch-history/${anime.id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!res.ok) return;

        const data = await res.json();
        setWatchHistory(data);
      } catch (e) {
        console.error('Ошибка загрузки истории просмотра', e);
      } finally {
        setWatchHistoryLoading(false);
      }
    };

    fetchWatchHistory();
  }, [anime?.id]);

  useEffect(() => {
    const src = anime?.poster;
    if (!src) {
      setGroupColor('rgb(80, 80, 80)');
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const color = getAverageColorFromImage(img);
        setGroupColor(color);
      } catch (e) {
        console.error('Ошибка получения цвета постера:', e);
        setGroupColor('rgb(80, 80, 80)');
      }
    };

    img.onerror = () => {
      setGroupColor('rgb(80, 80, 80)');
    };

    img.src = src;
  }, [anime?.poster]);


  const onPointerDown = useCallback((e) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, []);

  useEffect(() => {
    const onMove = (e) => {
      if (!draggingRef.current) return;
      if (!wrapperRef.current) return;

      const rect = wrapperRef.current.getBoundingClientRect();

      // хотим получить ширину ПРАВОЙ панели в px (от курсора до правого края)
      let rightPx = rect.right - e.clientX;

      // clamp 200..300
      rightPx = Math.min(MAX_RIGHT_PX, Math.max(MIN_RIGHT_PX, rightPx));

      setRightWidth(rightPx);
    };

    const onUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);


  // Список эпизодов
  const allEpisodes = useMemo(() => {
    if (!currentTranslation || !translations[currentTranslation]) return [];

    const { first_ep = 1, quantity_ep = 1 } = translations[currentTranslation];
    const start = parseInt(first_ep, 10);

    return Array.from({ length: quantity_ep }, (_, i) => {
      const episodeNum = start + i;
      const epStr = episodeNum.toString();
      return {
        episode: episodeNum,
        name: `Эпизод ${episodeNum}`,
        preview: episodeScreens[epStr] || defaultPreview,
        alternative_player: episodeAltPlayers[epStr] || '',
        skips_opening: null,
      };
    });
  }, [currentTranslation, translations, episodeScreens, episodeAltPlayers]);

  const filteredEpisodes = useMemo(() => {
    let result = searchTerm
      ? allEpisodes.filter(ep => ep.episode.toString().includes(searchTerm))
      : allEpisodes;

    return [...result].sort((a, b) =>
      sortOrder === 'asc' ? a.episode - b.episode : b.episode - a.episode
    );
  }, [allEpisodes, searchTerm, sortOrder]);

  const toggleSortOrder = useCallback(() => {
    setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
  }, []);

  const openModal = useCallback((episode) => {
    navigate(`/player/${anime.id}/${episode.episode}`, {
      state: {
        episode: {
          ...episode,
          url: {},
          alternative_player: episode.alternative_player || "",
          skip_opening: episode.skips_opening || null,
        },
        animeTitle: anime.russian,
        posterlogo: anime.posterlogo,
        poster: anime.poster,
        poster_vertical: anime.poster_vertical,
        animeSeason: anime.season || "1",
        animeList: allEpisodes,
        translationName: currentTranslation,
      },
    });
  }, [anime, navigate, allEpisodes, currentTranslation]);

  const handleRelatedClick = useCallback(async (id) => {
    try {
      const response = await fetch(`https://api.anitape.fun/db/anime/${id}`);
      if (!response.ok) throw new Error('Релиз не найден');
      navigate(`/release/${id}`);
    } catch (err) {
      setError(true);
    }
  }, [navigate]);

  const formatDuration = useCallback((duration) => {
    if (typeof duration !== 'number') return '--:--';
    if (duration < 60) return `${duration}:00`;

    const hours = Math.floor(duration / 60);
    const minutes = duration % 60;
    return `${hours}:${minutes.toString().padStart(2, '0')}:00`;
  }, []);

  const formatSeasonYear = useCallback((dateString) => {
    if (!dateString) return 'Дата неизвестна';

    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;

    const season =
      month >= 3 && month <= 5 ? 'Весна' :
      month >= 6 && month <= 8 ? 'Лето' :
      month >= 9 && month <= 11 ? 'Осень' : 'Зима';

    return `${year} ${season}`;
  }, []);

  const formatTime = (seconds) => {
    if (!Number.isInteger(seconds) || seconds < 0) {
      return "00:00";
    }

    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;

    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleToggleFavorite = async () => {
    if (mutatingFavorite) return;

    try {
      await toggleFavorite();
      setAlertMessage(isFavorite ? "Удалено из витрины" : "Добавлено в витрину");
      setAlertType('success');
    } catch (err) {
      setAlertMessage("Не удалось обновить витрину. Возможно она уже заполнена или вы не вошли в аккаунт");
      setAlertType('error');
    } finally {
      setShowAlert(true);
    }
  };


  const handleContinueWatch = useCallback(() => {
    if (!watchHistory?.episode) return;

    // Ищем эпизод в списке, чтобы взять preview и другие данные
    const continuedEpisode = allEpisodes.find(
      ep => ep.episode === watchHistory.episode
    ) || {
      episode: watchHistory.episode,
      name: `Эпизод ${watchHistory.episode}`,
      preview: anime.poster || defaultPreview,
    };

    navigate(`/player/${anime.id}/${watchHistory.episode}`, {
      state: {
        episode: continuedEpisode,
        animeTitle: anime.russian,
        poster: anime.poster,
        posterlogo: anime.posterlogo,           // ← добавили
        startTime: watchHistory.first_time ?? 0, // ← таймкод
        animeList: allEpisodes,
        animeSeason: anime.season || "1",
        translationName: watchHistory.translation || currentTranslation,
      },
    });
  }, [watchHistory, anime, allEpisodes, currentTranslation, navigate]);


  if (!anime) {
    return (
      <div className="kp-loader">
        <div className="kp-loader-circle"></div>
      </div>
    );
  }

  if (error) return <Error />;

  return (
    <>
      {showAlert && (
        <Alert
          message={alertMessage}
          type={alertType}
          onClose={() => setShowAlert(false)}
          duration={5000}
        />
      )}

      {showAgeConfirm && !ageConfirmed && (
        <div className="age-confirm-modal">
          <div className="age-confirm-content">
            <h3>Подтверждение возраста</h3>
            <p>Этот контент предназначен для лиц старше 18 лет. Подтвердите, что вам есть 18.</p>
            <div className="age-confirm-buttons">
              <button onClick={cancelAge}>Нет</button>
              <button onClick={confirmAge}>Мне есть 18</button>
            </div>
          </div>
        </div>
      )}

      {ageConfirmed && (
        <div className='anime-wrapper' ref={wrapperRef}>
          <div className='mb-4' ref={contentRef} style={{ width: `calc(100% - ${rightWidth}px - ${RESIZER_PX}px - 20px)` }}>
            <div
              className='group_container'
              style={{
                width: `calc(100% - ${rightWidth}px - ${RESIZER_PX}px - 108px)`,
                backgroundColor: toRgba(groupColor, tabsBgProgress),
                transition: 'background-color 80ms linear',
              }}
            >
              <div
                className={`tab_group_container_episode el_group_container ${activeTab === 'episodes' ? 'avtive_el_group_container' : ''}`}
                onClick={(e) => {
                  e.preventDefault();           // ← вот эта строка решает проблему
                  setActiveTab('episodes');
                }}
              >
                Эпизоды
              </div>

              <div
                className={`tab_group_container_info el_group_container ${activeTab === 'info' ? 'avtive_el_group_container' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('info');
                }}
              >
                Подробнее
              </div>

              <div
                className={`tab_group_container_comments el_group_container ${activeTab === 'comit' ? 'avtive_el_group_container' : ''}`}
                onClick={(e) => {
                  e.preventDefault();           // ← особенно важно здесь
                  setActiveTab('comit');
                }}
              >
                Комментарии
              </div>
            </div>

            {activeTab === 'episodes' && (
              <>
                {(translationsLoading || episodesLoading) ? (
                  <div className="episodes-loading">
                    <div className="kp-loader">
                      <div className="kp-loader-circle"></div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '80px', padding: '0px 10px' }}>
                      {/* Поиск + сортировка */}
                      <div className="search-episode sup_panel">
                        <div className="input">
                          <svg width="20" height="20" viewBox="0 0 23 23" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M15.7996 10.1455C15.7996 11.645 15.2039 13.0832 14.1436 14.1436C13.0832 15.2039 11.645 15.7996 10.1455 15.7996C8.64589 15.7996 7.20773 15.2039 6.14737 14.1436C5.087 13.0832 4.4913 11.645 4.4913 10.1455C4.4913 8.64589 5.087 7.20773 6.14737 6.14737C7.20773 5.087 8.64589 4.4913 10.1455 4.4913C11.645 4.4913 13.0832 5.087 14.1436 6.14737C15.2039 7.20773 15.7996 8.64589 15.7996 10.1455ZM14.7991 16.8318C13.1284 17.9945 11.0829 18.4897 9.0654 18.2197C7.04787 17.9497 5.20453 16.9342 3.89834 15.373C2.59216 13.8119 1.91778 11.8183 2.00801 9.78475C2.09825 7.75124 2.94654 5.82519 4.38587 4.38587C5.82519 2.94654 7.75124 2.09825 9.78475 2.00801C11.8183 1.91778 13.8119 2.59216 15.373 3.89834C16.9342 5.20453 17.9497 7.04787 18.2197 9.0654C18.4897 11.0829 17.9945 13.1284 16.8318 14.7991L20.7456 18.712L18.712 20.7456L14.7991 16.8318Z" fill="white"></path></svg>
                          <input
                            type="text"
                            placeholder="Введите номер эпизода..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                          />
                        </div>

                        <button className="butt_filter" onClick={toggleSortOrder}>
                          {sortOrder === 'asc' ? (
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <path d="M3 6V8H9V6H3ZM3 11V13H15V11H3ZM3 16V18H21V16H3Z" fill="white"/>
                            </svg>
                          ) : (
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <path d="M3 18V16H9V18H3ZM3 13V11H15V13H3ZM3 8V6H21V8H3Z" fill="white"/>
                            </svg>
                          )}
                        </button>
                      </div>

                      {/* Выбор озвучки */}
                      {Object.keys(translations).length > 0 && (
                        <div className="translation-selector">

                          <div
                            className="custom-select"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTranslationOpen(prev => !prev);
                            }}
                          >
                            <span>
                              {currentTranslation
                                ? `${currentTranslation} (${translations[currentTranslation].quantity_ep} эп.)`
                                : 'Выберите озвучку'}
                            </span>

                            <svg className={`arrow ${translationOpen ? 'open' : ''}`} xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#000000">
                              <path d="M480-333 240-573l51-51 189 189 189-189 51 51-240 240Z"/>
                            </svg>
                          </div>

                          {translationOpen && (
                            <div className='back-custom-select-dropdown'>
                              <div className="custom-select-dropdown">
                                <div className='custom-select-dropdown_header'>
                                  <svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#e3e3e3">
                                    <path d="m488-96 171-456h82L912-96h-79l-41-117H608L567-96h-79ZM169-216l-50-51 192-190q-36-38-67-79t-54-89h82q18 32 36 54.5t52 60.5q38-42 70-87.5t52-98.5H48v-72h276v-96h72v96h276v72H558q-21 69-61 127.5T409-457l91 90-28 74-112-112-191 189Zm463-63h136l-66-189-70 189Z"/>
                                  </svg>
                                  Выберите озвучку
                                </div>
                                {Object.keys(translations).map((trans) => (
                                  <div
                                    key={trans}
                                    className={`custom-option ${trans === currentTranslation ? 'active' : ''}`}
                                    onClick={() => {
                                      setCurrentTranslation(trans);
                                      setTranslationOpen(false);
                                    }}
                                  >
                                    <span>
                                      {trans}
                                      {translations4K.has(trans) && (
                                        <div className='custom-option-active-4k'>4K</div>
                                      )}
                                    </span>
                                    <p>{translations[trans].quantity_ep} эпизодов</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Эпизоды */}
                    <div className="episodes-section">
                      <div className="episodes-list">
                        {filteredEpisodes.length > 0 ? (
                          filteredEpisodes.map((episode, index) => (
                            <div
                              className="episode_item"
                              key={`episode-${episode.episode}`}
                              onClick={() => openModal(episode)}
                            >
                              <div className="episode_index">
                                {episode.episode}
                              </div>

                              <div className="episode_thumb">
                                <EpisodePreview
                                  episode={episode}
                                  episodeScreens={episodeScreens}
                                />
                              </div>

                              <div className="episode_info">
                                <div className="episode_text">
                                  <div className="episode_name">{episode.name}</div>
                                  <div className="episode_number">
                                    {episode.episode} эпизод
                                  </div>
                                </div>

                                <div className="episode_duration">
                                  {formatDuration(anime.duration)}
                                </div>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="no-episodes">
                            <svg width="57" height="46" viewBox="0 0 57 46" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <g clipPath="url(#clip0_892_2)">
                                <path d="M32.1154 0.873413H41.831L55.0084 40.841H47.303L44.1203 30.9469H28.8768L25.75 40.841H18.7704L32.1154 0.873413ZM30.6078 25.5247H42.3893L36.5265 6.96637L30.6078 25.5247Z" fill="white"/>
                                <mask id="mask0_892_2" maskUnits="userSpaceOnUse" x="17" y="-1" width="40" height="44">
                                  <path d="M56.2322 -0.500732H17.2628V42.0056H56.2322V-0.500732Z" fill="white"/>
                                  <path d="M32.1154 0.873413H41.831L55.0084 40.841H47.303L44.1203 30.9469H28.8768L25.75 40.841H18.7704L32.1154 0.873413ZM30.6078 25.5247H42.3893L36.5265 6.96637L30.6078 25.5247Z" fill="black"/>
                                </mask>
                                <g mask="url(#mask0_892_2)">
                                  <path d="M32.1154 0.873417V0H31.4871L31.2879 0.596526L32.1154 0.873417ZM41.831 0.873417L42.6594 0.599653L42.4617 0H41.831V0.873417ZM55.0084 40.841V41.7144H56.2151L55.837 40.5673L55.0084 40.841ZM47.303 40.841L46.4725 41.1087L46.6673 41.7144H47.303V40.841ZM44.1203 30.9469L44.9507 30.6792L44.7559 30.0735H44.1203V30.9469ZM28.8768 30.9469V30.0735H28.2378L28.045 30.6834L28.8768 30.9469ZM25.75 40.841V41.7144H26.389L26.5818 41.1045L25.75 40.841ZM18.7704 40.841L17.943 40.5641L17.5589 41.7144H18.7704V40.841ZM30.6078 25.5248L29.7767 25.2591L29.4134 26.3982H30.6078V25.5248ZM42.3893 25.5248V26.3982H43.5803L43.2212 25.2614L42.3893 25.5248ZM36.5265 6.96637L37.3583 6.70301L36.5304 4.08237L35.6954 6.70074L36.5265 6.96637ZM32.1154 0.873417V1.74683H41.831V0.873417V0H32.1154V0.873417ZM41.831 0.873417L41.0025 1.14718L54.1799 41.1148L55.0084 40.841L55.837 40.5673L42.6594 0.599653L41.831 0.873417ZM55.0084 40.841V39.9676H47.303V40.841V41.7144H55.0084V40.841ZM47.303 40.841L48.1334 40.5733L44.9507 30.6792L44.1203 30.9469L43.2898 31.2147L46.4725 41.1087L47.303 40.841ZM44.1203 30.9469V30.0735H28.8768V30.9469V31.8203H44.1203V30.9469ZM28.8768 30.9469L28.045 30.6834L24.9182 40.5775L25.75 40.841L26.5818 41.1045L29.7087 31.2104L28.8768 30.9469ZM25.75 40.841V39.9676H18.7704V40.841V41.7144H25.75V40.841ZM18.7704 40.841L19.5979 41.1179L32.9429 1.15031L32.1154 0.873417L31.2879 0.596526L17.943 40.5641L18.7704 40.841ZM30.6078 25.5248V26.3982H42.3893V25.5248V24.6513H30.6078V25.5248ZM42.3893 25.5248L43.2212 25.2614L37.3583 6.70301L36.5265 6.96637L35.6947 7.22974L41.5575 25.7881L42.3893 25.5248ZM36.5265 6.96637L35.6954 6.70074L29.7767 25.2591L30.6078 25.5248L31.4389 25.7904L37.3576 7.23201L36.5265 6.96637Z" fill="white"/>
                                </g>
                                <path d="M15.0414 41.1608H9.29346L21.7106 1.53723H27.7322L15.0414 41.1608Z" fill="white" stroke="white"/>
                                <path d="M6 41.0369H0.611343L12.1992 3.86633H17.8444L6 41.0369Z" fill="white" stroke="white"/>
                                <path d="M0.397766 43.7524H56.8161" stroke="url(#paint0_linear_892_2)"/>
                                <path d="M0.395447 45.2081H37.0429" stroke="url(#paint1_linear_892_2)"/>
                              </g>
                              <defs>
                                <linearGradient id="paint0_linear_892_2" x1="-nan" y1="-nan" x2="-nan" y2="-nan" gradientUnits="userSpaceOnUse">
                                  <stop stopColor="white" stopOpacity="0"/>
                                  <stop offset="0.259615" stopColor="white"/>
                                  <stop offset="1" stopColor="white" stopOpacity="0"/>
                                </linearGradient>
                                <linearGradient id="paint1_linear_892_2" x1="-nan" y1="-nan" x2="-nan" y2="-nan" gradientUnits="userSpaceOnUse">
                                  <stop stopColor="white" stopOpacity="0"/>
                                  <stop offset="0.259615" stopColor="white"/>
                                  <stop offset="1" stopColor="white" stopOpacity="0"/>
                                </linearGradient>
                                <clipPath id="clip0_892_2">
                                  <rect width="57" height="46" fill="white"/>
                                </clipPath>
                              </defs>
                            </svg>
                            <div>
                              <p>Ни одного эпизода</p>
                              <p>На данный момент по такому запросу нет ни одного эпизода</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            {activeTab === 'info' && (
              <div className="info-section">
                <div className='info-section_el'><div className='info-section_el_span'>Оригинальное название:</div><div className='info-section_el_api'>{anime.name}</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Японское название:</div><div className='info-section_el_api'>{anime.japanese}</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Студия:</div><div className='info-section_el_api'>{anime.studios?.length ? anime.studios.map(s => s.name).join(', ') : 'Нет информации'}</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Страна производства:</div><div className='info-section_el_api'>{anime.countries}</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Сезон:</div><div className='info-section_el_api'>{anime.season}</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Количество эпизодов:</div><div className='info-section_el_api'>{anime.episodes}</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Статус:</div><div className='info-section_el_api'>{anime.status}</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Год выпуска:</div><div className='info-section_el_api'>{formatSeasonYear(anime?.released)}</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Длительность эпизода:</div><div className='info-section_el_api'>{anime.duration} мин</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Актеры:</div><div className='info-section_el_api'>{anime.actors?.length ? anime.actors.map(a => a.name).join(', ') : 'Нет информации'}</div></div>
                <div className='info-section_el'><div className='info-section_el_span'>Режиссеры:</div><div className='info-section_el_api'>{anime.directors?.length ? anime.directors.map(d => d.name).join(', ') : 'Нет информации'}</div></div>
              </div>
            )}

            {activeTab === 'comit' && (
              <div className="comments-section">

                {isAuthenticated ? (
                  <form onSubmit={handleSubmitComment} className="comment-form">
                    <textarea
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder="Напишите ваш комментарий..."
                      rows={4}
                      maxLength={2000}
                    />
                    <button
                      className="comment-form-button"
                      type="submit"
                      disabled={!newCommentText.trim()}
                    >
                      Отправить
                    </button>
                  </form>
                ) : (
                  <div className="comment-auth-notice">
                    <p>Чтобы оставить комментарий — войдите в аккаунт</p>
                  </div>
                )}

                <div className="comments-list">
                  {commentsLoading ? (
                    <div className="episodes-loading">
                      <div className="kp-loader">
                        <div className="kp-loader-circle"></div>
                      </div>
                    </div>
                  ) : comments.length === 0 ? (
                    <div className="no-comments">
                      <p>Пока никто не оставил комментарий</p>
                      <p>Будьте первым!</p>
                    </div>
                  ) : (
                    comments.map((comment) => (
                      <div key={comment.id} className="comment-item">
                        <div className="comment-header">
                          <img
                            src={comment.avatar || 'https://via.placeholder.com/48'}
                            alt={comment.login}
                            className="comment-avatar"
                            onError={(e) => (e.target.src = 'https://via.placeholder.com/48')}
                          />
                          <div className="comment-meta">
                            <div className="comment-author">{comment.login}</div>
                            <div className="comment-date">
                              {new Date(comment.created_at || Date.now()).toLocaleString(
                                'ru-RU',
                                {
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                }
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="comment-text">{comment.comment}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div
            className="pane-resizer"
            onPointerDown={onPointerDown}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize panels"
          />

          <div className="anime-container" style={{ width: `${rightWidth}px` }}>
            {anime.sapdefault ? (
              <img className='anime-container-image' src={anime.sapdefault} alt="Banner" />
            ) : anime.poster ? (
              <img className='anime-container-image' src={anime.poster} alt="Banner" />
            ) : null}

            <div className="Banner_text">
              <div className="header_info_block">
                <span className='anime_kind'>{anime.kind}</span>
              </div>
              <div className='anime-container-poster'>
                <img src={anime.poster} alt="Poster" />
                { (watchHistoryLoading || (watchHistory?.episode && watchHistory?.last_time > 0)) && (
                  <div className='anime-elt-new-butt-watch-history'>
                    {watchHistoryLoading ? (
                      <></>
                    ) : (
                      <button className="continue-watch-button" onClick={handleContinueWatch}>
                        {watchHistory.episode} эп. ({formatTime(watchHistory.first_time)})
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className='anime-container-info'>
                <div className='anime-container-info-top-block'>
                  <span className='title'>{anime.russian}</span>
                  <div 
                    className='anime-container-info-butt-bookmark'
                    onClick={handleToggleFavorite}
                    title={isFavorite ? "Убрать из избранного" : "Добавить в избранное"}
                  >
                    {loadingFavorite || mutatingFavorite ? (
                      <svg width="20px" height="20px">
                        <circle cx="10" cy="10" r="5" fill="none" stroke="#ccc" strokeWidth="2">
                          <animate
                            attributeName="stroke-dasharray"
                            values="0 31; 31 31"
                            dur="1s"
                            repeatCount="indefinite"
                          />
                        </circle>
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" height="18px" viewBox="0 -960 960 960" width="18px"  fill={isFavorite ? "#ffa600" : "#555555"}><path d="M440-280h80v-160h160v-80H520v-160h-80v160H280v80h160v160Zm40 200q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"/></svg>
                    )}
                  </div>
                </div>
                <div className="info">
                  <div className="genre">
                    {typeof anime.score === 'number' && (
                      <span className={
                        anime.score >= 8 ? 'hard_score_bigbanner' :
                        anime.score <= 7 ? 'low_score_bigbanner' : 'high_score_bigbanner'
                      }>
                        {anime.score.toFixed(1)}
                      </span>
                    )}
                    <span className='anime_quality'>{anime.quality}</span>
                    <span className='anime_status'>{anime.status}</span>
                  </div>
                  <div className='genre-all'>
                    {anime.genres?.map((genre, index) => (
                      <span key={index}>
                        {typeof genre === 'object' ? genre.name : genre}
                        {index < anime.genres.length - 1 && ', '}
                      </span>
                    ))}
                  </div>
                  <div className="description_anime">
                    {anime.description || 'Нет описания'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

Anime.propTypes = {
  anime: PropTypes.shape({
    id: PropTypes.number,
    russian: PropTypes.string,
    posterlogo: PropTypes.string,
    sapdefault: PropTypes.string,
    poster: PropTypes.string,
    score: PropTypes.number,
    quality: PropTypes.string,
    minimal_age: PropTypes.number,
    status: PropTypes.string,
    kind: PropTypes.string,
    genres: PropTypes.array,
    description: PropTypes.string,
    name: PropTypes.string,
    japanese: PropTypes.string,
    studios: PropTypes.array,
    countries: PropTypes.string,
    season: PropTypes.string,
    released: PropTypes.string,
    duration: PropTypes.number,
    actors: PropTypes.array,
    directors: PropTypes.array,
    screenshots: PropTypes.array,
    associated: PropTypes.array,
  }),
};