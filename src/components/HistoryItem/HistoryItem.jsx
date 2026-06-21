import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAverageColorFromImage } from '../getAverageColor';
import './HistoryItem.css';

export default function HistoryItem({ history }) {
  const navigate = useNavigate();
  const imgRef = useRef(null);
  const [avgColor, setAvgColor] = useState('#1f1f1ff5');

  const formatWatchedTime = (seconds) => {
    const s = Math.max(0, Number(seconds) || 0);
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateStr) => {
    try {
      return new Date(dateStr).toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const handleClick = () => {
    navigate(`/release/${history.id_anime}`, {
      state: {
        anime: {
          id: history.id_anime,
          russian: history.russia_name,
          poster: history.poster,
        },
      },
    });
  };

  // прогресс просмотра (текущее / всего)
  const progressPercent = useMemo(() => {
    const current = Number(history.first_time) || 0;
    const total = Number(history.last_time) || 0;
    if (total <= 0) return 0;
    const p = (current / total) * 100;
    return Math.max(0, Math.min(100, p));
  }, [history.first_time, history.last_time]);

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;

    img.crossOrigin = 'anonymous';

    const onLoad = () => {
      try {
        const color = getAverageColorFromImage(img);
        setAvgColor(color || '#1f1f1ff5');
      } catch {
        // ignore
      }
    };

    if (img.complete) onLoad();
    else img.addEventListener('load', onLoad);

    return () => img.removeEventListener('load', onLoad);
  }, [history.poster]);

  return (
    <div
      className="historyItem"
      onClick={handleClick}
      role="button"
      tabIndex={0}
      aria-label={`Продолжить просмотр: ${history.russia_name}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleClick();
      }}
      style={{
        '--card-bg': avgColor,
        '--progress': `${progressPercent}%`,
      }}
    >
      <div className="historyItem__poster">
        <img
          ref={imgRef}
          src={history.poster || '/src/assets/default.png'}
          alt={history.russia_name}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = '/src/assets/default.png';
          }}
        />
      </div>

      <div className="historyItem__content">
        <div className="historyItem__title" title={history.russia_name}>
          {history.russia_name}
        </div>

        <div className="historyItem__meta">
          <span className="historyItem__episode">Эпизод {history.episode}</span>
          <span className="historyItem__translation">{history.translation}</span>
        </div>
      </div>

      <div className="historyItem__time">
        <span className="historyItem__timeCurrent">{formatWatchedTime(history.first_time)}</span>
        <span className="historyItem__timeSep"> / </span>
        <span className="historyItem__timeTotal">{formatWatchedTime(history.last_time)}</span>
      </div>

      {/* если хочешь дату как на старом варианте — раскомментируй */}
      {/* <div className="historyItem__date">{formatDate(history.updated_at)}</div> */}
    </div>
  );
}