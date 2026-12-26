import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Bell, CalendarDays, Check,
  ChevronDown, ChevronLeft, ChevronRight, CircleHelp, ClipboardList, Dumbbell,
  Flame, Footprints, Gauge, HeartPulse, Home, Plus, Scale, Settings, ShieldCheck,
  Target, Trash2, TrendingUp, Utensils, Waves, Weight, Droplets, Moon, Sun, Zap
} from 'lucide-react';
import './styles.css';

const TARGETS = { calories: 2550, protein: 120, water: 2500, sleep: 7.5 };
const SPLIT = [
  { day: 'Day 1', focus: 'Arms + Abs / Core', icon: '💪', note: 'Arms, forearms, core control' },
  { day: 'Day 2', focus: 'Legs & Glutes + Back & Shoulders', icon: '🦵', note: 'Lower-body strength and pulling' },
  { day: 'Day 3', focus: 'Abs / Core + Chest', icon: '🔥', note: 'Core strength and pushing' },
  { day: 'Day 4', focus: 'Legs & Glutes + Arms', icon: '🏋️', note: 'Unilateral legs and arms' },
  { day: 'Day 5', focus: 'Chest + Back & Shoulders', icon: '⚡', note: 'Upper-body strength' },
  { day: 'Day 6', focus: 'Legs & Glutes + Abs / Core', icon: '🦿', note: 'Lower body and trunk' },
  { day: 'Day 7', focus: 'Posture mobility + Recovery', icon: '🧘', note: 'Stretching, posture and facial routine' }
];
const HABITS = [
  { id: 'nutrition', label: 'Nutrition target', detail: 'Stay close to calorie and protein goals' },
  { id: 'training', label: 'Training / recovery', detail: 'Complete today’s planned session or recovery' },
  { id: 'mobility', label: 'Posture & mobility', detail: 'Short, comfortable mobility session' },
  { id: 'sleep', label: 'Sleep routine', detail: 'Aim for 7–8 hours' }
];
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const prettyDate = (value) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const fmt = (value) => Math.round(Number(value || 0)).toLocaleString();

async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function ProgressRing({ value, max, color = 'green', label, sublabel }) {
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0);
  const radius = 35;
  const circumference = 2 * Math.PI * radius;
  return <div className="ring-wrap">
    <div className="ring" style={{ '--ring-pct': `${pct}%`, '--ring-color': `var(--${color})`, '--ring-circumference': circumference }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="ring-track" cx="50" cy="50" r={radius}/>
        <circle className="ring-progress" cx="50" cy="50" r={radius} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - pct / 100)}/>
      </svg>
      <div className="ring-center"><strong>{Math.round(pct)}%</strong><span>{label}</span></div>
    </div>
    <div className="ring-caption"><strong>{sublabel}</strong><span>{fmt(value)} / {fmt(max)}</span></div>
  </div>;
}

function WeightChart({ points }) {
  if (!points || points.length < 2) return <div className="chart-empty"><TrendingUp size={24}/><span>Add at least two weight entries to see your trend.</span></div>;
  const vals = points.map(p => Number(p.weight_kg));
  const min = Math.min(...vals) - 0.5;
  const max = Math.max(...vals) + 0.5;
  const width = 620, height = 190, pad = 22;
  const coords = points.map((p, i) => ({
    x: pad + (i / (points.length - 1)) * (width - pad * 2),
    y: height - pad - ((Number(p.weight_kg) - min) / (max - min || 1)) * (height - pad * 2),
    ...p
  }));
  const line = coords.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ');
  const area = `${line} L ${coords.at(-1).x} ${height - pad} L ${coords[0].x} ${height - pad} Z`;
  return <div className="weight-chart">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Weight trend chart">
      {[0, 1, 2, 3].map(i => <line key={i} x1={pad} x2={width - pad} y1={pad + i * ((height - pad * 2) / 3)} y2={pad + i * ((height - pad * 2) / 3)} className="chart-grid"/>)}
      <path d={area} className="chart-area"/>
      <path d={line} className="chart-line"/>
      {coords.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="4.5" className="chart-dot"><title>{p.log_date}: {p.weight_kg} kg</title></circle>)}
    </svg>
    <div className="chart-axis"><span>{points[0].log_date}</span><span>{points.at(-1).log_date}</span></div>
  </div>;
}

