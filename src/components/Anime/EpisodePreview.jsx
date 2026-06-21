// EpisodePreview.jsx
import React, { useState, useEffect } from 'react';
import defaultPreview from '../../assets/preview_default.png'; // путь под себя

export default function EpisodePreview({ episode, episodeScreens }) {
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    const preview = episode.preview;
    const fallback = episodeScreens[String(episode.episode)];

    const img = new Image();
    img.onload = () => setPreviewUrl(preview || fallback);
    img.onerror = () => {
      if (fallback) {
        const fallbackImg = new Image();
        fallbackImg.onload = () => setPreviewUrl(fallback);
        fallbackImg.onerror = () => setPreviewUrl('');
        fallbackImg.src = fallback;
      } else {
        setPreviewUrl('');
      }
    };

    img.src = preview || fallback;
  }, [episode, episodeScreens]);

  return (
    <div
      className="episode_preview"
      style={{
        backgroundImage: `
          ${previewUrl ? `url(${previewUrl}),` : ''}
          url(${defaultPreview})
        `
      }}
      aria-label={`Превью ${episode.episode} эпизода`}
    />
  );
}
