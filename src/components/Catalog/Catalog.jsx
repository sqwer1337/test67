import React, { useEffect, useState } from 'react'
import Item from '../Item/Item'
import './Catalog.css'
import axios from 'axios'

export default function Catalog() {
  const [animes, setAnimes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        const response = await axios.get('https://api.anitape.fun/db/anime')
        console.log("Полученные данные:", response.data)
        // Сортируем аниме по id от большего к меньшему
        const sortedAnimes = response.data.sort((a, b) => b.id - a.id)
        setAnimes(sortedAnimes)
        setLoading(false)
      } catch (error) {
        console.error("Ошибка при получении данных:", error)
        setError("Произошла ошибка при загрузке данных")
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  if (loading) {
    return (
      <div className='Catalog'>
        <div className="kp-loader_welcome">
          <div className="kp-loader-circle"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return <div className='Catalog'>{error}</div>
  }

  return (
    <div className='Catalog'>
      <div className='Catalog_header'>Все аниме</div>
      <div className='Catalog_list'>
        {animes.map(anime => (
          <Item 
            key={anime.id} 
            anime={anime}
          />
        ))}
      </div>
    </div>
  )
}