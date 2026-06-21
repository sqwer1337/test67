import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import "./Item.css";

function formatScore(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  // 8.5 / 8.58 / 8.0
  return n.toFixed(n % 1 === 0 ? 0 : 2).replace(/\.00$/, "");
}

function formatPercent(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const p = Math.round(n);
  if (p <= 0) return null;
  return `${p}%`;
}

export default function Item({ anime }) {
  const navigate = useNavigate();

  const imgSrc = useMemo(() => {
    return anime?.sap || anime?.poster || anime?.image || "/src/assets/default.png";
  }, [anime]);

  // рейтинг на зелёном бейдже (подстрой поля под свой бэк)
  const score = useMemo(() => {
    return (
      formatScore(anime?.score) ||
      formatScore(anime?.rating) ||
      formatScore(anime?.shikimori_score) ||
      null
    );
  }, [anime]);

  // 18+
  const isAdult = useMemo(() => {
    const age =
      anime?.ageRating ??
      anime?.age_rating ??
      anime?.rating_mpaa ??
      anime?.ratingMpaa ??
      anime?.caution; // если у тебя так называется
    if (typeof age === "string") return age.includes("18");
    if (typeof age === "number") return age >= 18;
    return false;
  }, [anime]);

  // 4K (опционально)
  const is4k = useMemo(() => {
    const q = anime?.quality || anime?.resolution || anime?.video_quality;
    if (!q) return false;
    return String(q).toLowerCase().includes("4k");
  }, [anime]);

  // проценты рекомендации (подстрой поля под свой бэк)
  const recommend = useMemo(() => {
    return (
      formatPercent(anime?.recommendPercent) ||
      formatPercent(anime?.recommend_percent) ||
      formatPercent(anime?.recommended) ||
      formatPercent(anime?.recommendation) ||
      null
    );
  }, [anime]);

  const title = anime?.russian || anime?.name || anime?.title || "Без названия";

  const handleClick = () => {
    const id = anime?.id ?? anime?.ids ?? anime?.id_anime;
    if (!id) return;
    navigate(`/release/${id}`, { state: { anime } });
  };

  return (
    <div className="catalogCard" onClick={handleClick} role="button" tabIndex={0}>
      <div className="catalogCard__media">
        <img className="catalogCard__img" src={imgSrc} alt={title} loading="lazy" />

        <div className="catalogCard__badges">
          {is4k && <span className="badge badge--red">4K</span>}
          {score && <span className="badge badge--green">{score}</span>}
          {isAdult && <span className="badge badge--gray">18+</span>}
        </div>
      </div>

      <div className="catalogCard__meta">
        <div className="catalogCard__title" title={title}>
          {title}
        </div>
      </div>
    </div>
  );
}