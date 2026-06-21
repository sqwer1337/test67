import React from 'react';
import './AnimeKodik.css';

export default function AnimeKodik({ alternativePlayer, title, episodeName, preview }) {
  if (!alternativePlayer) {
    return <div className="anime-kodik-error">Ссылка на альтернативный плеер недоступна.</div>;
  }

  const safeUrl = `https:${alternativePlayer.replace(/^https?:\/\//, '')}`;

  return (
    <div className="anime-kodik-iframe-container">
      <iframe
        src={safeUrl}
        title={`${title} - ${episodeName}`}
        allowFullScreen
        allow="autoplay"
        frameBorder="0"
        className="anime-kodik-iframe"
      ></iframe>
    </div>
  );
}
