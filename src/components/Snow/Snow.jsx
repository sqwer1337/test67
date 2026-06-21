import React, { useEffect, useState } from 'react';
import './Snow.css';

const Snow = () => {
  const [active, setActive] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  const fetchSetting = async () => {
    try {
      const response = await fetch('https://api.anitape.fun/api/user/settings', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });

      if (response.ok) {
        const settings = await response.json();
        const snowSetting = settings.find(s => s.name === 'snow_enabled');
        setActive(snowSetting?.value === 'true');
      }
    } catch (error) {
      console.error('Ошибка при загрузке настройки снега:', error);
    }
  };

  useEffect(() => {
    fetchSetting();

    const handleStorageChange = () => {
      fetchSetting();
    };

    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  useEffect(() => {
    // Обработчик изменения видимости страницы
    const handleVisibilityChange = () => {
      setIsVisible(!document.hidden);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!active) return;

    const snowContainer = document.createElement("div");
    snowContainer.classList.add("snow-container");
    document.body.appendChild(snowContainer);

    let animationFrameIds = [];
    let intervalId = null;
    let snowflakes = [];

    function createSnowflake() {
      if (!isVisible) return; // Не создаем снежинки, если страница не видна

      const snowflake = document.createElement("div");
      snowflake.innerHTML = "🌿";
      snowflake.classList.add("snowflake");
      snowContainer.appendChild(snowflake);
      snowflakes.push(snowflake);

      let size = Math.random() * 16 + 5;
      snowflake.style.fontSize = `${size}px`;
      
      let startX = Math.random() * window.innerWidth * 1.2 - window.innerWidth * 0.1;
      let startY = Math.random() * -100 - 50;
      snowflake.style.left = `${startX}px`;
      snowflake.style.top = `${startY}px`;

      let endX = startX + (Math.random() * window.innerWidth * 0.5 - window.innerWidth * 0.25);
      let endY = window.innerHeight + 50;
      
      let speed = Math.random() * 0.01 + 1; 
      let deltaX = (endX - startX) / (window.innerHeight / speed);
      
      let rotation = 0;
      let rotationSpeed = Math.random() * 0.10 + 0.05;
      let rotationDirection = 1;
      let rotationCounter = 0;
      let rotationPause = false;
      let pauseCounter = 0;
      
      let windEffect = Math.random() * 0.5 + 0.5;

      function fall() {
        if (!isVisible) return; // Останавливаем анимацию, если страница не видна

        startX += deltaX + windEffect;
        startY += speed;
        
        if (!rotationPause) {
          rotation += rotationSpeed * rotationDirection;
          snowflake.style.transform = `rotate(${rotation}deg)`;
          
          if (Math.abs(rotation) >= 360) {
            rotation = 0;
            rotationCounter++;
            
            if (rotationCounter >= 2) {
              rotationCounter = 0;
              rotationDirection *= -1;
              
              if (Math.random() > 0.7) {
                rotationPause = true;
                pauseCounter = Math.floor(Math.random() * 30 + 20);
              }
            }
          }
        } else {
          pauseCounter--;
          if (pauseCounter <= 0) {
            rotationPause = false;
          }
        }
        
        snowflake.style.left = `${startX}px`;
        snowflake.style.top = `${startY}px`;
        
        if (startY > window.innerHeight + 50) {
          const index = snowflakes.indexOf(snowflake);
          if (index > -1) {
            snowflakes.splice(index, 1);
          }
          snowflake.remove();
        } else {
          const id = requestAnimationFrame(fall);
          animationFrameIds.push(id);
        }
      }
      
      const id = requestAnimationFrame(fall);
      animationFrameIds.push(id);
    }
    
    intervalId = setInterval(createSnowflake, 350);

    // Очистка при размонтировании или изменении видимости
    return () => {
      clearInterval(intervalId);
      animationFrameIds.forEach(id => cancelAnimationFrame(id));
      animationFrameIds = [];
      snowflakes.forEach(flake => flake.remove());
      snowflakes = [];
      snowContainer.remove();
    };
  }, [active, isVisible]);

  return null;
};

export default Snow;