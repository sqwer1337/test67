import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./Auth.css";

export default function Auth({ showMessage }) {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const codeInputRef = useRef(null);

  // Редирект, если уже авторизован
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      navigate("/welcome", { replace: true });
    }
  }, [navigate]);

  // Фокус на поле кода после отправки email
  useEffect(() => {
    if (isCodeSent && codeInputRef.current) {
      codeInputRef.current.focus();
    }
  }, [isCodeSent]);

  // Простая валидация email
  const isValidEmail = useCallback((email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  }, []);

  // Отправка email для получения кода
  const handleEmailSubmit = useCallback(async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      showMessage("error", "Введите ваш email");
      return;
    }

    if (!isValidEmail(trimmedEmail)) {
      showMessage("error", "Введите корректный email");
      return;
    }

    setIsLoading(true);

    try {
      await axios.post("https://api.anitape.fun/send-2fa-code", { email: trimmedEmail });
      setEmail(trimmedEmail);
      setIsCodeSent(true);
      showMessage("success", "Код отправлен на ваш email");
    } catch (error) {
      const msg = error.response?.data?.error || "Ошибка при отправке кода. Попробуйте позже.";
      showMessage("error", msg);
    } finally {
      setIsLoading(false);
    }
  }, [email, showMessage, isValidEmail]);

  // Подтверждение кода
  const handleCodeSubmit = useCallback(async () => {
    const trimmedCode = code.trim();

    if (!trimmedCode) {
      showMessage("error", "Введите полученный код");
      return;
    }

    if (trimmedCode.length < 4) {
      showMessage("error", "Код должен содержать минимум 4 символа");
      return;
    }

    setIsLoading(true);

    try {
      const response = await axios.post("https://api.anitape.fun/verify-2fa-code", {
        email: email.trim(),
        code: trimmedCode,
      });

      localStorage.setItem("token", response.data.token);
      localStorage.setItem("userId", response.data.userId);
      localStorage.setItem("loginSuccess", "true");

      navigate("/profile", { replace: true });
    } catch (error) {
      const msg = error.response?.data?.error || "Неверный код или истёк срок действия";
      showMessage("error", msg);
    } finally {
      setIsLoading(false);
    }
  }, [email, code, showMessage, navigate]);

  // Возврат к вводу email
  const handleBack = useCallback(() => {
    setIsCodeSent(false);
    setCode("");
    setIsLoading(false);
  }, []);

  return (
    <div className="Auth">
      <div className="auth_form">
        <span className="span_auth_form">
          Авторизация
        </span>

        {!isCodeSent ? (
          <>
            <div className="cont_auth_form">
              <span className="cont_auth_form_span">Введите ваш Email</span>
              <input
                className="email_con_input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleEmailSubmit()}
                placeholder="Email"
                disabled={isLoading}
                autoFocus
              />
            </div>
            <button
              className="email_con_butt"
              onClick={handleEmailSubmit}
              disabled={isLoading}
            >
              {isLoading ? "Отправка..." : "Продолжить"}
            </button>
          </>
        ) : (
          <>
            <div className="cont_auth_form">
              <span className="cont_auth_form_span">
                Код отправлен
              </span>
              <input
                className="email_con_input"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} // только цифры
                onKeyDown={(e) => e.key === "Enter" && handleCodeSubmit()}
                placeholder="Код"
                disabled={isLoading}
                ref={codeInputRef}
                maxLength={10}
              />
            </div>
            <button
              className="email_con_butt"
              onClick={handleCodeSubmit}
              disabled={isLoading}
            >
              {isLoading ? "Проверка..." : "Подтвердить"}
            </button>
            <button
              className="email_back_butt"
              onClick={handleBack}
              disabled={isLoading}
            >
              Назад
            </button>
          </>
        )}
      </div>
    </div>
  );
}