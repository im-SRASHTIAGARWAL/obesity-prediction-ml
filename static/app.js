const INITIAL_FORM = {
  Gender: 'Female',
  Age: 24,
  Height: 1.68,
  Weight: 68,
  family_history_with_overweight: 'no',
  FAVC: 'no',
  FCVC: 2.5,
  NCP: 3,
  CAEC: 'Sometimes',
  SMOKE: 'no',
  CH2O: 2.0,
  SCC: 'no',
  FAF: 1.5,
  TUE: 1.0,
  CALC: 'Sometimes',
  MTRANS: 'Public_Transportation',
};

const SAMPLE_PROFILES = [
  {
    name: 'Active Balanced',
    desc: 'Regular exercise, high vegetable & water intake',
    data: {
      Gender: 'Female', Age: 23, Height: 1.66, Weight: 59,
      family_history_with_overweight: 'no', FAVC: 'no', FCVC: 3.0, NCP: 3,
      CAEC: 'Sometimes', SMOKE: 'no', CH2O: 2.5, SCC: 'yes', FAF: 2.5,
      TUE: 0.5, CALC: 'no', MTRANS: 'Walking',
    },
  },
  {
    name: 'Sedentary Desk',
    desc: 'Low activity, frequent high-caloric meals, higher BMI',
    data: {
      Gender: 'Male', Age: 29, Height: 1.75, Weight: 98,
      family_history_with_overweight: 'yes', FAVC: 'yes', FCVC: 1.5, NCP: 3,
      CAEC: 'Frequently', SMOKE: 'no', CH2O: 1.5, SCC: 'no', FAF: 0.2,
      TUE: 1.8, CALC: 'Sometimes', MTRANS: 'Automobile',
    },
  },
  {
    name: 'Underweight Student',
    desc: 'Low weight, high activity, walks to campus',
    data: {
      Gender: 'Female', Age: 20, Height: 1.70, Weight: 49,
      family_history_with_overweight: 'no', FAVC: 'no', FCVC: 2.5, NCP: 3,
      CAEC: 'Sometimes', SMOKE: 'no', CH2O: 2.0, SCC: 'no', FAF: 2.0,
      TUE: 1.0, CALC: 'no', MTRANS: 'Walking',
    },
  },
];

const TOOLTIPS = {
  Gender: 'Biological sex as recorded in the UCI dataset (Male or Female).',
  Age: 'Your age in years (dataset range: 14–61; accepted: 10–100).',
  Height: 'Your height in meters (e.g., 1.70 m = 170 cm). Used as a model feature and to compute BMI.',
  Weight: 'Your body weight in kilograms (kg). Used as a model feature and to compute BMI.',
  family_history_with_overweight: 'Whether a close family member has experienced overweight or obesity.',
  FAVC: 'FAVC (Frequent consumption of high-caloric food): Do you eat high-calorie foods frequently?',
  FCVC: 'FCVC (Frequency of consumption of vegetables): 1 = Never/Rarely, 2 = Sometimes, 3 = Always.',
  NCP: 'NCP (Number of main meals): Typical number of main meals eaten per day (1 to 4).',
  CAEC: 'CAEC (Consumption of food between meals): How often you snack between main meals.',
  SMOKE: 'Whether you currently smoke tobacco.',
  CH2O: 'CH2O (Daily water consumption): 1 = <1L, 2 = 1–2L, 3 = >2L per day.',
  SCC: 'SCC (Calories consumption monitoring): Do you actively track your daily calorie intake?',
  FAF: 'FAF (Physical activity frequency): 0 = None, 1 = 1–2 days/wk, 2 = 2–4 days/wk, 3 = 4–5+ days/wk.',
  TUE: 'TUE (Time using technological devices): Daily screen time scale: 0 = 0–2h, 1 = 3–5h, 2 = 5h+.',
  CALC: 'CALC (Alcohol consumption frequency): How often you consume alcoholic beverages.',
  MTRANS: 'MTRANS (Transportation used): Your primary mode of daily transportation.',
};

