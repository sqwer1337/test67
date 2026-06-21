import React, { useEffect, useState } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import Anime from '../../components/Anime/Anime';
import axios from 'axios';
import "./Release.css"
import Error from '../../components/Error/Error';

export default function Release() {
  const { id } = useParams();
  const { state } = useLocation();
  const [anime, setAnime] = useState(state?.anime || null);
  const [loading, setLoading] = useState(!state?.anime);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchAnime = async () => {
      try {
        const response = await axios.get(`https://api.anitape.fun/db/anime/${id}`);
        setAnime(response.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchAnime();
  }, [id]);

  if (loading) return (
    <div className="kp-loader">
      <div className="kp-loader-circle"></div>
    </div>
  );
  if (error) return <Error />;
  if (!anime) return <div>Аниме не найдено</div>;

  return (
    <div className='Release'>
        <Anime anime={anime} />
    </div>
  );
}