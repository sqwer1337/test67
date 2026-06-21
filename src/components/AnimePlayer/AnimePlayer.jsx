import React, { useState, useRef, useEffect, useCallback } from "react";
import PropTypes from "prop-types";
import { useLocation, useParams } from 'react-router-dom';
import { useFullscreen } from '../useFullscreen';
import "./AnimePlayer.css";
import AnimeKodik from '../AnimeKodik/AnimeKodik';

const debounce = (func, delay) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => func(...args), delay);
  };
};

const AnimePlayer = ({
  poster: propPoster,
  poster_vertical: propPosterVertical, // ← новый пропс для вертикального постера
  posterlogo: propPosterLogo,
  title,
  episodeName,
  onError,
  onPlay,
  onPause,
  onEnded,
}) => {
  const savedTimeRef = useRef(0);
  const wasPlayingRef = useRef(false);
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const hideControlsTimer = useRef(null);
  const settingsModalRef = useRef(null);
  const settingsButtonRef = useRef(null);
  const pendingSaveRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [activeSetting, setActiveSetting] = useState(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [quality, setQuality] = useState('auto');
  const [subtitles, setSubtitles] = useState('off');

  const location = useLocation();
  const { animeId } = useParams();

  const {
    episode: initialEpisode,
    animeSeason,
    animeList,
    translationName,
    poster: statePoster,
    poster_vertical: statePosterVertical, // ← берём вертикальный постер из state
    posterlogo: statePosterLogo,
    startTime,
    animeTitle,
  } = location.state || {};

  // Эффективные значения постеров
  const effectivePoster = statePoster || propPoster || '';
  const effectivePosterVertical = statePosterVertical || propPosterVertical || '';
  const effectivePosterLogo = statePosterLogo || propPosterLogo || '';

  const [currentEpisode, setCurrentEpisode] = useState(initialEpisode || {});
  const [currentEpisodeName, setCurrentEpisodeName] = useState(
    episodeName || `Эпизод ${initialEpisode?.episode || ''}`
  );

  const currentEp = animeList?.find(ep => ep.episode === currentEpisode?.episode) || {};

  const [videoUrls, setVideoUrls] = useState({});
  const [currentVideoUrl, setCurrentVideoUrl] = useState('');
  const [skipOpening, setSkipOpening] = useState(initialEpisode?.skip_opening || []);

  const [isFullscreen, toggleFullscreen] = useFullscreen(containerRef);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showOpeningButtons, setShowOpeningButtons] = useState(false);
  const [openingSkipTimer, setOpeningSkipTimer] = useState(null);
  const [skipCountdown, setSkipCountdown] = useState(10);
  const [hasShownOpeningPrompt, setHasShownOpeningPrompt] = useState(false);
  const [isVideoLoading, setIsVideoLoading] = useState(true);
  const [shouldShowOpeningMarker, setShouldShowOpeningMarker] = useState(false);

  const [effectiveStartTime, setEffectiveStartTime] = useState(startTime || 0);

  const token = localStorage.getItem('token');

  // Постер для сохранения: может быть превью эпизода или основной горизонтальный
  const getEffectivePosterForSave = useCallback(() => {
    const epPreview = currentEp?.preview;
    if (epPreview && epPreview !== '/static/media/preview_default.3192be6f15917db1a501.png') {
      return epPreview; // ← для poster можно использовать превью эпизода
    }
    return effectivePoster; // ← основной poster аниме
  }, [currentEp?.preview, effectivePoster]);

  // Вертикальный постер: ВСЕГДА основной вертикальный постер аниме (не превью эпизода!)
  const getEffectivePosterVerticalForSave = useCallback(() => {
    return effectivePoster; // ← только основной poster, без всяких превью
  }, [effectivePoster]);

  const saveProgressImmediate = useCallback(async (force = false) => {
    if (!token || !animeId || !videoRef.current) return;

    const ct = Math.round(videoRef.current.currentTime || 0);
    const dur = Math.round(videoRef.current.duration || 0);

    if (!force && ct < 5) return;

    const payload = {
      id_anime: Number(animeId),
      poster: getEffectivePosterForSave(),           // ← может быть превью эпизода
      poster_vertical: getEffectivePosterVerticalForSave(), // ← СТРОГО основной poster
      russia_name: animeTitle || title || currentEpisodeName || '',
      translation: translationName || '',
      episode: currentEpisode?.episode || 1,
      first_time: ct,
      last_time: dur
    };

    pendingSaveRef.current = payload;

    // Для отладки — посмотри в консоли, что реально уходит
    console.log('Сохраняем прогресс:', {
      poster: payload.poster,
      poster_vertical: payload.poster_vertical
    });

    try {
      const response = await fetch('https://api.anitape.fun/api/user/watch-history', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        keepalive: true
      });

      if (!response.ok) {
        console.error('Ошибка сервера:', await response.text());
      }
    } catch (err) {
      console.error('Ошибка сохранения прогресса:', err);
    }
  }, [
    token, animeId, animeTitle, title, currentEpisodeName,
    translationName, currentEpisode?.episode,
    getEffectivePosterForSave,
    getEffectivePosterVerticalForSave
  ]);

  const saveProgressDebounced = useRef(null);

  useEffect(() => {
    saveProgressDebounced.current = debounce(saveProgressImmediate, 8000);
  }, [saveProgressImmediate]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    videoRef.current.paused
      ? videoRef.current.play().catch(() => {})
      : videoRef.current.pause();
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const seekBy = (seconds) => {
    if (!videoRef.current) return;
    const newTime = Math.max(0, Math.min(videoRef.current.duration, videoRef.current.currentTime + seconds));
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (e) => {
    const vol = parseFloat(e.target.value);
    if (videoRef.current) videoRef.current.volume = vol;
    setVolume(vol);
    setIsMuted(vol === 0);
  };

  const handleEpisodeClick = () => setIsModalOpen(true);

  const handleSelectEpisode = (ep) => {
    saveProgressImmediate(true);

    setCurrentEpisode(ep);
    setCurrentEpisodeName(ep.name || `Эпизод ${ep.episode}`);
    setVideoUrls({});
    setCurrentVideoUrl('');
    setQuality('auto');
    setSkipOpening(ep.skips_opening?.length === 2 ? ep.skips_opening : []);
    setDuration(0);
    setCurrentTime(0);
    setEffectiveStartTime(0);

    setIsModalOpen(false);
    setShowOpeningButtons(false);
    setHasShownOpeningPrompt(false);
    setSkipCountdown(10);
    if (openingSkipTimer) clearInterval(openingSkipTimer);
    setIsVideoLoading(true);

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.load();
    }
  };

  const formatTime = (time) => {
    const min = Math.floor(time / 60);
    const sec = Math.floor(time % 60);
    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  const generateTimelineGradient = () => {
    if (!duration) return 'rgba(128,128,128,0.4)';
    const percent = (currentTime / duration) * 100;
    let openingStart = 0;
    let openingEnd = 0;
    if (skipOpening.length === 2) {
      openingStart = (skipOpening[0] / duration) * 100;
      openingEnd = (skipOpening[1] / duration) * 100;
    }
    return `linear-gradient(to right, #ffffff 0%, #ffffff ${percent}%, rgba(255, 255, 255, 0.40) ${percent}%, rgba(255, 255, 255, 0.40) 100%)`;
  };

  const handlePiP = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (videoRef.current) {
        await videoRef.current.requestPictureInPicture();
      }
    } catch {}
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onTimeUpdate = () => {
      const time = video.currentTime;
      setCurrentTime(time);

      if (isPlaying && saveProgressDebounced.current) {
        saveProgressDebounced.current();
      }

      if (skipOpening.length !== 2) return;
      const [start, end] = skipOpening;

      if (time >= start && time < end && !showOpeningButtons && !hasShownOpeningPrompt) {
        setShowOpeningButtons(true);
        setSkipCountdown(10);
        setHasShownOpeningPrompt(true);

        const timer = setInterval(() => {
          setSkipCountdown(c => {
            if (c <= 1) {
              clearInterval(timer);
              video.currentTime = end;
              setShowOpeningButtons(false);
              return 10;
            }
            return c - 1;
          });
        }, 1000);
        setOpeningSkipTimer(timer);
      } else if (time >= end || time < start) {
        setShowOpeningButtons(false);
        if (openingSkipTimer) clearInterval(openingSkipTimer);
        if (time >= end) setHasShownOpeningPrompt(false);
      }
    };

    const onLoadedMetadata = () => {
      setDuration(video.duration || 0);
    };

    const handleVideoPlay = () => {
      setIsPlaying(true);
      onPlay?.();
    };

    const handleVideoPause = () => {
      setIsPlaying(false);
      onPause?.();
      saveProgressImmediate(true);
    };

    const onSeeked = () => {
      saveProgressImmediate(true);
    };

    const onEnded = () => {
      saveProgressImmediate(true);
      onEnded?.();
    };

    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('play', handleVideoPlay);
    video.addEventListener('pause', handleVideoPause);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('ended', onEnded);

    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('play', handleVideoPlay);
      video.removeEventListener('pause', handleVideoPause);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('ended', onEnded);
      saveProgressImmediate(true);
    };
  }, [skipOpening, hasShownOpeningPrompt, openingSkipTimer, onPlay, onPause, onEnded, isPlaying, saveProgressImmediate]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (pendingSaveRef.current && navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify(pendingSaveRef.current)], { type: 'application/json' });
        navigator.sendBeacon('https://api.anitape.fun/api/user/watch-history', blob);
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      saveProgressImmediate(true);
    };
  }, [saveProgressImmediate]);

  useEffect(() => {
    if (!animeId || !translationName || !currentEpisode?.episode) return;

    const fetchLinks = async () => {
      setIsVideoLoading(true);
      try {
        const res = await fetch(
          `https://player.anitape.fun/${animeId}/${encodeURIComponent(translationName)}/${currentEpisode.episode}`
        );
        if (!res.ok) throw new Error('fetch failed');

        const data = await res.json();
        const links = {};
        Object.entries(data.all_links || {}).forEach(([q, info]) => {
          if (info.url) links[q] = info.url;
        });

        setVideoUrls(links);
        setSkipOpening(data.anime_info?.skips_opening || []);
      } catch (err) {
        setVideoUrls({});
      } finally {
        setIsVideoLoading(false);
      }
    };

    fetchLinks();
  }, [animeId, translationName, currentEpisode?.episode]);

  useEffect(() => {
    if (Object.keys(videoUrls).length === 0 || quality !== 'auto') return;

    const sorted = Object.keys(videoUrls)
      .map(q => parseInt(q, 10))
      .filter(q => !isNaN(q))
      .sort((a, b) => b - a);

    if (sorted.length > 0) setQuality(sorted[0].toString());
  }, [videoUrls]);

  useEffect(() => {
    const video = videoRef.current;
    const url = videoUrls[quality];

    if (!video || !url || url === currentVideoUrl) return;

    savedTimeRef.current = video.currentTime;
    wasPlayingRef.current = !video.paused;

    const restore = () => {
      video.currentTime = savedTimeRef.current;
      video.playbackRate = playbackRate;
      if (wasPlayingRef.current) {
        video.play().catch(() => {});
      }
    };

    video.addEventListener('loadedmetadata', restore);
    setCurrentVideoUrl(url);
    video.src = url;

    return () => video.removeEventListener('loadedmetadata', restore);
  }, [quality, videoUrls, currentVideoUrl, playbackRate]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || effectiveStartTime == null || effectiveStartTime <= 0) return;

    let ignore = false;
    let timeSet = false;

    const trySetAndPlay = () => {
      if (ignore || timeSet) return;
      if (video.readyState < 3) return;

      const safeTime = Math.max(0, Math.min(effectiveStartTime, video.duration - 1));

      if (safeTime > 3) {
        video.currentTime = safeTime;
        setCurrentTime(safeTime);
        timeSet = true;
        if (video.paused) {
          video.play().catch(() => {});
        }
      }
    };

    trySetAndPlay();

    video.addEventListener('loadedmetadata', trySetAndPlay);
    video.addEventListener('canplay', trySetAndPlay);
    video.addEventListener('canplaythrough', trySetAndPlay);

    const interval = setInterval(trySetAndPlay, 300);

    return () => {
      ignore = true;
      clearInterval(interval);
      video.removeEventListener('loadedmetadata', trySetAndPlay);
      video.removeEventListener('canplay', trySetAndPlay);
      video.removeEventListener('canplaythrough', trySetAndPlay);
    };
  }, [effectiveStartTime, currentVideoUrl]);

  useEffect(() => {
    setShouldShowOpeningMarker(skipOpening.length === 2 && duration > 0);
  }, [skipOpening, duration]);

  useEffect(() => {
    if (!showSettings) return;

    const handleClickOutside = (e) => {
      if (
        settingsModalRef.current?.contains(e.target) ||
        settingsButtonRef.current?.contains(e.target)
      ) return;
      setShowSettings(false);
      setActiveSetting(null);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showSettings]);

  const showAndAutoHideControls = () => {
    setShowControls(true);
    if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    hideControlsTimer.current = setTimeout(() => {
      if (isPlaying && !showSettings) setShowControls(false);
    }, 3000);
  };

  useEffect(() => {
    if (!containerRef.current) return;

    const handleInteraction = () => showAndAutoHideControls();

    const handleKey = (e) => {
      showAndAutoHideControls();
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-10);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekBy(10);
      }
    };

    containerRef.current.addEventListener('mousemove', handleInteraction);
    containerRef.current.addEventListener('touchstart', handleInteraction);
    document.addEventListener('keydown', handleKey);
    document.addEventListener('click', handleInteraction);

    return () => {
      if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
      containerRef.current?.removeEventListener('mousemove', handleInteraction);
      containerRef.current?.removeEventListener('touchstart', handleInteraction);
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('click', handleInteraction);
    };
  }, [isPlaying, showSettings]);

  useEffect(() => {
    if (!videoRef.current || !animeList) return;

    const onEnded = () => {
      const idx = animeList.findIndex(ep => ep.episode === currentEpisode.episode);
      if (idx >= 0 && idx < animeList.length - 1) {
        handleSelectEpisode(animeList[idx + 1]);
      }
    };

    videoRef.current.addEventListener('ended', onEnded);
    return () => videoRef.current.removeEventListener('ended', onEnded);
  }, [currentEpisode, animeList]);

  const hasDirectLinks = Object.keys(videoUrls).length > 0;
  const shouldUseKodik = !isVideoLoading && !hasDirectLinks && currentEpisode.alternative_player;

  const availableQualities = Object.keys(videoUrls)
    .map(q => parseInt(q, 10))
    .filter(q => !isNaN(q))
    .sort((a, b) => b - a);

  if (isVideoLoading) {
    return (
      <div ref={containerRef} className="anime-player">
        <div className="kp-loader_player">
          <div className="kp-loader-player-circle"></div>
        </div>
      </div>
    );
  }

  if (shouldUseKodik) {
    return (
      <div ref={containerRef} className="anime-player">
        <AnimeKodik
          alternativePlayer={currentEpisode.alternative_player}
          title={animeTitle || title}
          episodeName={currentEpisodeName}
          preview={effectivePosterVertical || effectivePoster} // можно использовать вертикальный как превью
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`anime-player ${isFullscreen ? 'fullscreen' : ''} ${showControls ? 'visible' : 'hidden'}`}
    >
      <video
        ref={videoRef}
        className="anime-player__video"
        src={currentVideoUrl}
        onClick={togglePlay}
        preload="metadata"
        crossOrigin="anonymous"
        autoPlay
        controls={false}
        playsInline
      />

      {!isVideoLoading && (
        <div className="anime-player__center-buttons">
          <div onClick={() => seekBy(-10)} className="anime-player__button" style={{width: "45px", height: "45px"}}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#ffffff"><path d="M480-80q-75 0-140.5-28.5t-114-77q-48.5-48.5-77-114T120-440h80q0 117 81.5 198.5T480-160q117 0 198.5-81.5T760-440q0-117-81.5-198.5T480-720h-6l62 62-56 58-160-160 160-160 56 58-62 62h6q75 0 140.5 28.5t114 77q48.5 48.5 77 114T840-440q0 75-28.5 140.5t-77 114q-48.5 48.5-114 77T480-80ZM360-320v-180h-60v-60h120v240h-60Zm140 0q-17 0-28.5-11.5T460-360v-160q0-17 11.5-28.5T500-560h80q17 0 28.5 11.5T620-520v160q0 17-11.5 28.5T580-320h-80Zm20-60h40v-120h-40v120Z"/></svg>
          </div>
          <div onClick={togglePlay} className="anime-player__button">
            {isPlaying ? (
              <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#ffffff"><path d="M520-200v-560h240v560H520Zm-320 0v-560h240v560H200Zm400-80h80v-400h-80v400Zm-320 0h80v-400h-80v400Zm0-400v400-400Zm320 0v400-400Z"/></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#ffffff"><path d="M320-200v-560l440 280-440 280Zm80-280Zm0 134 210-134-210-134v268Z"/></svg>
            )}
          </div>
          <div onClick={() => seekBy(10)} className="anime-player__button" style={{width: "45px", height: "45px"}}>
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#ffffff"><path d="M360-320v-180h-60v-60h120v240h-60Zm140 0q-17 0-28.5-11.5T460-360v-160q0-17 11.5-28.5T500-560h80q17 0 28.5 11.5T620-520v160q0 17-11.5 28.5T580-320h-80Zm20-60h40v-120h-40v120ZM480-80q-75 0-140.5-28.5t-114-77q-48.5-48.5-77-114T120-440q0-75 28.5-140.5t77-114q48.5-48.5 114-77T480-800h6l-62-62 56-58 160 160-160 160-56-58 62-62h-6q-117 0-198.5 81.5T200-440q0 117 81.5 198.5T480-160q117 0 198.5-81.5T760-440h80q0 75-28.5 140.5t-77 114q-48.5 48.5-114 77T480-80Z"/></svg>
          </div>
        </div>
      )}

      {showOpeningButtons && (
        <div className="skip-opening-controls">
          <div
            className="skips_module_button"
            onClick={() => {
              setShowOpeningButtons(false);
              if (openingSkipTimer) clearInterval(openingSkipTimer);
              setSkipCountdown(10);
            }}
          >
            Смотреть опенинг
          </div>
          <div
            className="skips_module_button skip-button-with-progress"
            onClick={() => {
              if (videoRef.current) {
                videoRef.current.currentTime = skipOpening[1];
                setCurrentTime(skipOpening[1]);
              }
              setShowOpeningButtons(false);
              if (openingSkipTimer) clearInterval(openingSkipTimer);
              setOpeningSkipTimer(null);
              setSkipCountdown(10);
            }}
          >
            <span className="skip-button-text">Пропустить</span>
            <div className="skip-progress-bar" />
          </div>
        </div>
      )}

      {showSettings && (
        <div ref={settingsModalRef} className="anime-player__settings-modal">
          {!activeSetting ? (
            <div className="settings-list">
              <div className="settings_list_btn" onClick={() => setActiveSetting('speed')}>
                <span>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path fillRule="evenodd" clipRule="evenodd" d="M7.71867 3.51733C6.27696 4.24729 5.04421 5.33139 4.136 6.668L6.21067 7.88867C6.86878 6.96353 7.7382 6.20884 8.74667 5.68733L7.71867 3.51733ZM2.5 12C2.5 11.1447 2.61334 10.3153 2.82534 9.52667L5.092 10.352C4.964 10.892 4.89956 11.4451 4.9 12C4.9 12.5353 4.95934 13.0573 5.072 13.5593L2.802 14.3847C2.60095 13.6057 2.49947 12.8045 2.5 12ZM4.08934 17.2627L6.16267 16.0427C6.81802 16.9872 7.69194 17.7593 8.71 18.2933L7.682 20.464C6.23067 19.7213 4.9938 18.6191 4.08934 17.2627ZM10.8753 21.434C11.244 21.4773 11.6193 21.5 12 21.5C17.2467 21.5 21.5 17.2467 21.5 12C21.5 6.75333 17.2467 2.5 12 2.5C11.6253 2.5 11.256 2.52133 10.8933 2.564L11.344 4.93C11.56 4.91 11.7787 4.9 12 4.9C15.9213 4.9 19.1 8.07867 19.1 12C19.1 15.9213 15.9213 19.1 12 19.1C11.7727 19.1 11.548 19.0893 11.326 19.0687L10.8753 21.434ZM9.5 16L16 12L9.5 8V16Z" fill="white"/>
                  </svg>
                  Скорость
                </span>
                <span>
                  {{0.5:'0.5x',0.75:'0.75x',1:'Обычная',1.25:'1.25x',1.5:'1.5x',2:'2x'}[playbackRate]}
                </span>
              </div>

              <div className="settings_list_btn" onClick={() => setActiveSetting('quality')}>
                <span>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path fill="#fff" d="m20.788 5.276 1.427 2.483v.001a1.403 1.403 0 0 1-.365 1.81l-1.858 1.412.002 2.038 1.854 1.41a1.402 1.402 0 0 1 .365 1.814l-1.425 2.479a1.402 1.402 0 0 1-1.755.593l-2.192-.92-1.72.982-.304 2.398A1.404 1.404 0 0 1 13.427 23h-2.853a1.404 1.404 0 0 1-1.39-1.224l-.308-2.421-1.69-.97-2.22.93a1.398 1.398 0 0 1-1.754-.592l-1.427-2.482a1.402 1.402 0 0 1 .365-1.81l1.86-1.413-.004-2.038-1.855-1.41a1.403 1.403 0 0 1-.364-1.814l1.426-2.479a1.4 1.4 0 0 1 1.756-.593l2.191.92 1.72-.982.303-2.398A1.403 1.403 0 0 1 10.573 1h2.853a1.403 1.403 0 0 1 1.39 1.223l.307 2.422 1.69.97 2.22-.93a1.399 1.399 0 0 1 1.755.591zm-2.792 8.739-.007-4.023 2.23-1.694-.9-1.565-2.642 1.109-3.412-1.956L12.898 3h-1.796l-.364 2.864L7.294 7.83 4.682 6.733l-.9 1.565 2.222 1.69.007 4.02-2.229 1.694.9 1.565 2.641-1.109 3.412 1.956.367 2.886h1.796l-.364-2.864 3.443-1.966 2.613 1.097.9-1.565-2.222-1.687zM9.172 9.172a4 4 0 1 1 5.656 5.656 4 4 0 0 1-5.656-5.656zm1.414 4.242a2 2 0 1 0 2.828-2.828 2 2 0 0 0-2.828 2.828z" fillRule="evenodd" clipRule="evenodd"/></svg>
                  Качество
                </span>
                <span className="quality-display">
                  <div className="quality-value">{quality === '2160' ? '2160' : quality === '1080' ? '1080' : quality}</div>
                  <div className="quality-name">{quality === '2160' ? '4K' : quality === '1080' ? 'FHD' : quality === '720' ? 'HD' : ''}</div>
                </span>
              </div>

              <div className="settings_list_btn" onClick={() => setActiveSetting('subtitles')}>
                <span>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path fillRule="evenodd" clipRule="evenodd" d="M22 5.07659H2V18.9233H22V5.07659ZM5.07667 9.69193H8.92333V11.9999H5.07667V9.69193ZM15.0767 14.3073H18.9233V16.6153H15.0767V14.3073ZM18.9233 9.69193H11.2307V11.9999H18.9233V9.69193ZM5.07667 14.3073H12.7693V16.6153H5.07667V14.3073Z" fill="white"/>
                  </svg>
                  Субтитры
                </span>
                <span>{subtitles === 'off' ? 'Отключены' : subtitles.toUpperCase()}</span>
              </div>
            </div>
          ) : (
            <div className="settings-detail">
              <div className="back-btn" onClick={() => setActiveSetting(null)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path fillRule="evenodd" clipRule="evenodd" d="M8.74001 11.9828L16.8307 4.23145L15.1707 2.49878L6.17068 11.1221L5.26001 11.9941L6.17601 12.8608L15.176 21.3708L16.8253 19.6268L8.74001 11.9828Z" fill="white"/>
                </svg>
                <span>Назад</span>
              </div>

              {activeSetting === 'quality' && (
                <div className="settings-options">
                  {availableQualities.map((q) => (
                    <div
                      key={q}
                      className={`settings_list_quality_btn ${q.toString() === quality ? 'active' : ''}`}
                      onClick={() => setQuality(q.toString())}
                    >
                      <span className="quality-value">{q === 2160 ? '2160' : q === 1080 ? '1080' : `${q}`}</span>
                      <span className="quality-name">
                        {q === 2160 ? '4K' : q === 1080 ? 'FHD' : q === 1604 ? 'QHD' : q === 720 ? 'HD' : q === 480 ? 'SD' : q === 360 ? 'SD' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeSetting === 'subtitles' && (
                <div className="settings-options">
                  {['off', 'ru', 'en'].map((lang) => (
                    <div
                      key={lang}
                      className={`settings_list_subtitles_btn ${subtitles === lang ? 'active' : ''}`}
                      onClick={() => setSubtitles(lang)}
                    >
                      {lang === 'off' ? 'Отключены' : lang.toUpperCase()}
                    </div>
                  ))}
                </div>
              )}

              {activeSetting === 'speed' && (
                <div className="settings-options">
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                    <div
                      key={rate}
                      className={`settings_list_speed_btn ${playbackRate === rate ? 'active' : ''}`}
                      onClick={() => {
                        if (videoRef.current) videoRef.current.playbackRate = rate;
                        setPlaybackRate(rate);
                      }}
                    >
                      {rate === 1 ? 'Обычная' : `${rate}x`}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-content_top">
              {animeSeason} сезон, {animeList?.length || 0} эпизодов
            </div>
            <div className="modal-episode-list">
              {animeList?.map(ep => (
                <div
                  key={ep.episode}
                  className="episode-card"
                  onClick={() => handleSelectEpisode(ep)}
                >
                  <img
                    src={ep.preview && ep.preview !== '/static/media/preview_default.3192be6f15917db1a501.png' 
                      ? ep.preview 
                      : effectivePosterVertical || effectivePoster} // ← используем вертикальный как запасной
                    alt={`Эпизод ${ep.episode}`}
                  />
                  <div className="episode-info">
                    <p><strong>{ep.episode} эпизод</strong></p>
                    <div className="qualities">
                      {Object.keys(ep.url || {})
                        .sort((a, b) => parseInt(b) - parseInt(a))
                        .map(q => (
                          <span key={q} className={`quality-chip ${q === '2160' ? 'quality-4k' : ''}`}>
                            {q === '2160' ? '4K' : q}
                          </span>
                        ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="anime-player__controls">
        <div className="top_row_info">
          <div className="top_row_episode_info">
            {(animeTitle || title) && <span>{animeTitle || title}</span>}
            {currentEpisode?.episode && <span>{currentEpisodeName}</span>}
          </div>
        </div>

        <div className="anime-player__bottom-bar" style={{ position: 'relative' }}>
          {shouldShowOpeningMarker && (
            <div
              className="anime-player__opening-marker"
              title="Опенинг"
              style={{
                left: `${(skipOpening[0] / duration) * 100}%`,
                width: `${((skipOpening[1] - skipOpening[0]) / duration) * 100}%`,
              }}
            />
          )}
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={e => {
              const time = Number(e.target.value);
              setCurrentTime(time);
              if (videoRef.current) videoRef.current.currentTime = time;
            }}
            onMouseUp={e => {
              if (videoRef.current) videoRef.current.currentTime = Number(e.target.value);
            }}
            onTouchEnd={e => {
              if (videoRef.current) videoRef.current.currentTime = Number(e.target.value);
            }}
            className="anime-player__progress"
            style={{ background: generateTimelineGradient() }}
          />
        </div>

        <div className="anime-player__right-controls">
          <div className="anime-player__right-controls_el">
            <div className="cont_el_episode" onClick={handleEpisodeClick}>
              <div className="cont_el_episode_el">
                <p style={{ fontWeight: "800" }}>Все сезоны и эпизоды</p>
                <p>{animeSeason} сезон, {currentEpisode?.episode || '?'} эпизод</p>
              </div>
              <img
                src={effectivePosterVertical || getEffectivePosterForSave()}
                alt={`Эпизод ${currentEpisode?.episode || ''}`}
              />
            </div>
          </div>

          <div className="anime-player__right-controls_el">
            <div className="cont_el_hover_time">
              <div className="videoplayer_controls_item">
                <span className="_time_current">{formatTime(currentTime)}</span>
                <span className="_time_duration"> / {formatTime(duration)}</span>
              </div>
            </div>

            <div className="cont_el_hover_volume">
              <div className="cont_el_volum">
                <div onClick={toggleMute} className="anime-player__button__volum">
                  {isMuted || volume === 0 ? (
                    <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="m616-320-56-56 104-104-104-104 56-56 104 104 104-104 56 56-104 104 104 104-56 56-104-104-104 104Zm-496-40v-240h160l200-200v640L280-360H120Zm280-246-86 86H200v80h114l86 86v-252ZM300-480Z"/></svg>
                  ) : volume > 0.5 ? (
                    <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M560-131v-82q90-26 145-100t55-168q0-94-55-168T560-749v-82q124 28 202 125.5T840-481q0 127-78 224.5T560-131ZM120-360v-240h160l200-200v640L280-360H120Zm440 40v-322q47 22 73.5 66t26.5 96q0 51-26.5 94.5T560-320ZM400-606l-86 86H200v80h114l86 86v-252ZM300-480Z"/></svg>
                  ) : (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 15V9H7L12 4V20L7 15H3ZM14 16V7.95C14.7833 8.31667 15.3958 8.86667 15.8375 9.6C16.2792 10.3333 16.5 11.1333 16.5 12C16.5 12.85 16.2792 13.6375 15.8375 14.3625C15.3958 15.0875 14.7833 15.6333 14 16ZM10 8.85L7.85 11H5V13H7.85L10 15.15V8.85Z" fill="white"/></svg>
                  )}
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="anime-player__volume"
                  style={{ '--volume-percent': `${(isMuted ? 0 : volume) * 100}%` }}
                />
              </div>
            </div>

            <div className="cont_el_hover">
              <div ref={settingsButtonRef} className="cont_el_setting" onClick={() => {
                setShowSettings(p => !p);
                if (!showSettings) setActiveSetting(null);
              }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path fill="#fff" fillRule="evenodd" clipRule="evenodd" d="m20.788 5.276 1.427 2.483v.001a1.403 1.403 0 0 1-.365 1.81l-1.858 1.412.002 2.038 1.854 1.41a1.402 1.402 0 0 1 .365 1.814l-1.425 2.479a1.402 1.402 0 0 1-1.755.593l-2.192-.92-1.72.982-.304 2.398A1.404 1.404 0 0 1 13.427 23h-2.853a1.404 1.404 0 0 1-1.39-1.224l-.308-2.421-1.69-.97-2.22.93a1.398 1.398 0 0 1-1.754-.592l-1.427-2.482a1.402 1.402 0 0 1 .365-1.81l1.86-1.413-.004-2.038-1.855-1.41a1.403 1.403 0 0 1-.364-1.814l1.426-2.479a1.4 1.4 0 0 1 1.756-.593l2.191.92 1.72-.982.303-2.398A1.403 1.403 0 0 1 10.573 1h2.853a1.403 1.403 0 0 1 1.39 1.223l.307 2.422 1.69.97 2.22-.93a1.399 1.399 0 0 1 1.755.591zm-2.792 8.739-.007-4.023 2.23-1.694-.9-1.565-2.642 1.109-3.412-1.956L12.898 3h-1.796l-.364 2.864L7.294 7.83 4.682 6.733l-.9 1.565 2.222 1.69.007 4.02-2.229 1.694.9 1.565 2.641-1.109 3.412 1.956.367 2.886h1.796l-.364-2.864 3.443-1.966 2.613 1.097.9-1.565-2.222-1.687zM9.172 9.172a4 4 0 1 1 5.656 5.656 4 4 0 0 1-5.656-5.656zm1.414 4.242a2 2 0 1 0 2.828-2.828 2 2 0 0 0-2.828 2.828z"/>
                </svg>
                <span className="settings_button_quality_text">
                  {quality === '2160' ? '4K' : quality === '1080' ? 'FHD' : quality === '1604' ? 'QHD' : quality === '720' ? 'HD' : quality === '480' ? 'SD' : quality === '360' ? 'SD' : `${quality}p`}
                </span>
              </div>
            </div>

            <div className="cont_el_hover">
              <div className="cont_el_mini_player" onClick={handlePiP}>
                <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h640q33 0 56.5 23.5T880-720v480q0 33-23.5 56.5T800-160H160Zm0-80h640v-480H160v480Zm0 0v-480 480Zm280-40h320v-240H440v240Zm80-80v-80h160v80H520Z"/></svg>
              </div>
            </div>

            <div className="cont_el_hover">
              <div onClick={toggleFullscreen} className="cont_el_fullscreen">
                {isFullscreen ? (
                  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M240-120v-120H120v-80h200v200h-80Zm400 0v-200h200v80H720v120h-80ZM120-640v-80h120v-120h80v200H120Zm520 0v-200h80v120h120v80H640Z"/></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="#FFFFFF"><path d="M120-120v-200h80v120h120v80H120Zm520 0v-80h120v-120h80v200H640ZM120-640v-200h200v80H200v120h-80Zm640 0v-120H640v-80h200v200h-80Z"/></svg>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {effectivePosterLogo && (
        <div className="anime-player__episode-info">
          <div className="header_logo_fade"></div>
          <img className="header_logo_img" src={effectivePosterLogo} alt="Anime logo" />
        </div>
      )}
    </div>
  );
};

AnimePlayer.propTypes = {
  poster: PropTypes.string,
  poster_vertical: PropTypes.string,     // ← добавлено в PropTypes
  posterlogo: PropTypes.string,
  title: PropTypes.string,
  episodeName: PropTypes.string,
  onError: PropTypes.func,
  onPlay: PropTypes.func,
  onPause: PropTypes.func,
  onEnded: PropTypes.func,
};

export default AnimePlayer;