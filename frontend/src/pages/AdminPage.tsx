import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { ErrorMessage, SuccessMessage } from "../components/Feedback";
import type { AuditEntry, Department, Employee, Position, StaffRequest } from "../types";
import { formatDate } from "./HomePage";
import { RequestCard } from "./ProfilePage";

export function AdminPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [requests, setRequests] = useState<StaffRequest[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [form, setForm] = useState({
    department_id: "",
    position_id: "",
    full_name: "",
    email: "",
    phone: "",
    hire_date: "",
    salary: ""
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = async () => {
    const [departmentItems, positionItems, employeeItems, requestItems, auditItems] = await Promise.all([
      api<Department[]>("/api/departments"),
      api<Position[]>("/api/positions"),
      api<Employee[]>("/api/admin/employees"),
      api<StaffRequest[]>("/api/admin/requests"),
      api<AuditEntry[]>("/api/admin/audit")
    ]);
    setDepartments(departmentItems);
    setPositions(positionItems);
    setEmployees(employeeItems);
    setRequests(requestItems);
    setAudit(auditItems);
    setForm((current) => ({
      ...current,
      department_id: current.department_id || String(departmentItems[0]?.id ?? ""),
      position_id: current.position_id || String(positionItems[0]?.id ?? "")
    }));
  };

  useEffect(() => {
    void load().catch((err: Error) => setError(err.message));
  }, []);

  const createEmployee = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    const validationError = validateEmployeeForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    try {
      await api<Employee>("/api/admin/employees", {
        method: "POST",
        body: JSON.stringify({
          department_id: Number(form.department_id),
          position_id: Number(form.position_id),
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          hire_date: form.hire_date,
          salary: form.salary ? Number(form.salary) : null
        })
      });
      setForm({ ...form, full_name: "", email: "", phone: "", hire_date: "", salary: "" });
      setSuccess("Служащий добавлен.");
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const deactivate = async (employee: Employee) => {
    if (!confirm(`Деактивировать карточку: ${employee.full_name}?`)) return;
    setError("");
    try {
      await api(`/api/admin/employees/${employee.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const setRequestStatus = async (request: StaffRequest, status: "approved" | "rejected") => {
    const decision_comment = status === "approved" ? "Согласовано кадровым отделом" : "Отклонено кадровым отделом";
    setError("");
    try {
      await api(`/api/admin/requests/${request.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, decision_comment })
      });
      await load();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">Панель кадровика</p>
          <h1>Управление служащими</h1>
        </div>
      </section>
      <ErrorMessage message={error} />
      <SuccessMessage message={success} />

      <section className="two-column">
        <article className="panel">
          <h2>Добавить служащего</h2>
          <form className="stack-form" onSubmit={createEmployee} noValidate>
            <label>ФИО<input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} /></label>
            <label>Email<input value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
            <label>Телефон<input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
            <div className="form-row">
              <label>Отдел
                <select value={form.department_id} onChange={(event) => setForm({ ...form, department_id: event.target.value })}>
                  {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>Должность
                <select value={form.position_id} onChange={(event) => setForm({ ...form, position_id: event.target.value })}>
                  {positions.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                </select>
              </label>
            </div>
            <div className="form-row">
              <label>Дата приема<input type="date" value={form.hire_date} onChange={(event) => setForm({ ...form, hire_date: event.target.value })} /></label>
              <label>Оклад<input type="number" min="0" step="0.01" value={form.salary} onChange={(event) => setForm({ ...form, salary: event.target.value })} /></label>
            </div>
            <button className="button button-primary">Добавить</button>
          </form>
        </article>

        <article className="panel">
          <h2>Заявки на рассмотрении</h2>
          <div className="request-list">
            {requests.filter((item) => item.status === "pending").map((item) => (
              <div key={item.id} className="admin-request">
                <RequestCard item={item} />
                <p className="muted">{item.employee_name}, {item.department_name}</p>
                <div className="action-row">
                  <button className="button button-secondary" onClick={() => void setRequestStatus(item, "approved")}>Одобрить</button>
                  <button className="button button-danger" onClick={() => void setRequestStatus(item, "rejected")}>Отклонить</button>
                </div>
              </div>
            ))}
            {requests.every((item) => item.status !== "pending") && <p className="notice">Новых заявок нет.</p>}
          </div>
        </article>
      </section>

      <section className="panel">
        <h2>Служащие</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ФИО</th>
                <th>Отдел</th>
                <th>Должность</th>
                <th>Email</th>
                <th>Дата приема</th>
                <th>Статус</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.id}>
                  <td>{employee.full_name}</td>
                  <td>{employee.department_name}</td>
                  <td>{employee.position_title}</td>
                  <td>{employee.email}</td>
                  <td>{formatDate(employee.hire_date)}</td>
                  <td>{employee.status === "active" ? "активен" : "неактивен"}</td>
                  <td>{employee.status === "active" && <button className="button button-danger" onClick={() => void deactivate(employee)}>Деактивировать</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Журнал аудита</h2>
        <div className="audit-list">
          {audit.slice(0, 12).map((entry) => (
            <div key={entry.id} className="audit-item">
              <strong>{entry.entity_type} / {entry.action}</strong>
              <span>{formatDate(entry.created_at)}</span>
              <code>{JSON.stringify(entry.payload).slice(0, 220)}</code>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Произошла ошибка";
}

function validateEmployeeForm(form: {
  department_id: string;
  position_id: string;
  full_name: string;
  email: string;
  phone: string;
  hire_date: string;
  salary: string;
}) {
  if (!form.full_name.trim()) return "Введите ФИО служащего.";
  if (!form.email.trim()) return "Введите email служащего.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return "Введите email в формате user@example.com.";
  if (!form.department_id) return "Выберите отдел.";
  if (!form.position_id) return "Выберите должность.";
  if (!form.hire_date) return "Укажите дату приема.";
  if (form.salary && Number(form.salary) < 0) return "Оклад не может быть отрицательным.";
  return "";
}
