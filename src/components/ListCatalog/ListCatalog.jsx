import React, { useEffect, useState, useRef } from 'react'
import Item from '../Item/Item'
import HistoryItem from '../HistoryItem/HistoryItem'
import './ListCatalog.css'
import axios from 'axios'

export default function ListCatalog() {
  const [ongoing, setOngoing] = useState([])
  const [quality, setQuality] = useState([])
  const [movies, setMovies] = useState([])
  const [history, setHistory] = useState([])
  const [visibleCount, setVisibleCount] = useState(9)
  const [loading, setLoading] = useState(true)
  const containerRef = useRef(null)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      const token = localStorage.getItem('token')

      try {
        const requests = [
          axios.get('https://api.anitape.fun/db/anime/ongoing'),
          axios.get('https://api.anitape.fun/db/anime/filter?quality=4k'),
          axios.get('https://api.anitape.fun/db/anime/movies'),
        ]

        if (token) {
          requests.push(
            axios.get('https://api.anitape.fun/api/user/watch-history', {
              headers: { Authorization: `Bearer ${token}` }
            })
          )
        }

        const responses = await Promise.all(requests)
        const [ongoingRes, qualityRes, moviesRes, historyRes] = responses

        const sortByReleased = (a, b) =>
          new Date(b.released || 0) - new Date(a.released || 0)

        setOngoing([...ongoingRes.data].sort(sortByReleased))
        setQuality([...qualityRes.data].sort(sortByReleased))
        setMovies([...moviesRes.data].sort(sortByReleased))

        if (historyRes) {
          setHistory(historyRes.data || [])
        }
      } catch (err) {
        console.error('Ошибка загрузки каталога или истории:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  useEffect(() => {
    const updateVisibleCount = () => {
      if (!containerRef.current) return
      const containerWidth = containerRef.current.offsetWidth
      const cardMinWidth = 280
      const columns = Math.floor(containerWidth / cardMinWidth)
      setVisibleCount(columns * 3)
    }

    updateVisibleCount()
    window.addEventListener('resize', updateVisibleCount)
    return () => window.removeEventListener('resize', updateVisibleCount)
  }, [])

  const Loader = () => (
    <div className="ListCatalog-loading">
      <div className="kp-loader">
        <div className="kp-loader-circle"></div>
      </div>
    </div>
  )

  return (
    <div className="ListCatalog">
      {loading ? (
        <Loader />
      ) : (
        <>
          {history.length > 0 && (
            <>
              <span className="ListCatalog_header">
                Продолжить просмотр
              </span>

              <div className="ListCatalog_grid_history">
                {history.slice(0, visibleCount).map((item) => (
                  <HistoryItem key={item.id} history={item} />
                ))}
              </div>
            </>
          )}

          <span className="ListCatalog_header">
            Сейчас выходит
          </span>
          <div className="ListCatalog_grid" ref={containerRef}>
            {ongoing.slice(0, visibleCount).map(anime => (
              <div className="ListCatalog_item" key={anime.id}>
                <Item anime={anime} />
              </div>
            ))}
          </div>

          <span className="ListCatalog_header">
            Высокое качество
          </span>
          <div className="ListCatalog_grid" ref={containerRef}>
            {quality.slice(0, visibleCount).map(anime => (
              <div className="ListCatalog_item" key={anime.id}>
                <Item anime={anime} />
              </div>
            ))}
          </div>

          <span className="ListCatalog_header">
            Фильмы
          </span>
          <div className="ListCatalog_grid">
            {movies.slice(0, visibleCount).map(anime => (
              <div className="ListCatalog_item" key={anime.id}>
                <Item anime={anime} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}