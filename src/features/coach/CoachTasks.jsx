import { useEffect, useState } from "react";
import { inputStyle, primaryBtn, priorityColor } from "../../styles/tokens";
import { SectionHeader, EmptyState, TaskRow } from "../../components/Shared";
import { fetchTasks, addTask, toggleTask, removeTask } from "../../lib/api";

export function CoachTasks({ coachId }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [priority, setPriority] = useState("moyenne");

  useEffect(() => {
    let alive = true;
    fetchTasks("coach", coachId).then((rows) => alive && (setTasks(rows), setLoading(false)));
    return () => {
      alive = false;
    };
  }, [coachId]);

  const done = tasks.filter((t) => t.fait).length;

  const add = async () => {
    if (!input.trim()) return;
    const created = await addTask("coach", coachId, input.trim(), priority);
    setTasks((prev) => [created, ...prev]);
    setInput("");
  };
  const toggle = async (id) => {
    const t = tasks.find((x) => x.id === id);
    const updated = await toggleTask(id, !t.fait);
    setTasks((prev) => prev.map((x) => (x.id === id ? updated : x)));
  };
  const remove = async (id) => {
    await removeTask(id);
    setTasks((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div>
      <SectionHeader eyebrow="Privé — invisible des clients" title="Mes tâches" subtitle={`${done} sur ${tasks.length} accomplies aujourd'hui.`} />
      <div className="synchro-toolbar" style={{ display: "flex", gap: 10, marginBottom: 22 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Ajouter une tâche…" style={inputStyle} />
        <select value={priority} onChange={(e) => setPriority(e.target.value)} style={{ ...inputStyle, width: 130, cursor: "pointer" }}>
          <option value="haute">Haute</option>
          <option value="moyenne">Moyenne</option>
          <option value="basse">Basse</option>
        </select>
        <button onClick={add} style={primaryBtn()}>
          Ajouter
        </button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {loading && <EmptyState text="Chargement…" />}
        {!loading && tasks.length === 0 && <EmptyState text="Rien à faire pour l'instant." />}
        {tasks.map((t) => (
          <TaskRow key={t.id} t={{ ...t, title: t.titre, done: t.fait, priority: t.priorite }} onToggle={toggle} onRemove={remove} priorityColor={priorityColor} />
        ))}
      </div>
    </div>
  );
}
