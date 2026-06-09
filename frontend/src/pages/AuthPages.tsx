import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { ErrorMessage } from "../components/Feedback";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  if (user) return <Navigate to="/" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const validationError = validateLogin(email, password);
    if (validationError) {
      setError(validationError);
      return;
    }
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <AuthCard title="Вход" text="Войдите, чтобы создавать кадровые заявки.">
      <form className="stack-form" onSubmit={submit} noValidate>
        <label>Email<input value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Пароль<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <ErrorMessage message={error} />
        <button className="button button-primary">Войти</button>
      </form>
      <p className="auth-switch">Нет аккаунта? <Link to="/register">Зарегистрироваться</Link></p>
    </AuthCard>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [age, setAge] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  if (user) return <Navigate to="/" replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const validationError = validateRegister(name, email, password, age);
    if (validationError) {
      setError(validationError);
      return;
    }
    try {
      await register(name, email, password, age ? Number(age) : undefined);
      navigate("/profile");
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <AuthCard title="Регистрация" text="Аккаунт автоматически связывается с карточкой служащего.">
      <form className="stack-form" onSubmit={submit} noValidate>
        <label>ФИО<input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Email<input value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Возраст<input type="number" min="1" max="150" value={age} onChange={(event) => setAge(event.target.value)} /></label>
        <label>Пароль<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <ErrorMessage message={error} />
        <button className="button button-primary">Создать аккаунт</button>
      </form>
      <p className="auth-switch">Уже есть аккаунт? <Link to="/login">Войти</Link></p>
    </AuthCard>
  );
}

function AuthCard({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className="auth-card">
      <p className="eyebrow">StaffDesk</p>
      <h1>{title}</h1>
      <p>{text}</p>
      {children}
    </section>
  );
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Произошла ошибка";
}

function validateLogin(email: string, password: string) {
  if (!email.trim()) return "Введите email.";
  if (!isValidEmail(email)) return "Введите email в формате user@example.com.";
  if (!password) return "Введите пароль.";
  return "";
}

function validateRegister(name: string, email: string, password: string, age: string) {
  if (!name.trim()) return "Введите ФИО.";
  if (!email.trim()) return "Введите email.";
  if (!isValidEmail(email)) return "Введите email в формате user@example.com.";
  if (password.length < 8) return "Пароль должен содержать не менее 8 символов.";
  if (age && (Number(age) < 1 || Number(age) > 150)) return "Возраст должен быть от 1 до 150.";
  return "";
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
