import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { ErrorMessage, SuccessMessage } from "../components/Feedback";
import type { RequestKind, StaffRequest } from "../types";
import { formatDate } from "./HomePage";

const DRAFT_KEY = "draft.request";
const KIND_LABELS: Record<RequestKind, string> = {
  vacation: "Отпуск",
  sick_leave: "Больничный",
  business_trip: "Командировка",
  remote_work: "Удаленная работа"
};

export function ProfilePage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<StaffRequest[]>([]);
  const [kind, setKind] = useState<RequestKind>("vacation");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = async () => setRequests(await api<StaffRequest[]>("/api/requests"));

  useEffect(() => {
    const draft = localStorage.getItem(DRAFT_KEY);
    if (draft) {
      const saved = JSON.parse(draft) as { kind: RequestKind; dateFrom: string; dateTo: string; reason: string };
      setKind(saved.kind);
      setDateFrom(saved.dateFrom);
      setDateTo(saved.dateTo);
      setReason(saved.reason);
    }
    void load().catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ kind, dateFrom, dateTo, reason }));
  }, [kind, dateFrom, dateTo, reason]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    const validationError = validateRequest(dateFrom, dateTo, reason);
    if (validationError) {
      setError(validationError);
      return;
    }
    try {
      await api<StaffRequest>("/api/requests", {
        method: "POST",
        body: JSON.stringify({ kind, date_from: dateFrom, date_to: dateTo, reason: reason.trim() })
      });
      setReason("");
      localStorage.removeItem(DRAFT_KEY);
      setSuccess("Заявка создана и отправлена кадровику.");
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">Личный кабинет</p>
          <h1>{user?.name}</h1>
          <p className="muted">{user?.email}</p>
        </div>
      </section>

      <section className="two-column">
        <article className="panel">
          <h2>Новая заявка</h2>
          <form className="stack-form" onSubmit={submit} noValidate>
            <label>Тип заявки
              <select value={kind} onChange={(event) => setKind(event.target.value as RequestKind)}>
                {Object.entries(KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <div className="form-row">
              <label>Дата начала<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
              <label>Дата окончания<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
            </div>
            <label>Причина<textarea value={reason} onChange={(event) => setReason(event.target.value)} /></label>
            <ErrorMessage message={error} />
            <SuccessMessage message={success} />
            <button className="button button-primary">Отправить</button>
          </form>
        </article>

        <article className="panel">
          <h2>Мои заявки</h2>
          <div className="request-list">
            {requests.map((item) => <RequestCard key={item.id} item={item} />)}
            {requests.length === 0 && <p className="notice">Заявок пока нет.</p>}
          </div>
        </article>
      </section>
    </>
  );
}

export function RequestCard({ item }: { item: StaffRequest }) {
  return (
    <div className="request-card">
      <div>
        <strong>{KIND_LABELS[item.kind]}</strong>
        <p>{formatDate(item.date_from)} — {formatDate(item.date_to)}</p>
        <p className="muted">{item.reason}</p>
        {item.decision_comment && <p className="muted">Комментарий: {item.decision_comment}</p>}
      </div>
      <span className={`status status-${item.status}`}>{statusLabel(item.status)}</span>
    </div>
  );
}

export function statusLabel(status: StaffRequest["status"]) {
  if (status === "approved") return "одобрена";
  if (status === "rejected") return "отклонена";
  return "на рассмотрении";
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Произошла ошибка";
}

function validateRequest(dateFrom: string, dateTo: string, reason: string) {
  if (!dateFrom) return "Укажите дату начала.";
  if (!dateTo) return "Укажите дату окончания.";
  if (dateTo < dateFrom) return "Дата окончания не может быть раньше даты начала.";
  if (!reason.trim()) return "Введите причину заявки.";
  return "";
}