const CATEGORY_COLORS = {
  Insufficient_Weight: { bg: '#e0f2fe', text: '#075985', border: '#bae6fd', bar: '#0284c7' },
  Normal_Weight: { bg: '#d1fae5', text: '#065f46', border: '#a7f3d0', bar: '#059669' },
  Overweight_Level_I: { bg: '#fef3c7', text: '#92400e', border: '#fde68a', bar: '#d97706' },
  Overweight_Level_II: { bg: '#ffedd5', text: '#9a3412', border: '#fed7aa', bar: '#ea580c' },
  Obesity_Type_I: { bg: '#ffe4e6', text: '#9f1239', border: '#fecdd3', bar: '#e11d48' },
  Obesity_Type_II: { bg: '#fee2e2', text: '#991b1b', border: '#fecaca', bar: '#dc2626' },
  Obesity_Type_III: { bg: '#fecaca', text: '#7f1d1d', border: '#fca5a5', bar: '#991b1b' },
};

const state = {
  page: 'home',
  form: { ...INITIAL_FORM },
  metadata: null,
  result: null,
  loading: false,
  error: '',
};

function tip(key) {
  return `
    <span class="tooltip-wrap">
      <button type="button" class="tooltip-trigger" aria-label="Info">?</button>
      <span class="tooltip-box">${TOOLTIPS[key]}</span>
    </span>
  `;
}

function calcBMI(h, w) {
  const height = Number(h);
  const weight = Number(w);
  if (!height || height <= 0 || !weight || weight <= 0) return null;
  return (weight / (height * height)).toFixed(2);
}

function getBmiBand(bmiVal) {
  if (!bmiVal) return 'Enter height & weight';
  const v = Number(bmiVal);
  if (v < 18.5) return 'Underweight (< 18.5)';
  if (v < 25) return 'Normal range (18.5 – 24.9)';
  if (v < 30) return 'Overweight range (25.0 – 29.9)';
  return 'Obesity range (>= 30.0)';
}

function navigateTo(page) {
  state.page = page;
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === page);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  render();
}

async function fetchMetadata() {
  try {
    const res = await fetch('/api/metadata');
    if (res.ok) {
      state.metadata = await res.json();
      if (state.page === 'home' || state.page === 'insights') render();
    }
  } catch (_) {}
}

