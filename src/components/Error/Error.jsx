import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './Error.css'

export default function Error() {
  const phrases = [
    'Я вижу мир в отражении — Square',
    'Тени танцуют со мной — Shadowraze',
    'Каждый шаг — это вызов — Square',
    'Ночь укрывает следы — Shadowraze',
    'Пламя внутри не гаснет — Square',
    'В темноте я нахожу свет — Shadowraze',
    'Мир — это лабиринт, и я иду без карты — Square',
    'Мои мысли как дым — Shadowraze',
    'Зеркала лгут, но я знаю правду — Square',
    'Безмолвие говорит громче слов — Shadowraze',
    'Я оставляю следы на песке времени — Square',
    'Ветер шепчет забытые имена — Shadowraze',
    'Стекло разбивается, но я остаюсь целым — Square',
    'Луна — мой единственный свидетель — Shadowraze',
    'Я строю замки из пепла — Square',
    'Тьма — это только начало — Shadowraze',
    'Я иду по лезвию без страха — Square',
    'Звёзды — мои проводники — Shadowraze',
    'В каждом отражении — новая тайна — Square',
    'Я растворяюсь в ритме ночи — Shadowraze',
    'Мой силуэт сливается с горизонтом — Square',
    'Тишина — мой самый громкий крик — Shadowraze',
    'Я рисую пути, которых нет — Square',
    'Время течёт сквозь пальцы, но я ловлю его — Shadowraze'
  ];

  const [randomPhrase, setRandomPhrase] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    const randomIndex = Math.floor(Math.random() * phrases.length)
    setRandomPhrase(phrases[randomIndex])
  }, [])

  const handleGoHome = () => {
    navigate('/welcome')
  }

  return (
    <div>
      <div className='error_block_el'>
        <img className='maskot' src='https://s3.ru1.storage.beget.cloud/bd4dc6fa9409-idealistic-cindy/marin/error.png' alt='maskot' />
        <div className='error_block_el_info'>
          <div className='error_block_el_h1'>Ошибка...</div>
          <span>{randomPhrase}</span>
          <div className='error_block_butt' onClick={handleGoHome}>
            Вернуться на главную
          </div>
        </div>
      </div>
    </div>
  )
}