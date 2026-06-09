import { useEffect, useState } from "react";
import { api } from "../api";
import type { Department, Employee, Position } from "../types";

export function HomePage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [query, setQuery] = useState(() => localStorage.getItem("employees.query") ?? "");
  const [department, setDepartment] = useState(() => localStorage.getItem("employees.department") ?? "");
  const [position, setPosition] = useState(() => localStorage.getItem("employees.position") ?? "");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void Promise.all([
      api<Department[]>("/api/departments").then(setDepartments),
      api<Position[]>("/api/positions").then(setPositions)
    ]);
  }, []);

  useEffect(() => {
    localStorage.setItem("employees.query", query);
    localStorage.setItem("employees.department", department);
    localStorage.setItem("employees.position", position);
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (department) params.set("department", department);
      if (position) params.set("position", position);
      setLoading(true);
      try {
        setEmployees(await api<Employee[]>(`/api/employees?${params}`));
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query, department, position]);

  return (
    <>
      <section className="intro">
        <div>
          <p className="eyebrow">Кадровый справочник</p>
          <h1>Справочник служащих организации</h1>
          <p>StaffDesk хранит карточки служащих, помогает найти сотрудника и позволяет оформлять простые кадровые заявки.</p>
        </div>
      </section>

      <section className="page-heading">
        <div>
          <h2>Служащие</h2>
          <p className="muted">Найдено записей: {employees.length}</p>
        </div>
        <div className="filters">
          <input placeholder="Поиск по ФИО, email, отделу" value={query} onChange={(event) => setQuery(event.target.value)} />
          <select value={department} onChange={(event) => setDepartment(event.target.value)}>
            <option value="">Все отделы</option>
            {departments.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
          </select>
          <select value={position} onChange={(event) => setPosition(event.target.value)}>
            <option value="">Все должности</option>
            {positions.map((item) => <option key={item.id} value={item.slug}>{item.title}</option>)}
          </select>
        </div>
      </section>

      {loading ? <p className="notice">Загружаем служащих...</p> : (
        <section className="panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ФИО</th>
                  <th>Отдел</th>
                  <th>Должность</th>
                  <th>Email</th>
                  <th>Телефон</th>
                  <th>Дата приема</th>
                  <th>Заявки</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((employee) => (
                  <tr key={employee.id}>
                    <td>{employee.full_name}</td>
                    <td>{employee.department_name}</td>
                    <td>{employee.position_title}</td>
                    <td>{employee.email}</td>
                    <td>{employee.phone || "не указан"}</td>
                    <td>{formatDate(employee.hire_date)}</td>
                    <td>{employee.active_requests}</td>
                  </tr>
                ))}
                {employees.length === 0 && (
                  <tr>
                    <td colSpan={7}>По вашему запросу ничего не найдено.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU").format(new Date(value));
}