function renderHome() {
  const meta = state.metadata;
  const models = meta?.notebook_model_comparison || [
    { model: 'BMI-only Decision Tree', accuracy: 96.22 },
    { model: 'Tuned Random Forest', accuracy: 94.09 },
    { model: 'Baseline Random Forest', accuracy: 93.62 },
    { model: 'Tuned Decision Tree', accuracy: 91.73 },
    { model: 'Logistic Regression', accuracy: 87.47 },
    { model: 'Tuned KNN (K=3)', accuracy: 85.80 },
  ];

  return `
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <div class="badge-pill">Powered by Tuned Random Forest ML Pipeline</div>
          <h1>Understand Your Health Profile with <span class="text-gradient">Obesity Prediction AI</span></h1>
          <p>
            An interactive Machine Learning health assessment that analyzes 16 personal, dietary,
            and physical activity factors to predict across 7 obesity categories—complete with
            automatic BMI calculation, class probability distributions, and educational insights.
          </p>
          <div class="hero-actions">
            <button class="btn-primary" onclick="navigateTo('predict')">Check Your Health &rarr;</button>
            <button class="btn-secondary" onclick="navigateTo('insights')">Explore Model &amp; Dataset</button>
          </div>
          <div class="hero-checks">
            <span class="hero-check-item">&#10003; 16 Validated Features</span>
            <span class="hero-check-item">&#10003; 7-Class + Binary Output</span>
            <span class="hero-check-item">&#10003; Educational ML Tool</span>
          </div>
        </div>

        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:14px; margin-bottom:16px; border-bottom:1px solid var(--surface-alt);">
            <div>
              <div style="font-size:0.7rem; font-weight:700; text-transform:uppercase; color:var(--text-light);">Active ML Pipeline</div>
              <div style="font-weight:800; font-size:1.05rem;">Tuned Random Forest</div>
            </div>
            <span style="background:#d1fae5; color:#065f46; padding:4px 10px; border-radius:999px; font-size:0.76rem; font-weight:700;">
              ${meta?.accuracy_percent ?? 94.09}% Acc
            </span>
          </div>
          <div class="stat-grid-2">
            <div class="stat-box">
              <div class="stat-label">Dataset Records</div>
              <div class="stat-value">${(meta?.dataset?.total_records ?? 2111).toLocaleString()}</div>
              <div class="stat-sub">UCI Repository #544</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Target Classes</div>
              <div class="stat-value">7</div>
              <div class="stat-sub">Insufficient to Type III</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Input Features</div>
              <div class="stat-value">16</div>
              <div class="stat-sub">8 Numeric, 8 Categorical</div>
            </div>
            <div class="stat-box">
              <div class="stat-label">Preprocessing</div>
              <div class="stat-value" style="font-size:1rem; margin-top:6px;">ColumnTransformer</div>
              <div class="stat-sub">OneHotEncoder + Numeric</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="page-section">
      <div class="container">
        <div style="text-align:center; max-width:620px; margin:0 auto 32px;">
          <h2 style="font-size:1.75rem; font-weight:800; margin-bottom:8px;">How Obesity Prediction AI Works</h2>
          <p style="color:var(--text-muted); font-size:0.95rem;">From your lifestyle inputs to an instant, transparent Machine Learning prediction in three steps.</p>
        </div>

        <div class="grid-3">
          <div class="card">
            <div style="font-size:0.75rem; font-weight:800; color:var(--primary); margin-bottom:8px;">STEP 01</div>
            <h3 style="font-size:1.08rem; font-weight:700; margin-bottom:6px;">Enter Health &amp; Habits</h3>
            <p style="font-size:0.88rem; color:var(--text-muted);">Complete a guided 4-section form covering biometrics, family history, dietary habits, and daily physical activity.</p>
          </div>
          <div class="card">
            <div style="font-size:0.75rem; font-weight:800; color:var(--primary); margin-bottom:8px;">STEP 02</div>
            <h3 style="font-size:1.08rem; font-weight:700; margin-bottom:6px;">ML Pipeline Processing</h3>
            <p style="font-size:0.88rem; color:var(--text-muted);">Your 16 features are validated, scaled with StandardScaler, encoded with OneHotEncoder, and evaluated by the Random Forest.</p>
          </div>
          <div class="card">
            <div style="font-size:0.75rem; font-weight:800; color:var(--primary); margin-bottom:8px;">STEP 03</div>
            <h3 style="font-size:1.08rem; font-weight:700; margin-bottom:6px;">Dashboard &amp; Insights</h3>
            <p style="font-size:0.88rem; color:var(--text-muted);">View your 7-class category, application-level Obese/Not Obese grouping, BMI, probability chart, and tailored insights.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="page-section" style="padding-top:10px;">
      <div class="container grid-2">
        <div class="card">
          <div style="font-size:0.75rem; font-weight:700; color:var(--primary); text-transform:uppercase; margin-bottom:4px;">Application Capabilities</div>
          <h3 style="font-size:1.35rem; font-weight:800; margin-bottom:16px;">Built for Clarity &amp; Accuracy</h3>
          <div style="display:flex; flex-direction:column; gap:14px; font-size:0.88rem;">
            <div><strong>Real Trained Pipeline Integration:</strong> Uses the exact scikit-learn ColumnTransformer + Tuned Random Forest pipeline—zero hardcoded outputs.</div>
            <div><strong>Automatic BMI Calculation:</strong> Computes Body Mass Index live from height and weight while keeping both raw features for the ML model.</div>
            <div><strong>7-Class Probability Distribution:</strong> Inspect how confident the Random Forest is across all seven obesity categories.</div>
            <div><strong>Educational Health Insights:</strong> Receives non-diagnostic lifestyle observations tailored to your nutrition, hydration, and activity.</div>
          </div>
        </div>

        <div class="card">
          <div style="font-size:0.75rem; font-weight:700; color:var(--primary); text-transform:uppercase; margin-bottom:4px;">Machine Learning Benchmark</div>
          <h3 style="font-size:1.35rem; font-weight:800; margin-bottom:6px;">Evaluated Models (UCI #544)</h3>
          <p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:16px;">Tuned Random Forest is our primary model because it captures all 16 lifestyle and biometric features with strong generalization.</p>
          ${models.map((m) => {
            const isPrimary = m.model === 'Tuned Random Forest';
            return `
              <div class="bar-row">
                <div class="bar-header">
                  <span style="font-weight:${isPrimary ? '700' : '500'}; color:${isPrimary ? 'var(--primary-hover)' : 'var(--text)'};">
                    ${m.model} ${isPrimary ? '&#9733;' : ''}
                  </span>
                  <span style="font-weight:700;">${m.accuracy}%</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width:${m.accuracy}%; background:${isPrimary ? 'var(--primary)' : '#94a3b8'};"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;
}