function App() {
  const [page, setPage] = useState('overview');
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('fitpro-theme') || localStorage.getItem('bankai-theme') || 'dark'; }
    catch { return 'dark'; }
  });
  const [date, setDate] = useState(todayISO());
  const [data, setData] = useState(null);
  const [weightInput, setWeightInput] = useState('65');
  const [waistInput, setWaistInput] = useState('');
  const [foodForm, setFoodForm] = useState({ name: '', calories: '', protein: '', carbs: '', fat: '', meal_type: 'Breakfast' });
  const [workoutForm, setWorkoutForm] = useState({ exercise: '', muscle_group: 'Chest', sets: '3', reps: '10', load_kg: '', notes: '' });
  const [sleepInput, setSleepInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      const result = await api(`/dashboard?date=${date}`);
      setData(result);
      setSleepInput(result.daily.sleep_hours ? String(result.daily.sleep_hours) : '');
    } catch (e) { setError(e.message); }
  }, [date]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', theme === 'dark' ? '#101410' : '#f2f4ec');
    try { localStorage.setItem('fitpro-theme', theme); } catch { /* local storage may be unavailable */ }
  }, [theme]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  const totals = data?.totals || { calories: 0, protein: 0, carbs: 0, fat: 0 };
  const daily = data?.daily || { water_ml: 0, sleep_hours: 0, checks: {} };
  const weight = data?.latestWeight ?? 65;
  const bmi = (weight / (1.75 * 1.75)).toFixed(1);
  const dayIndex = (new Date(`${date}T12:00:00`).getDay() + 6) % 7;
  const todayPlan = SPLIT[dayIndex];

  const flash = (message) => { setToast(message); setError(''); };
  const saveDaily = async (patch) => {
    setSaving(true);
    try {
      await api(`/daily/${date}`, { method: 'PUT', body: JSON.stringify({ water_ml: daily.water_ml, sleep_hours: Number(sleepInput || daily.sleep_hours || 0), checks: daily.checks || {}, ...patch }) });
      await load();
      flash('Saved to your database');
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };
  const addWater = (amount) => saveDaily({ water_ml: Math.max(0, Number(daily.water_ml || 0) + amount) });
  const toggleHabit = (id) => saveDaily({ checks: { ...(daily.checks || {}), [id]: !(daily.checks || {})[id] } });

  const submitFood = async (e) => {
    e.preventDefault();
    if (!foodForm.name.trim()) return;
    setSaving(true);
    try {
      await api('/nutrition', { method: 'POST', body: JSON.stringify({ ...foodForm, log_date: date }) });
      setFoodForm({ name: '', calories: '', protein: '', carbs: '', fat: '', meal_type: 'Breakfast' });
      await load(); flash('Meal saved');
    } catch (e2) { setError(e2.message); }
    finally { setSaving(false); }
  };
  const deleteFood = async (id) => { try { await api(`/nutrition/${id}`, { method: 'DELETE' }); await load(); flash('Food entry removed'); } catch (e) { setError(e.message); } };

  const submitWorkout = async (e) => {
    e.preventDefault();
    if (!workoutForm.exercise.trim()) return;
    setSaving(true);
    try {
      await api('/workouts', { method: 'POST', body: JSON.stringify({ ...workoutForm, log_date: date }) });
      setWorkoutForm({ exercise: '', muscle_group: 'Chest', sets: '3', reps: '10', load_kg: '', notes: '' });
      await load(); flash('Workout set saved');
    } catch (e2) { setError(e2.message); }
    finally { setSaving(false); }
  };
  const deleteWorkout = async (id) => { try { await api(`/workouts/${id}`, { method: 'DELETE' }); await load(); flash('Workout entry removed'); } catch (e) { setError(e.message); } };

  const submitWeight = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/weight', { method: 'POST', body: JSON.stringify({ log_date: date, weight_kg: weightInput, waist_cm: waistInput || null }) });
      await load(); flash('Body measurement saved');
    } catch (e2) { setError(e2.message); }
    finally { setSaving(false); }
  };

  const changeDate = (delta) => {
    const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + delta);
    setDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  };

  const nav = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'nutrition', label: 'Nutrition', icon: Utensils },
    { id: 'training', label: 'Workout log', icon: Dumbbell },
    { id: 'progress', label: 'Body & progress', icon: TrendingUp }
  ];

  if (!data && !error) return <div className="app-loading"><div className="brand-mark">B</div><span>Loading your training system…</span></div>;

  return <div className="app-shell" data-theme={theme}>
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">F</div><div><strong>FITPRO</strong><span>FITNESS SYSTEM</span></div></div>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav">
        {nav.map(item => { const Icon = item.icon; return <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => setPage(item.id)}><Icon size={18}/><span>{item.label}</span>{page === item.id && <span className="nav-indicator"/>}</button>; })}
      </nav>
      <div className="side-label plan-label">YOUR 7-DAY SPLIT</div>
      <div className="split-mini">
        {SPLIT.map((s, i) => <div className={`split-row ${i === dayIndex ? 'current' : ''}`} key={s.day}><span className="split-day">{i + 1}</span><span>{s.focus}</span></div>)}
      </div>
      <div className="sidebar-bottom"><div className="side-quote"><Zap size={16}/><p>Consistency builds your strongest self.</p><span>18 MONTH MISSION</span></div><div className="db-status"><span className="status-dot"/> Local database connected</div></div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <div className="mobile-brand"><div className="brand-mark">F</div><strong>FITPRO</strong></div>
        <div className="crumb"><span>Workspace</span><ChevronRight size={14}/><strong>{nav.find(n => n.id === page)?.label || 'Overview'}</strong></div>
        <div className="top-actions">
          <button className="theme-toggle" type="button" onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
            {theme === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}<span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <div className="date-switch"><button aria-label="Previous day" onClick={() => changeDate(-1)}><ChevronLeft size={16}/></button><CalendarDays size={15}/><span>{prettyDate(date)}</span><button aria-label="Next day" onClick={() => changeDate(1)}><ChevronRight size={16}/></button></div>
          <button className="avatar" title="Personal tracker">S</button>
        </div>
      </header>

      {error && <div className="alert error"><CircleHelp size={17}/>{error}<button onClick={() => setError('')}>Dismiss</button></div>}

      <div className="page-wrap">
        {page === 'overview' && <>
          <section className="welcome-row">
            <div><div className="eyebrow"><span className="live-dot"/> YOUR PERSONAL PERFORMANCE HUB</div><h1>Build your <span>stronger self.</span></h1><p>Track the work. Respect the recovery. Keep the promise.</p></div>
            <div className="mission-badge"><div className="mission-icon"><Flame size={20}/></div><div><span>TRANSFORMATION PLAN</span><strong>18 months</strong><small>One day at a time</small></div></div>
          </section>

          <section className="stat-grid">
            <div className="stat-card calories-card"><div className="stat-top"><span>DAILY CALORIES</span><div className="stat-icon orange"><Flame size={17}/></div></div><div className="stat-value">{fmt(totals.calories)} <small>kcal</small></div><div className="progress-track"><div className="progress-fill orange-fill" style={{ width: `${Math.min(100, totals.calories / TARGETS.calories * 100)}%` }}/></div><div className="stat-foot"><span>{Math.max(0, TARGETS.calories - Math.round(totals.calories)).toLocaleString()} kcal remaining</span><b>{Math.round(totals.calories / TARGETS.calories * 100)}%</b></div></div>
            <div className="stat-card protein-card"><div className="stat-top"><span>PROTEIN INTAKE</span><div className="stat-icon green"><Zap size={17}/></div></div><div className="stat-value">{Math.round(totals.protein)} <small>g</small></div><div className="progress-track"><div className="progress-fill green-fill" style={{ width: `${Math.min(100, totals.protein / TARGETS.protein * 100)}%` }}/></div><div className="stat-foot"><span>{Math.max(0, TARGETS.protein - Math.round(totals.protein))} g to daily target</span><b>{Math.round(totals.protein / TARGETS.protein * 100)}%</b></div></div>
            <div className="stat-card water-card"><div className="stat-top"><span>WATER INTAKE</span><div className="stat-icon blue"><Droplets size={17}/></div></div><div className="stat-value">{(daily.water_ml / 1000).toFixed(1)} <small>L</small></div><div className="progress-track"><div className="progress-fill blue-fill" style={{ width: `${Math.min(100, daily.water_ml / TARGETS.water * 100)}%` }}/></div><div className="stat-foot"><span>{Math.max(0, TARGETS.water - daily.water_ml)} ml to target</span><b>{Math.round(daily.water_ml / TARGETS.water * 100)}%</b></div></div>
            <div className="stat-card weight-card"><div className="stat-top"><span>CURRENT WEIGHT</span><div className="stat-icon purple"><Scale size={17}/></div></div><div className="stat-value">{Number(weight).toFixed(1)} <small>kg</small></div><div className="stat-foot weight-foot"><span>BMI {bmi} · Starting: 65 kg</span><button onClick={() => setPage('progress')}>Update <ArrowUpRight size={13}/></button></div></div>
          </section>

          <section className="content-grid overview-grid">
            <div className="panel today-panel">
              <div className="panel-heading"><div><div className="eyebrow">YOUR TRAINING CYCLE</div><h2>Today’s focus</h2></div><span className="tag tag-purple">{todayPlan.day.toUpperCase()}</span></div>
              <div className="today-focus"><div className="focus-emoji">{todayPlan.icon}</div><div><h3>{todayPlan.focus}</h3><p>{todayPlan.note}</p></div></div>
              <div className="today-meta"><div><Dumbbell size={15}/><span>{data.workout.length} logged exercises</span></div><div><Activity size={15}/><span>{data.workout.reduce((a, x) => a + Number(x.sets), 0)} total sets</span></div></div>
              <button className="primary-btn full-btn" onClick={() => setPage('training')}>Log today’s workout <ArrowUpRight size={16}/></button>
            </div>

            <div className="panel water-panel">
              <div className="panel-heading"><div><div className="eyebrow">HYDRATION</div><h2>Water tracker</h2></div><div className="stat-icon blue"><Droplets size={17}/></div></div>
              <div className="water-summary"><div className="water-number">{(daily.water_ml / 1000).toFixed(1)}<small> / 2.5 L</small></div><span>Daily hydration goal</span></div>
              <div className="water-bars">{Array.from({ length: 10 }, (_, i) => <div key={i} className={`water-bar ${daily.water_ml >= (i + 1) * 250 ? 'filled' : ''}`}/>)}</div>
              <div className="water-actions"><button className="soft-btn" onClick={() => addWater(-250)} disabled={daily.water_ml <= 0}>− 250 ml</button><button className="primary-btn blue-btn" onClick={() => addWater(250)} disabled={saving}>+ 250 ml</button></div>
            </div>

            <div className="panel habits-panel">
              <div className="panel-heading"><div><div className="eyebrow">DAILY DISCIPLINE</div><h2>Daily check-in</h2></div><span className="muted-count">{HABITS.filter(h => daily.checks?.[h.id]).length}/{HABITS.length}</span></div>
              <div className="habit-list">{HABITS.map(h => <button key={h.id} className={`habit-row ${daily.checks?.[h.id] ? 'checked' : ''}`} onClick={() => toggleHabit(h.id)}><span className="check-box">{daily.checks?.[h.id] && <Check size={14}/>}</span><span className="habit-copy"><strong>{h.label}</strong><small>{h.detail}</small></span></button>)}</div>
            </div>

            <div className="panel sleep-panel">
              <div className="panel-heading"><div><div className="eyebrow">RECOVERY</div><h2>Sleep record</h2></div><div className="stat-icon purple"><Moon size={17}/></div></div>
              <p className="panel-description">Track last night’s sleep to help balance training and recovery.</p>
              <div className="sleep-entry"><input type="number" min="0" max="24" step="0.25" placeholder="e.g. 7.5" value={sleepInput} onChange={e => setSleepInput(e.target.value)}/><span>hours</span><button className="primary-btn" onClick={() => saveDaily({ sleep_hours: Number(sleepInput || 0) })} disabled={saving}>Save</button></div>
              <div className="sleep-target"><span>Target: 7–8 hours</span><span>{daily.sleep_hours ? `${daily.sleep_hours}h recorded` : 'Not logged yet'}</span></div>
            </div>
          </section>

          <section className="bottom-grid">
            <div className="panel recent-panel"><div className="panel-heading"><div><div className="eyebrow">NUTRITION</div><h2>Today’s food log</h2></div><button className="text-btn" onClick={() => setPage('nutrition')}>View all <ArrowUpRight size={14}/></button></div>
              {data.nutrition.length ? <div className="log-list">{data.nutrition.slice(0, 4).map(item => <div className="log-row" key={item.id}><div className="log-icon"><Utensils size={16}/></div><div className="log-copy"><strong>{item.name}</strong><small>{item.meal_type} · {item.protein}g protein</small></div><b>{item.calories} <small>kcal</small></b></div>)}</div> : <div className="empty-state"><Utensils size={22}/><span>No food logged for this day yet.</span><button onClick={() => setPage('nutrition')}>Add your first meal</button></div>}
            </div>
            <div className="panel body-panel"><div className="panel-heading"><div><div className="eyebrow">BODY METRICS</div><h2>Weight progress</h2></div><button className="text-btn" onClick={() => setPage('progress')}>Details <ArrowUpRight size={14}/></button></div><div className="weight-highlight"><strong>{Number(weight).toFixed(1)} <small>kg</small></strong><span>Latest recorded weight</span></div><WeightChart points={data.weightHistory}/></div>
          </section>
        </>}

        {page === 'nutrition' && <>
          <PageTitle eyebrow="FUEL YOUR TRAINING" title="Nutrition tracker" desc="Log what you eat and keep your daily calories and protein visible."/>
          <section className="stat-grid nutrition-stats">
            <MiniStat icon={Flame} label="Calories" value={fmt(totals.calories)} unit="kcal" target={TARGETS.calories} color="orange"/>
            <MiniStat icon={Zap} label="Protein" value={Math.round(totals.protein)} unit="g" target={TARGETS.protein} color="green"/>
            <MiniStat icon={Waves} label="Carbs" value={Math.round(totals.carbs)} unit="g" target={0} color="blue"/>
            <MiniStat icon={Activity} label="Fat" value={Math.round(totals.fat)} unit="g" target={0} color="purple"/>
          </section>
          <section className="content-grid form-grid">
            <div className="panel form-panel"><div className="panel-heading"><div><div className="eyebrow">ADD ENTRY</div><h2>Log a food item</h2></div><div className="stat-icon green"><Plus size={17}/></div></div>
              <form className="stack-form" onSubmit={submitFood}>
                <label>Food name<input required placeholder="e.g. 2 boiled eggs" value={foodForm.name} onChange={e => setFoodForm({ ...foodForm, name: e.target.value })}/></label>
                <label>Meal type<select value={foodForm.meal_type} onChange={e => setFoodForm({ ...foodForm, meal_type: e.target.value })}><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snack</option><option>Pre-workout</option><option>Post-workout</option><option>Other</option></select></label>
                <div className="field-grid"><label>Calories (kcal)<input type="number" min="0" required placeholder="200" value={foodForm.calories} onChange={e => setFoodForm({ ...foodForm, calories: e.target.value })}/></label><label>Protein (g)<input type="number" min="0" step="0.1" placeholder="12" value={foodForm.protein} onChange={e => setFoodForm({ ...foodForm, protein: e.target.value })}/></label><label>Carbs (g)<input type="number" min="0" step="0.1" placeholder="25" value={foodForm.carbs} onChange={e => setFoodForm({ ...foodForm, carbs: e.target.value })}/></label><label>Fat (g)<input type="number" min="0" step="0.1" placeholder="8" value={foodForm.fat} onChange={e => setFoodForm({ ...foodForm, fat: e.target.value })}/></label></div>
                <button className="primary-btn full-btn" disabled={saving}>Save food entry <Plus size={16}/></button>
              </form>
            </div>
            <div className="panel entries-panel"><div className="panel-heading"><div><div className="eyebrow">DAILY RECORD</div><h2>Food entries</h2></div><span className="tag">{data.nutrition.length} entries</span></div>
              {data.nutrition.length ? <div className="entry-table">{data.nutrition.map(item => <div className="entry-line" key={item.id}><div><strong>{item.name}</strong><small>{item.meal_type} · P {item.protein}g · C {item.carbs}g · F {item.fat}g</small></div><div className="entry-right"><b>{item.calories} kcal</b><button className="icon-button danger" onClick={() => deleteFood(item.id)} aria-label="Delete food entry"><Trash2 size={15}/></button></div></div>)}</div> : <EmptyState title="No meals logged yet" desc="Add your first food entry to build today’s nutrition record."/>}
              <div className="target-note"><Target size={16}/><span>Daily starting targets: <b>2,550 kcal</b> and <b>120g protein</b>. Adjust from your weight trend.</span></div>
            </div>
          </section>
        </>}

        {page === 'training' && <>
          <PageTitle eyebrow="SHOW UP AND GET STRONGER" title="Workout log" desc="Record each exercise, sets, reps and external load. Your entries are saved in SQLite."/>
          <section className="content-grid form-grid training-grid">
            <div className="panel form-panel"><div className="panel-heading"><div><div className="eyebrow">RECORD A SESSION</div><h2>Add exercise</h2></div><div className="stat-icon purple"><Dumbbell size={17}/></div></div>
              <form className="stack-form" onSubmit={submitWorkout}>
                <label>Exercise name<input required placeholder="e.g. Rice-sack squat" value={workoutForm.exercise} onChange={e => setWorkoutForm({ ...workoutForm, exercise: e.target.value })}/></label>
                <label>Muscle group<select value={workoutForm.muscle_group} onChange={e => setWorkoutForm({ ...workoutForm, muscle_group: e.target.value })}>{['Chest','Back','Shoulders','Biceps','Triceps','Arms','Abs / Core','Quads','Hamstrings','Glutes','Calves','Neck','Full body','Mobility','Other'].map(x => <option key={x}>{x}</option>)}</select></label>
                <div className="field-grid three"><label>Sets<input required type="number" min="1" max="50" value={workoutForm.sets} onChange={e => setWorkoutForm({ ...workoutForm, sets: e.target.value })}/></label><label>Reps<input required type="number" min="1" value={workoutForm.reps} onChange={e => setWorkoutForm({ ...workoutForm, reps: e.target.value })}/></label><label>Load (kg)<input type="number" min="0" step="0.5" placeholder="0" value={workoutForm.load_kg} onChange={e => setWorkoutForm({ ...workoutForm, load_kg: e.target.value })}/></label></div>
                <label>Notes (optional)<textarea rows="3" placeholder="Form, difficulty, progression…" value={workoutForm.notes} onChange={e => setWorkoutForm({ ...workoutForm, notes: e.target.value })}/></label>
                <button className="primary-btn full-btn" disabled={saving}>Save workout entry <Plus size={16}/></button>
              </form>
            </div>
            <div className="panel entries-panel"><div className="panel-heading"><div><div className="eyebrow">SESSION HISTORY</div><h2>Logged exercises</h2></div><span className="tag">{data.workout.length} entries</span></div>
              {data.workout.length ? <div className="entry-table">{data.workout.map(item => <div className="entry-line" key={item.id}><div><strong>{item.exercise}</strong><small>{item.muscle_group} · {item.sets} sets × {item.reps} reps{item.load_kg > 0 ? ` · ${item.load_kg} kg` : ''}</small>{item.notes && <small className="note-line">{item.notes}</small>}</div><button className="icon-button danger" onClick={() => deleteWorkout(item.id)} aria-label="Delete workout entry"><Trash2 size={15}/></button></div>)}</div> : <EmptyState title="No workout entries yet" desc="Record your first exercise after training. You can save each exercise separately."/>}
              <div className="target-note"><ShieldCheck size={16}/><span>Leave 1–3 good reps in reserve on most working sets. Record clean reps, not ego reps.</span></div>
            </div>
          </section>
          <section className="panel split-panel"><div className="panel-heading"><div><div className="eyebrow">YOUR CUSTOM SPLIT</div><h2>7-day training structure</h2></div><span className="tag tag-purple">18-month plan</span></div><div className="split-cards">{SPLIT.map((s, i) => <div className={`split-card ${i === dayIndex ? 'selected' : ''}`} key={s.day}><div className="split-card-top"><span>{s.day}</span><strong>{s.icon}</strong></div><b>{s.focus}</b><small>{s.note}</small></div>)}</div></section>
        </>}

        {page === 'progress' && <>
          <PageTitle eyebrow="MEASURE WHAT MATTERS" title="Body & progress" desc="Track your body weight over time. Use weekly averages rather than reacting to a single reading."/>
          <section className="content-grid progress-grid">
            <div className="panel form-panel"><div className="panel-heading"><div><div className="eyebrow">BODY MEASUREMENT</div><h2>Log your weight</h2></div><div className="stat-icon purple"><Scale size={17}/></div></div>
              <form className="stack-form" onSubmit={submitWeight}>
                <label>Weight (kg)<input type="number" min="20" max="400" step="0.1" required value={weightInput} onChange={e => setWeightInput(e.target.value)}/></label>
                <label>Waist measurement (cm) — optional<input type="number" min="30" max="250" step="0.1" placeholder="e.g. 79" value={waistInput} onChange={e => setWaistInput(e.target.value)}/></label>
                <button className="primary-btn full-btn" disabled={saving}>Save body measurement <Plus size={16}/></button>
                <p className="form-hint">One entry per date. Saving again on the same date updates that day’s measurement.</p>
              </form>
            </div>
            <div className="panel chart-panel"><div className="panel-heading"><div><div className="eyebrow">WEIGHT TREND</div><h2>Your progress</h2></div><div className="stat-icon green"><TrendingUp size={17}/></div></div><div className="weight-highlight"><strong>{Number(weight).toFixed(1)} <small>kg</small></strong><span>Latest recorded weight</span></div><WeightChart points={data.weightHistory}/></div>
          </section>
          <section className="panel history-panel"><div className="panel-heading"><div><div className="eyebrow">MEASUREMENT HISTORY</div><h2>Recent records</h2></div><span className="tag">{data.weightHistory.length} records</span></div>
            {data.weightHistory.length ? <div className="entry-table">{[...data.weightHistory].reverse().map(item => <div className="entry-line" key={item.log_date}><div><strong>{prettyDate(item.log_date)}</strong><small>{item.waist_cm ? `Waist: ${item.waist_cm} cm` : 'Body weight'}</small></div><div className="entry-right"><b>{Number(item.weight_kg).toFixed(1)} kg</b><button className="icon-button danger" onClick={async () => { await api(`/weight/${item.log_date}`, { method: 'DELETE' }); await load(); flash('Measurement removed'); }} aria-label="Delete measurement"><Trash2 size={15}/></button></div></div>)}</div> : <EmptyState title="No measurements saved" desc="Add your current weight to begin building a progress history."/>}
          </section>
        </>}

        <footer className="footer"><span>© FITPRO FITNESS SYSTEM</span><span><span className="status-dot"/> Data saved to your local database</span><span>Built for consistency, not perfection.</span></footer>
      </div>
    </main>

    <nav className="mobile-nav" aria-label="Primary navigation">
      {nav.map(item => {
        const Icon = item.icon;
        return <button
          key={item.id}
          type="button"
          className={`mobile-nav-item ${page === item.id ? 'active' : ''}`}
          onClick={() => { setPage(item.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          aria-current={page === item.id ? 'page' : undefined}
        >
          <Icon size={19} strokeWidth={page === item.id ? 2.4 : 1.9}/>
          <span>{item.id === 'progress' ? 'Progress' : item.id === 'training' ? 'Workout' : item.label}</span>
        </button>;
      })}
    </nav>

    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}

function PageTitle({ eyebrow, title, desc }) { return <section className="page-title"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></section>; }
function MiniStat({ icon: Icon, label, value, unit, target, color }) { const pct = target ? Math.min(100, Number(value) / target * 100) : 0; return <div className="stat-card"><div className="stat-top"><span>{label.toUpperCase()}</span><div className={`stat-icon ${color}`}><Icon size={17}/></div></div><div className="stat-value">{value} <small>{unit}</small></div>{target > 0 && <><div className="progress-track"><div className={`progress-fill ${color}-fill`} style={{ width: `${pct}%` }}/></div><div className="stat-foot"><span>{fmt(target - Number(value))} {unit} remaining</span><b>{Math.round(pct)}%</b></div></>}</div>; }
function EmptyState({ title, desc }) { return <div className="empty-state large"><ClipboardList size={25}/><strong>{title}</strong><span>{desc}</span></div>; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
