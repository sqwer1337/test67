import React from 'react';
import { useLocation, useParams } from 'react-router-dom';
import AnimePlayer from '../../components/AnimePlayer/AnimePlayer';
import "./Player.css";

export default function PlayerPage() {
  const { animeId, episodeNumber } = useParams();
  const location = useLocation();
  const { episode = {}, animeTitle = "" } = location.state || {};

  return (
    <div className="player-page">
      <div className="player-wrapper">
        <AnimePlayer
          poster={episode.preview}
          poster_vertical={location.state?.poster_vertical || ''} // ← добавлено, берём из state
          title={animeTitle}
          episodeName={episode.name}
          onError={(error) => console.error('Player error:', error)}
        />
      </div>
    </div>
  );
}