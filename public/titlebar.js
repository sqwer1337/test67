const { Titlebar, Color } = require('custom-electron-titlebar');
const { getCurrentWindow } = require('@electron/remote');

window.addEventListener('DOMContentLoaded', () => {
  window.electronAPI.onWindowReady(() => {
    // Создаем кастомный titlebar
    const titlebar = new Titlebar({
      backgroundColor: Color.fromHex('#1a1a1a'),
      icon: './src/assets/icon.ico',
      menu: null,
      titleHorizontalAlignment: 'left',
      maximizable: false
    });

    // Удаляем стандартные элементы
    titlebar.updateTitle(' ');
    titlebar.updateIcon(' ');

    // Получаем текущее окно
    const currentWindow = getCurrentWindow();

    // Ждем появления оригинального titlebar
    const waitForOriginalTitlebar = setInterval(() => {
      const originalTitlebar = document.getElementById('titlebar');
      if (originalTitlebar && originalTitlebar.children.length > 0) {
        clearInterval(waitForOriginalTitlebar);
        
        // Перенастраиваем существующий titlebar
        originalTitlebar.style.height = '60px';
        originalTitlebar.style.display = 'flex';
        originalTitlebar.style.alignItems = 'stretch';
        originalTitlebar.style.backgroundColor = '#1a1a1a';
        originalTitlebar.style.position = 'relative';
        originalTitlebar.style.zIndex = '1';
        
        // Настраиваем drag зону
        const dragZone = originalTitlebar.querySelector('.titlebar__drag');
        if (dragZone) {
          dragZone.style.flex = '1';
          dragZone.style.display = 'flex';
          dragZone.style.alignItems = 'center';
          dragZone.style.padding = '0 12px';
          dragZone.style.webkitAppRegion = 'drag';
          dragZone.style.appRegion = 'drag';
        }
        
        // Настраиваем кнопки управления
        const controls = originalTitlebar.querySelector('.titlebar__controls');
        if (controls) {
          controls.style.display = 'flex';
          controls.style.webkitAppRegion = 'no-drag';
          controls.style.appRegion = 'no-drag';
        }
        
        // Обновляем обработчики для кнопок управления окном
        const minimizeBtn = document.getElementById('btn-minimize');
        if (minimizeBtn) {
          minimizeBtn.addEventListener('click', () => {
            currentWindow.minimize();
          });
        }
        
        const maximizeBtn = document.getElementById('btn-maximize');
        if (maximizeBtn) {
          maximizeBtn.addEventListener('click', () => {
            if (currentWindow.isMaximized()) {
              currentWindow.unmaximize();
            } else {
              currentWindow.maximize();
            }
          });
        }
        
        const closeBtn = document.getElementById('btn-close');
        if (closeBtn) {
          closeBtn.addEventListener('click', () => {
            currentWindow.close();
          });
        }
        
        // Обновляем иконку maximize при изменении состояния
        const updateMaximizeIcon = () => {
          const isMaximized = currentWindow.isMaximized();
          const svg = maximizeBtn?.querySelector('svg');
          if (svg) {
            if (isMaximized) {
              svg.innerHTML = `
                <rect x="7.75" y="7.75" width="4.5" height="4.5" stroke="white" stroke-width="1.5" />
                <rect x="11.75" y="11.75" width="4.5" height="4.5" stroke="white" stroke-width="1.5" />
              `;
              maximizeBtn.setAttribute('aria-label', 'Восстановить');
            } else {
              svg.innerHTML = `
                <rect x="7.75" y="7.75" width="9.5" height="9.5" stroke="white" stroke-width="1.5" />
              `;
              maximizeBtn.setAttribute('aria-label', 'Развернуть');
            }
          }
        };
        
        currentWindow.on('maximize', updateMaximizeIcon);
        currentWindow.on('unmaximize', updateMaximizeIcon);
        updateMaximizeIcon();
        
        // Обновляем отступ для контента
        const root = document.getElementById('root');
        if (root) {
          root.style.height = `calc(100vh - 60px)`;
          root.style.overflowY = 'auto';
        }
      }
    }, 100);
  });
});