function updateLiveBMI() {
  const bmi = calcBMI(state.form.Height, state.form.Weight);
  const valEl = document.getElementById('live-bmi-val');
  const bandEl = document.getElementById('live-bmi-band');
  const descEl = document.getElementById('live-bmi-desc');
  if (valEl) valEl.textContent = bmi ?? '--';
  if (bandEl) bandEl.textContent = getBmiBand(bmi);
  if (descEl) descEl.textContent = `Automatically computed from Height (${state.form.Height} m) and Weight (${state.form.Weight} kg)`;
}

function bindField(key, isNumeric = false) {
  return `onchange="handleFieldChange('${key}', this.value, ${isNumeric})" oninput="handleFieldInput('${key}', this.value, ${isNumeric})"`;
}

window.handleFieldInput = function (key, val, isNumeric) {
  state.form[key] = isNumeric ? Number(val) : val;
  if (key === 'Height' || key === 'Weight') {
    updateLiveBMI();
  }
  const pill = document.getElementById(`pill-${key}`);
  if (pill) {
    pill.textContent = key === 'NCP' ? `${val} meals` : `${val}`;
  }
};

window.handleFieldChange = function (key, val, isNumeric) {
  state.form[key] = isNumeric ? Number(val) : val;
  state.error = '';
};

window.loadPreset = function (idx) {
  state.form = { ...SAMPLE_PROFILES[idx].data };
  state.error = '';
  render();
};

window.resetForm = function () {
  state.form = { ...INITIAL_FORM };
  state.error = '';
  render();
};

window.submitAssessment = async function (e) {
  e.preventDefault();
  state.error = '';

  const f = state.form;
  if (f.Age < 10 || f.Age > 100) { state.error = 'Age must be between 10 and 100 years.'; render(); return; }
  if (f.Height < 1.0 || f.Height > 2.5) { state.error = 'Height must be between 1.00 m and 2.50 m.'; render(); return; }
  if (f.Weight < 20 || f.Weight > 300) { state.error = 'Weight must be between 20 kg and 300 kg.'; render(); return; }

  state.loading = true;
  render();

  try {
    const res = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(f),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Prediction request failed.');
    state.result = data;
    navigateTo('results');
  } catch (err) {
    state.error = err.message || 'Unable to connect to the prediction service.';
    render();
  } finally {
    state.loading = false;
  }
};

