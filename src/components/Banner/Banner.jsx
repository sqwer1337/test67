import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Banner.css";

const API_URL = "https://api.anitape.fun/db/anime/spashl";

function clampText(text, maxLen) {
  const t = (text || "").trim();
  if (!t) return "";
  if (t.length <= maxLen) return t;
  return t.slice(0, maxLen).trimEnd() + "…";
}

export default function Banner() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // "bg" -> "video" -> "bg" (и стоп)
  const [mode, setMode] = useState("bg");
  const [hasPlayed, setHasPlayed] = useState(false);

  // звук по умолчанию выключен
  const [soundOn, setSoundOn] = useState(false);

  const videoRef = useRef(null);
  const timersRef = useRef({ startTimer: null, volTimer: null });

  // ------- load API -------
  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        setLoading(true);
        const res = await fetch(API_URL, { method: "GET" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (!alive) return;
        setData(json);
      } catch (e) {
        if (!alive) return;
        setData(null);
      } finally {
        if (!alive) return;
        setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  // ------- derived -------
  const bgImg = useMemo(() => {
    if (!data) return "";
    return (data.fone && String(data.fone).trim()) || (data.posterurl && String(data.posterurl).trim()) || "";
  }, [data]);

  const titleImg = useMemo(() => {
    if (!data) return "";
    return data.titleurl ? String(data.titleurl).trim() : "";
  }, [data]);

  const trailerUrl = useMemo(() => {
    if (!data) return "";
    return data.trailerurl ? String(data.trailerurl).trim() : "";
  }, [data]);

  const description = useMemo(() => {
    if (!data) return "";
    return clampText(data.description || "Описание недоступно.", 170);
  }, [data]);

  const onOpen = () => {
    if (!data || !data.id_anime) return;
    navigate(`/release/${data.id_anime}`);
  };

  // ------- helpers -------
  const clearTimers = () => {
    const t = timersRef.current;
    if (t.startTimer) {
      clearTimeout(t.startTimer);
      t.startTimer = null;
    }
    if (t.volTimer) {
      clearInterval(t.volTimer);
      t.volTimer = null;
    }
  };

  const stopVideoSound = () => {
    const v = videoRef.current;
    clearInterval(timersRef.current.volTimer);
    timersRef.current.volTimer = null;
    if (v) {
      v.volume = 0;
      v.muted = true;
    }
    setSoundOn(false);
  };

  const rampVolumeTo = (videoEl, target, durationMs) => {
    clearInterval(timersRef.current.volTimer);

    const steps = 90;
    const interval = Math.max(50, Math.floor(durationMs / steps));
    const start = 0;
    const end = Math.max(0, Math.min(1, target));
    let i = 0;

    videoEl.muted = false;
    videoEl.volume = start;

    timersRef.current.volTimer = setInterval(() => {
      i += 1;
      const k = i / steps;
      const vol = start + (end - start) * k;
      videoEl.volume = Math.max(0, Math.min(1, vol));

      if (i >= steps) {
        clearInterval(timersRef.current.volTimer);
        timersRef.current.volTimer = null;
        videoEl.volume = end;
      }
    }, interval);
  };

  // ------- сценарий (БЕЗ soundOn в deps): фон 7 сек -> видео -> фон (конец) -------
  useEffect(() => {
    clearTimers();

    if (!data || !trailerUrl) {
      setMode("bg");
      setHasPlayed(true);
      return () => clearTimers();
    }

    if (mode === "bg" && !hasPlayed) {
      timersRef.current.startTimer = setTimeout(() => {
        setMode("video");
      }, 7000);
    }

    if (mode === "video") {
      const v = videoRef.current;
      if (v) {
        // ВАЖНО: не трогаем currentTime здесь при смене звука
        // Запускаем только один раз при входе в video
        v.muted = true;
        v.volume = 0;

        const p = v.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    }

    return () => clearTimers();
  }, [data, trailerUrl, mode, hasPlayed]);

  // если поменялся trailerUrl — новый баннер можно проиграть один раз
  useEffect(() => {
    setMode("bg");
    setHasPlayed(false);
    stopVideoSound();
  }, [trailerUrl]);

  // ------- отдельный эффект: применяем звук БЕЗ перезапуска видео -------
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (mode !== "video") return;

    if (!soundOn) {
      clearInterval(timersRef.current.volTimer);
      timersRef.current.volTimer = null;
      v.volume = 0;
      v.muted = true;
      return;
    }

    // включаем плавно
    v.muted = false;
    v.volume = 0;
    rampVolumeTo(v, 0.8, 9000);
    // eslint deps не нужны
  }, [soundOn, mode]);

  // ------- sound toggle -------
  const toggleSound = () => {
    if (!videoRef.current) return;
    setSoundOn((prev) => !prev);
  };

  // ------- когда видео закончилось: фон и конец -------
  const onVideoEnded = () => {
    setHasPlayed(true);
    setMode("bg");
    stopVideoSound();
  };

  return (
    <section className="ap-banner" aria-label="Баннер">
      {/* фон */}
      {bgImg ? (
        <img
          className={`ap-banner__bg ${mode === "video" ? "is-hidden" : ""}`}
          src={bgImg}
          alt=""
          draggable="false"
        />
      ) : (
        <div className="ap-banner__bg ap-banner__bg--fallback" />
      )}

      {/* видео поверх */}
      {trailerUrl ? (
        <video
          ref={videoRef}
          className={`ap-banner__video ${mode === "video" ? "is-visible" : ""}`}
          src={trailerUrl}
          playsInline
          preload="auto"
          muted
          onEnded={onVideoEnded}
        />
      ) : null}

      <div className="ap-banner__shade" />
      <div className="ap-banner__vignette" />

      {/* кнопка звука только во время видео */}
      {mode === "video" && (
        <button
          className="ap-banner__sound"
          type="button"
          onClick={toggleSound}
          disabled={!trailerUrl || loading}
          aria-label={soundOn ? "Выключить звук" : "Включить звук"}
          title={soundOn ? "Звук: ВКЛ" : "Звук: ВЫКЛ"}
        >
          {soundOn ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 10v4h3l4 3V7L7 10H4Z" fill="currentColor" />
              <path d="M16 9c1.333 1.333 1.333 4.667 0 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M19 6c3 3 3 9 0 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 10v4h3l4 3V7L7 10H4Z" fill="currentColor" />
              <path d="M16 9l5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )}
        </button>
      )}

      <div className="ap-banner__content">
        <div className="ap-banner__left">
          <div className="ap-banner__titleWrap">
            {loading ? (
              <div className="ap-banner__titleSkeleton" />
            ) : titleImg ? (
              <img className="ap-banner__titleImg" src={titleImg} alt="Заголовок" draggable="false" />
            ) : (
              <></>
            )}
          </div>

          <div className="ap-banner__desc">{loading ? "" : description}</div>
        </div>

        <div className="ap-banner__right">
          <button
            className="ap-banner__play"
            onClick={onOpen}
            disabled={loading || !data || !data.id_anime}
            aria-label="Открыть"
            type="button"
          >
            <svg xmlns="http://www.w3.org/2000/svg" height="18px" viewBox="0 -960 960 960" width="18px" fill="#FFFFFF">
              <path d="M508.5-291.5Q520-303 520-320t-11.5-28.5Q497-360 480-360t-28.5 11.5Q440-337 440-320t11.5 28.5Q463-280 480-280t28.5-11.5ZM440-440h80v-240h-80v240Zm40 360q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}