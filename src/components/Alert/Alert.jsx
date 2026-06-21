import React, { useEffect } from 'react';
import './Alert.css';

const Alert = ({ message, type = 'success', onClose, duration = 10000 }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [onClose, duration]);

  const getBgColor = () => {
    switch(type) {
      case 'success': return '#4caf50';
      case 'error': return '#f44336';
      case 'warning': return '#ff9800';
      default: return '#2a2a2a';
    }
  };

  return (
    <div 
        className="alert-container" 
    >
        <div className="alert-content">
            <span className="alert-message">{message}</span>
            <button className="alert-close" style={{ color: getBgColor() }} onClick={onClose}>
              Закрыть
            </button>
        </div>
    </div>
  );
};

export default Alert;