import React, { useState, useEffect, useCallback, useRef } from 'react';
import Item from '../Item/Item';
import './Search.css';

export default function Search() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);

  const [filterModal, setFilterModal] = useState(false);

  // Фильтры
  const [statusFilter, setStatusFilter] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [genreFilter, setGenreFilter] = useState('');
  const [qualityFilter, setQualityFilter] = useState('');

  const abortControllerRef = useRef(null);
  const searchTimerRef = useRef(null);
  const historyTimerRef = useRef(null);

  const ITEMS_PER_PAGE = 15; // сколько элементов на странице
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.ceil(results.length / ITEMS_PER_PAGE);

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;

  const currentResults = results.slice(startIndex, endIndex);

  // Минимальная длина запроса
  const MIN_QUERY_LENGTH = 2;

  // Загрузка истории при монтировании
  useEffect(() => {
    const saved = localStorage.getItem('animeSearchHistory');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setHistory(Array.isArray(parsed) ? parsed.slice(0, 5) : []);
      } catch {
        setHistory([]);
      }
    }
  }, []);

  // Добавление в историю
  const addToHistory = useCallback((value) => {
    const trimmed = value.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) return;

    setHistory((prev) => {
      if (prev[0] === trimmed) return prev;
      const updated = [trimmed, ...prev.filter((q) => q !== trimmed)].slice(0, 5);
      localStorage.setItem('animeSearchHistory', JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Поиск (с abort)
  const searchAnime = useCallback(async (searchQuery) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `https://api.anitape.fun/db/anime/search?query=${encodeURIComponent(searchQuery)}`,
        { signal: controller.signal }
      );

      if (!response.ok) throw new Error('Ошибка при поиске');

      const data = await response.json();

      if (!controller.signal.aborted) {
        setResults(Array.isArray(data) ? data : []);
        setCurrentPage(1);
      }
    } catch (err) {
      if (err.name !== 'AbortError' && !controller.signal.aborted) {
        setError(err.message || 'Ошибка при загрузке данных');
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  // Фильтрация
  const filterAnime = useCallback(async () => {
    if (!statusFilter && !kindFilter && !genreFilter && !qualityFilter) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      if (kindFilter) params.append('kind', kindFilter);
      if (genreFilter) params.append('genre', genreFilter);
      if (qualityFilter) params.append('quality', qualityFilter);

      const response = await fetch(
        `https://api.anitape.fun/db/anime/filter?${params}`,
        { signal: controller.signal }
      );

      if (!response.ok) throw new Error('Ошибка при фильтрации');

      const data = await response.json();

      if (!controller.signal.aborted) {
        setResults(Array.isArray(data) ? data : []);
        setCurrentPage(1);
      }
    } catch (err) {
      if (err.name !== 'AbortError' && !controller.signal.aborted) {
        setError(err.message || 'Ошибка при фильтрации');
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [statusFilter, kindFilter, genreFilter, qualityFilter]);

  // Debounce поиска
  useEffect(() => {
    const trimmed = query.trim();

    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setLoading(false);
      return;
    }

    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }

    searchTimerRef.current = setTimeout(() => {
      searchAnime(trimmed);
    }, 350);

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [query, searchAnime]);

  // Debounce добавления в историю
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) return;

    if (historyTimerRef.current) clearTimeout(historyTimerRef.current);

    historyTimerRef.current = setTimeout(() => {
      addToHistory(trimmed);
    }, 1200);

    return () => {
      if (historyTimerRef.current) clearTimeout(historyTimerRef.current);
    };
  }, [query, addToHistory]);

  // Автоматическая фильтрация при изменении фильтров
  useEffect(() => {
    filterAnime();
  }, [statusFilter, kindFilter, genreFilter, qualityFilter, filterAnime]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage]);

  // Handlers
  const handleInputChange = (e) => setQuery(e.target.value);

  const clearInput = () => {
    setQuery('');
    setResults([]);
    setError(null);
  };

  const handleHistoryClick = (histQuery) => {
    setQuery(histQuery);
    addToHistory(histQuery);
    searchAnime(histQuery);
  };

  const resetFilters = () => {
    setStatusFilter('');
    setKindFilter('');
    setGenreFilter('');
    setQualityFilter('');
  };

  const anyFilterActive = !!(statusFilter || kindFilter || genreFilter || qualityFilter);

  // Опции фильтров (оставил как было у тебя)
  const statusOptions = ['Вышел', 'Онгоинг'];
  const kindOptions = ['TV Сериал', 'Фильм', 'ONA', 'OVA', 'tv_special'];
  const genreOptions = [
    'Авангард',
    'Гурман',
    'Драма',
    'Комедия',
    'Повседневность',
    'Приключения',
    'Романтика',
    'Сверхъестественное',
    'Спорт',
    'Тайна',
    'Триллер',
    'Ужасы',
    'Фантастика',
    'Фэнтези',
    'Экшен',
    'Этти',
  ];
  const qualityOptions = ['4K'];

  return (
    <div className="search-container">
      <div className="search-top">
        <div className="search-input-container">
          <div className="search-input-wrapper" style={{ position: 'relative', display: 'flex' }}>
            <input
              type="text"
              value={query}
              onChange={handleInputChange}
              placeholder="Что планируешь посмотреть?"
              className="search-input"
            />
            {query && (
              <button
                onClick={clearInput}
                className="search-clear-btn"
                aria-label="Очистить поле ввода"
              >
                <svg width="18px" height="18px" viewBox="0 0 24 24">
                  <path
                    fill="#ffffff"
                    d="M10.303 11.999 4.15 5.847 5.848 4.15 12 10.302 18.15 4.15l1.697 1.697L13.697 12l6.151 6.151-1.697 1.697L12 13.696l-6.152 6.151-1.697-1.697L10.303 12Z"
                  />
                </svg>
              </button>
            )}
          </div>

          <div
            className="butt_filter-container"
            onClick={() => setFilterModal(prev => !prev)}   // ← toggle одним выражением
            role="button"
            tabIndex={0}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              height="20px"
              viewBox="0 -960 960 960"
              width="20px"
              fill="#e3e3e3"
            >
              <path d="M440-160q-17 0-28.5-11.5T400-200v-240L168-736q-15-20-4.5-42t36.5-22h560q26 0 36.5 22t-4.5 42L560-440v240q0 17-11.5 28.5T520-160h-80Zm40-308 198-252H282l198 252Zm0 0Z" />
            </svg>
          </div>
        </div>

        {history.length > 0 && (
          <div className="search-history">
            <div className="search-history-title">
              <span>Недавние запросы:</span>
            </div>
            <div className="search-history-list">
              {history.map((item, index) => (
                <button
                  key={index}
                  onClick={() => handleHistoryClick(item)}
                  className="search-history-item"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="search-header">
          <h1>Поиск "{query}"</h1>
        </div>
      </div>

      {/* Модальное окно фильтров — структура и классы как у тебя */}
      {filterModal && (
        <div className="filter-modal">
          <div className="filter-content">
            <button className="reset-filters-btn" onClick={resetFilters}>
              Сбросить
            </button>
            <button className="close-btn" onClick={() => setFilterModal(false)}>
              Закрыть
            </button>

            <div className="filter-block">
              <h3>Статус</h3>
              {statusOptions.map((s) => (
                <button
                  key={s}
                  className={statusFilter === s ? 'active' : ''}
                  onClick={() => setStatusFilter(statusFilter === s ? '' : s)}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="filter-block">
              <h3>Тип</h3>
              {kindOptions.map((k) => (
                <button
                  key={k}
                  className={kindFilter === k ? 'active' : ''}
                  onClick={() => setKindFilter(kindFilter === k ? '' : k)}
                >
                  {k}
                </button>
              ))}
            </div>

            <div className="filter-block">
              <h3>Жанры</h3>
              {genreOptions.map((g) => (
                <button
                  key={g}
                  className={genreFilter === g ? 'active' : ''}
                  onClick={() => setGenreFilter(genreFilter === g ? '' : g)}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="filter-block">
              <h3>Дополнительно</h3>
              {qualityOptions.map((q) => (
                <button
                  key={q}
                  className={qualityFilter === q ? 'active' : ''}
                  onClick={() => setQualityFilter(qualityFilter === q ? '' : q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="kp-loader_search">
          <div className="kp-loader-circle"></div>
        </div>
      )}

      {error && <div className="error">{error}</div>}

      {results.length > 0 ? (
        <div className="search-results">
          {currentResults.map((anime) => (
            <Item key={anime.id || Math.random()} anime={anime} />
          ))}
        </div>
      ) : (
        query.trim().length >= MIN_QUERY_LENGTH && !loading && !error && (
          <div className="no-results">
            <h1>Ничего не найдено по запросу "{query}"</h1>
          </div>
        )
      )}

      {totalPages > 1 && (
        <div className="pagination">
          <button
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage === 1}
          >
            <svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#ffffff"><path d="M576-240 336-480l240-240 51 51-189 189 189 189-51 51Z"/></svg>
          </button>

          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages}
          >
            <svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#ffffff"><path d="M522-480 333-669l51-51 240 240-240 240-51-51 189-189Z"/></svg>
          </button>

          <span className="pagination-info">
            Страница {currentPage} из {totalPages}
          </span>
        </div>
      )}

    </div>
  );
}