function renderPredict() {
  const f = state.form;
  const bmi = calcBMI(f.Height, f.Weight);

  return `
    <div class="container page-section" style="max-width:940px;">
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-end; gap:12px; margin-bottom:22px;">
        <div>
          <h1 style="font-size:1.9rem; font-weight:800; letter-spacing:-0.02em;">Health &amp; Lifestyle Assessment</h1>
          <p style="color:var(--text-muted); font-size:0.95rem;">Enter your 16 biometric, dietary, and activity parameters to run the Tuned Random Forest model.</p>
        </div>
        <button type="button" class="btn-secondary" onclick="resetForm()">Reset Defaults</button>
      </div>

      <div class="card" style="margin-bottom:20px; padding:18px;">
        <div style="font-size:0.74rem; font-weight:700; text-transform:uppercase; color:var(--text-muted); margin-bottom:10px;">Quick-Load Sample Profiles</div>
        <div class="preset-grid">
          ${SAMPLE_PROFILES.map((p, idx) => `
            <button type="button" class="preset-btn" onclick="loadPreset(${idx})">
              <div style="font-weight:700; font-size:0.88rem;">${p.name}</div>
              <div style="font-size:0.76rem; color:var(--text-muted); margin-top:2px;">${p.desc}</div>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="bmi-banner">
        <div>
          <div style="font-size:0.74rem; font-weight:700; text-transform:uppercase; opacity:0.85;">Live Calculated Body Mass Index (BMI)</div>
          <div id="live-bmi-desc" style="font-size:0.88rem; opacity:0.95; margin-top:2px;">
            Automatically computed from Height (${f.Height} m) and Weight (${f.Weight} kg)
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:12px;">
          <span id="live-bmi-val" class="bmi-value-lg">${bmi ?? '--'}</span>
          <span id="live-bmi-band" class="bmi-band-pill">${getBmiBand(bmi)}</span>
        </div>
      </div>

      ${state.error ? `<div class="alert-error">${state.error}</div>` : ''}

      <form onsubmit="submitAssessment(event)">
        <!-- Section A -->
        <div class="form-section">
          <div class="form-section-header">
            <div class="section-icon">A</div>
            <div>
              <h2 style="font-size:1.05rem; font-weight:700;">Personal Details</h2>
              <div style="font-size:0.78rem; color:var(--text-muted);">Basic demographic and body measurement inputs</div>
            </div>
          </div>
          <div class="form-grid">
            <div>
              <label class="field-label"><span>Gender ${tip('Gender')}</span></label>
              <select class="field-select" ${bindField('Gender')}>
                <option value="Female" ${f.Gender === 'Female' ? 'selected' : ''}>Female</option>
                <option value="Male" ${f.Gender === 'Male' ? 'selected' : ''}>Male</option>
              </select>
            </div>
            <div>
              <label class="field-label"><span>Age (years) ${tip('Age')}</span></label>
              <input class="field-input" type="number" min="10" max="100" step="1" required value="${f.Age}" ${bindField('Age', true)} />
            </div>
            <div>
              <label class="field-label"><span>Height (meters) ${tip('Height')}</span></label>
              <input class="field-input" type="number" min="1.0" max="2.5" step="0.01" required value="${f.Height}" ${bindField('Height', true)} />
            </div>
            <div>
              <label class="field-label"><span>Weight (kg) ${tip('Weight')}</span></label>
              <input class="field-input" type="number" min="20" max="300" step="0.5" required value="${f.Weight}" ${bindField('Weight', true)} />
            </div>
          </div>
        </div>

        <!-- Section B -->
        <div class="form-section">
          <div class="form-section-header">
            <div class="section-icon">B</div>
            <div>
              <h2 style="font-size:1.05rem; font-weight:700;">Family History</h2>
              <div style="font-size:0.78rem; color:var(--text-muted);">Genetic and household predisposition factor</div>
            </div>
          </div>
          <div style="max-width:340px;">
            <label class="field-label"><span>Family History with Overweight ${tip('family_history_with_overweight')}</span></label>
            <select class="field-select" ${bindField('family_history_with_overweight')}>
              <option value="yes" ${f.family_history_with_overweight === 'yes' ? 'selected' : ''}>Yes</option>
              <option value="no" ${f.family_history_with_overweight === 'no' ? 'selected' : ''}>No</option>
            </select>
          </div>
        </div>

        <!-- Section C -->
        <div class="form-section">
          <div class="form-section-header">
            <div class="section-icon">C</div>
            <div>
              <h2 style="font-size:1.05rem; font-weight:700;">Eating Habits</h2>
              <div style="font-size:0.78rem; color:var(--text-muted);">Dietary frequency, meal patterns, and snacking</div>
            </div>
          </div>
          <div class="form-grid">
            <div>
              <label class="field-label"><span>High-Caloric Food (FAVC) ${tip('FAVC')}</span></label>
              <select class="field-select" ${bindField('FAVC')}>
                <option value="yes" ${f.FAVC === 'yes' ? 'selected' : ''}>Yes</option>
                <option value="no" ${f.FAVC === 'no' ? 'selected' : ''}>No</option>
              </select>
            </div>
            <div>
              <label class="field-label">
                <span>Vegetable Intake (FCVC) ${tip('FCVC')}</span>
                <span id="pill-FCVC" class="range-pill">${f.FCVC}</span>
              </label>
              <input class="range-input" type="range" min="1" max="3" step="0.1" value="${f.FCVC}" ${bindField('FCVC', true)} />
              <div class="range-scale"><span>1 (Never)</span><span>2 (Sometimes)</span><span>3 (Always)</span></div>
            </div>
            <div>
              <label class="field-label">
                <span>Main Meals / Day (NCP) ${tip('NCP')}</span>
                <span id="pill-NCP" class="range-pill">${f.NCP} meals</span>
              </label>
              <input class="range-input" type="range" min="1" max="4" step="0.5" value="${f.NCP}" ${bindField('NCP', true)} />
              <div class="range-scale"><span>1</span><span>2</span><span>3</span><span>4</span></div>
            </div>
            <div>
              <label class="field-label"><span>Food Between Meals (CAEC) ${tip('CAEC')}</span></label>
              <select class="field-select" ${bindField('CAEC')}>
                <option value="no" ${f.CAEC === 'no' ? 'selected' : ''}>No</option>
                <option value="Sometimes" ${f.CAEC === 'Sometimes' ? 'selected' : ''}>Sometimes</option>
                <option value="Frequently" ${f.CAEC === 'Frequently' ? 'selected' : ''}>Frequently</option>
                <option value="Always" ${f.CAEC === 'Always' ? 'selected' : ''}>Always</option>
              </select>
            </div>
            <div>
              <label class="field-label"><span>Smoking Habit (SMOKE) ${tip('SMOKE')}</span></label>
              <select class="field-select" ${bindField('SMOKE')}>
                <option value="no" ${f.SMOKE === 'no' ? 'selected' : ''}>No</option>
                <option value="yes" ${f.SMOKE === 'yes' ? 'selected' : ''}>Yes</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Section D -->
        <div class="form-section">
          <div class="form-section-header">
            <div class="section-icon">D</div>
            <div>
              <h2 style="font-size:1.05rem; font-weight:700;">Physical Activity &amp; Lifestyle</h2>
              <div style="font-size:0.78rem; color:var(--text-muted);">Hydration, exercise, screen time, and daily commuting</div>
            </div>
          </div>
          <div class="form-grid">
            <div>
              <label class="field-label">
                <span>Daily Water (CH2O) ${tip('CH2O')}</span>
                <span id="pill-CH2O" class="range-pill">${f.CH2O}</span>
              </label>
              <input class="range-input" type="range" min="1" max="3" step="0.1" value="${f.CH2O}" ${bindField('CH2O', true)} />
              <div class="range-scale"><span>1 (&lt;1L)</span><span>2 (1–2L)</span><span>3 (&gt;2L)</span></div>
            </div>
            <div>
              <label class="field-label"><span>Calorie Monitoring (SCC) ${tip('SCC')}</span></label>
              <select class="field-select" ${bindField('SCC')}>
                <option value="no" ${f.SCC === 'no' ? 'selected' : ''}>No</option>
                <option value="yes" ${f.SCC === 'yes' ? 'selected' : ''}>Yes</option>
              </select>
            </div>
            <div>
              <label class="field-label">
                <span>Physical Activity (FAF) ${tip('FAF')}</span>
                <span id="pill-FAF" class="range-pill">${f.FAF}</span>
              </label>
              <input class="range-input" type="range" min="0" max="3" step="0.1" value="${f.FAF}" ${bindField('FAF', true)} />
              <div class="range-scale"><span>0 (None)</span><span>1.5 (Mod)</span><span>3 (High)</span></div>
            </div>
            <div>
              <label class="field-label">
                <span>Tech Use Time (TUE) ${tip('TUE')}</span>
                <span id="pill-TUE" class="range-pill">${f.TUE}</span>
              </label>
              <input class="range-input" type="range" min="0" max="2" step="0.1" value="${f.TUE}" ${bindField('TUE', true)} />
              <div class="range-scale"><span>0 (0–2h)</span><span>1 (3–5h)</span><span>2 (5h+)</span></div>
            </div>
            <div>
              <label class="field-label"><span>Alcohol (CALC) ${tip('CALC')}</span></label>
              <select class="field-select" ${bindField('CALC')}>
                <option value="no" ${f.CALC === 'no' ? 'selected' : ''}>No</option>
                <option value="Sometimes" ${f.CALC === 'Sometimes' ? 'selected' : ''}>Sometimes</option>
                <option value="Frequently" ${f.CALC === 'Frequently' ? 'selected' : ''}>Frequently</option>
                <option value="Always" ${f.CALC === 'Always' ? 'selected' : ''}>Always</option>
              </select>
            </div>
            <div>
              <label class="field-label"><span>Transportation (MTRANS) ${tip('MTRANS')}</span></label>
              <select class="field-select" ${bindField('MTRANS')}>
                <option value="Public_Transportation" ${f.MTRANS === 'Public_Transportation' ? 'selected' : ''}>Public Transportation</option>
                <option value="Automobile" ${f.MTRANS === 'Automobile' ? 'selected' : ''}>Automobile</option>
                <option value="Walking" ${f.MTRANS === 'Walking' ? 'selected' : ''}>Walking</option>
                <option value="Bike" ${f.MTRANS === 'Bike' ? 'selected' : ''}>Bike</option>
                <option value="Motorbike" ${f.MTRANS === 'Motorbike' ? 'selected' : ''}>Motorbike</option>
              </select>
            </div>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end;">
          <button type="submit" class="btn-primary" style="padding:14px 28px; font-size:1rem;" ${state.loading ? 'disabled' : ''}>
            ${state.loading ? 'Running ML Pipeline...' : 'Predict Obesity Category &rarr;'}
          </button>
        </div>
      </form>
    </div>
  `;
}

function renderResults() {
  const r = state.result;
  if (!r) {
    navigateTo('predict');
    return '';
  }

  const badge = CATEGORY_COLORS[r.predicted_class] || CATEGORY_COLORS.Normal_Weight;
  const isObese = r.binary_classification === 'Obese';
  const bmiClamped = Math.min(45, Math.max(14, r.bmi));
  const bmiPct = ((bmiClamped - 14) / (45 - 14)) * 100;

  return `
    <div class="container page-section" style="max-width:960px;">
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-bottom:24px;">
        <div>
          <button class="nav-btn" style="padding-left:0; color:var(--primary-hover);" onclick="navigateTo('predict')">&larr; Back to Assessment Form</button>
          <h1 style="font-size:1.9rem; font-weight:800; letter-spacing:-0.02em;">Prediction Dashboard</h1>
        </div>
        <button class="btn-secondary" onclick="navigateTo('predict')">New Assessment</button>
      </div>

      <div style="display:grid; grid-template-columns:1.7fr 1fr; gap:20px; margin-bottom:24px;">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:12px;">
            <span style="font-size:0.76rem; color:var(--text-muted); font-weight:700; text-transform:uppercase;">7-Class Model Prediction</span>
            <div style="text-align:right; max-width:300px;">
              <div style="font-size:0.76rem; color:var(--text-muted); font-weight:700; text-transform:uppercase;">
                Top Predicted Class Probability: ${(r.confidence * 100).toFixed(1)}%
              </div>
              <div style="font-size:0.72rem; color:var(--text-light); line-height:1.35; margin-top:3px;">
                The displayed value represents the model-assigned probability for the predicted class. It is not a medically validated risk score.
              </div>
            </div>
          </div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:10px; margin-bottom:16px;">
            <span class="result-badge" style="background:${badge.bg}; color:${badge.text}; border-color:${badge.border};">${r.predicted_label}</span>
            <span style="font-family:monospace; font-size:0.8rem; color:var(--text-light);">(${r.predicted_class})</span>
          </div>
          <div style="border-top:1px solid var(--surface-alt); padding-top:14px;">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
              <span style="font-size:0.76rem; font-weight:700; text-transform:uppercase; color:var(--text-muted);">Application-Level Binary Grouping:</span>
              <span class="binary-pill" style="background:${isObese ? '#ffe4e6' : '#d1fae5'}; color:${isObese ? '#9f1239' : '#065f46'};">
                ${r.binary_classification}
              </span>
            </div>
            <p style="font-size:0.78rem; color:var(--text-muted);">${r.binary_explanation}</p>
          </div>
        </div>

        <div class="card" style="display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            <div style="font-size:0.76rem; font-weight:700; text-transform:uppercase; color:var(--text-muted);">Calculated BMI</div>
            <div style="margin-top:6px;">
              <span style="font-size:2.3rem; font-weight:800;">${r.bmi}</span>
              <span style="font-size:0.85rem; color:var(--text-muted);">kg/m&sup2;</span>
            </div>
            <div style="font-size:0.8rem; font-weight:600; color:var(--primary-hover); margin-top:4px;">${r.bmi_reference_band}</div>
          </div>
          <div>
            <div class="bmi-scale-track">
              <div style="width:15%; background:#38bdf8;"></div>
              <div style="width:21%; background:#10b981;"></div>
              <div style="width:16%; background:#fbbf24;"></div>
              <div style="width:48%; background:#f43f5e;"></div>
              <div class="bmi-marker" style="left:calc(${bmiPct}% - 2px);"></div>
            </div>
            <div class="range-scale"><span>14</span><span>18.5</span><span>25</span><span>30</span><span>45+</span></div>
          </div>
        </div>
      </div>

      <div class="card" style="margin-bottom:24px;">
        <h2 style="font-size:1.1rem; font-weight:800; margin-bottom:4px;">7-Class Model Probability Distribution</h2>
        <p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:16px;">
          Statistical class probabilities output by the Tuned Random Forest (not medically validated risk percentages).
        </p>
        ${r.probabilities.map((item) => {
          const pct = (item.probability * 100).toFixed(1);
          const color = CATEGORY_COLORS[item.category]?.bar || '#0d9488';
          const isTop = item.category === r.predicted_class;
          return `
            <div class="bar-row">
              <div class="bar-header">
                <span style="font-weight:${isTop ? '700' : '500'};">
                  ${item.label}
                  ${item.is_obese_group ? '<span style="font-size:0.68rem; background:#ffe4e6; color:#9f1239; padding:2px 6px; border-radius:4px; margin-left:6px;">Obese Group</span>' : ''}
                </span>
                <span style="font-family:monospace; font-weight:${isTop ? '700' : '500'};">${pct}%</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${pct}%; background:${color};"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <h2 style="font-size:1.25rem; font-weight:800; margin-bottom:14px;">Educational Health &amp; Lifestyle Insights</h2>
      <div class="grid-2" style="margin-bottom:24px;">
        ${r.insights.map((ins) => `
          <div class="insight-card insight-${ins.status}">
            <div style="font-size:0.7rem; font-weight:800; text-transform:uppercase; opacity:0.75; margin-bottom:4px;">${ins.category}</div>
            <div style="font-weight:700; font-size:0.95rem; margin-bottom:4px;">${ins.title}</div>
            <div style="font-size:0.85rem; opacity:0.9;">${ins.message}</div>
          </div>
        `).join('')}
      </div>

      <div class="alert-warning" style="background:var(--surface-alt); border-color:var(--border); color:var(--text-muted);">
        ${r.disclaimer}
      </div>
    </div>
  `;
}

function renderInsights() {
  const m = state.metadata;
  if (!m) {
    return `<div class="container page-section" style="text-align:center; color:var(--text-muted);">Loading verified model metadata...</div>`;
  }

  const classDist = Object.entries(m.dataset.class_distribution || {}).sort((a, b) => b[1] - a[1]);
  const maxClass = Math.max(...classDist.map(([, c]) => c), 1);
  const topFeat = m.top_feature_importances || [];
  const maxImp = Math.max(...topFeat.map((f) => f.importance), 0.01);

  return `
    <div class="container page-section">
      <div style="margin-bottom:24px;">
        <h1 style="font-size:1.9rem; font-weight:800; letter-spacing:-0.02em;">Model &amp; Dataset Insights</h1>
        <p style="color:var(--text-muted); font-size:0.95rem;">Verified metrics from the saved Tuned Random Forest pipeline and UCI Dataset #544.</p>
      </div>

      <div class="grid-4" style="margin-bottom:24px;">
        <div class="card"><div class="stat-label">Primary Model</div><div class="stat-value" style="font-size:1.15rem; margin-top:6px;">${m.primary_model}</div></div>
        <div class="card"><div class="stat-label">Test Accuracy</div><div class="stat-value" style="color:var(--primary-hover);">${m.accuracy_percent}%</div></div>
        <div class="card"><div class="stat-label">Macro F1 Score</div><div class="stat-value">${m.macro_f1}</div></div>
        <div class="card"><div class="stat-label">Dataset Size</div><div class="stat-value">${m.dataset.total_records.toLocaleString()}</div></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h2 style="font-size:1.1rem; font-weight:800; margin-bottom:16px;">Dataset Class Distribution</h2>
          ${classDist.map(([cls, count]) => {
            const pct = ((count / maxClass) * 100).toFixed(1);
            const color = CATEGORY_COLORS[cls]?.bar || '#0d9488';
            return `
              <div class="bar-row">
                <div class="bar-header">
                  <span style="font-weight:500;">${cls.replace(/_/g, ' ')}</span>
                  <span style="font-family:monospace;">${count} records</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width:${pct}%; background:${color};"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="card">
          <h2 style="font-size:1.1rem; font-weight:800; margin-bottom:16px;">Top Random Forest Feature Importances</h2>
          ${topFeat.map((f) => {
            const pct = ((f.importance / maxImp) * 100).toFixed(1);
            return `
              <div class="bar-row">
                <div class="bar-header">
                  <span style="font-family:monospace; font-size:0.82rem;">${f.feature}</span>
                  <span style="font-family:monospace;">${(f.importance * 100).toFixed(1)}%</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width:${pct}%; background:var(--primary);"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

function render() {
  const root = document.getElementById('app-root');
  if (state.page === 'home') root.innerHTML = renderHome();
  else if (state.page === 'predict') root.innerHTML = renderPredict();
  else if (state.page === 'results') root.innerHTML = renderResults();
  else if (state.page === 'insights') root.innerHTML = renderInsights();
}

fetchMetadata();
render();
