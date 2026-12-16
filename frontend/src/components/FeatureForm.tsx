import type { ModelMode, V2FeaturesInput } from '../types/api';
import { FEATURE_TOOLTIPS } from '../utils/features';
import { Badge, Tooltip } from './ui';

export function FeatureForm({
  features,
  onChange,
  errors,
  modelMode,
}: {
  features: V2FeaturesInput;
  onChange: <K extends keyof V2FeaturesInput>(key: K, value: V2FeaturesInput[K]) => void;
  errors: Record<string, string>;
  modelMode: ModelMode;
}) {
  const isAnthroExcluded = modelMode === 'lifestyle_only';
  const isLifestyleExcluded = modelMode === 'bmi_baseline';

  const inputClass =
    'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500';

  return (
    <div className="space-y-6">
      {/* Section A: Personal & Anthropometric */}
      <fieldset className="border border-slate-200 rounded-xl p-5 bg-white space-y-4">
        <legend className="px-2 text-sm font-bold text-slate-900">
          A. Personal &amp; Anthropometric Details
        </legend>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="f-Gender" className="block text-xs font-semibold text-slate-700 mb-1">
              Gender <Tooltip text={FEATURE_TOOLTIPS.Gender} label="Gender info" />
            </label>
            <select
              id="f-Gender"
              value={features.Gender}
              onChange={(e) => onChange('Gender', e.target.value as V2FeaturesInput['Gender'])}
              className={inputClass}
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
            </select>
          </div>

          <div>
            <label htmlFor="f-Age" className="block text-xs font-semibold text-slate-700 mb-1">
              Age (years) <Tooltip text={FEATURE_TOOLTIPS.Age} label="Age info" />
            </label>
            <input
              id="f-Age"
              type="number"
              min={10}
              max={100}
              step={1}
              value={features.Age}
              onChange={(e) => onChange('Age', Number(e.target.value))}
              className={inputClass}
            />
            {errors.Age && <p className="text-xs text-rose-600 mt-1">{errors.Age}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="f-Height" className="text-xs font-semibold text-slate-700">
                Height (m) <Tooltip text={FEATURE_TOOLTIPS.Height} label="Height info" />
              </label>
              {isAnthroExcluded && <Badge variant="amber">Excluded</Badge>}
            </div>
            <input
              id="f-Height"
              type="number"
              min={1.0}
              max={2.5}
              step={0.01}
              value={features.Height}
              onChange={(e) => onChange('Height', Number(e.target.value))}
              className={inputClass}
            />
            {errors.Height && <p className="text-xs text-rose-600 mt-1">{errors.Height}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="f-Weight" className="text-xs font-semibold text-slate-700">
                Weight (kg) <Tooltip text={FEATURE_TOOLTIPS.Weight} label="Weight info" />
              </label>
              {isAnthroExcluded && <Badge variant="amber">Excluded</Badge>}
            </div>
            <input
              id="f-Weight"
              type="number"
              min={20}
              max={300}
              step={0.5}
              value={features.Weight}
              onChange={(e) => onChange('Weight', Number(e.target.value))}
              className={inputClass}
            />
            {errors.Weight && <p className="text-xs text-rose-600 mt-1">{errors.Weight}</p>}
          </div>
        </div>
      </fieldset>

      {/* Section B: Family History & Eating Habits */}
      <fieldset className="border border-slate-200 rounded-xl p-5 bg-white space-y-4">
        <legend className="px-2 text-sm font-bold text-slate-900 flex items-center gap-2">
          <span>B. Family History &amp; Eating Habits</span>
          {isLifestyleExcluded && <Badge variant="amber">Excluded in BMI-Only</Badge>}
        </legend>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="f-family" className="block text-xs font-semibold text-slate-700 mb-1">
              Family History Overweight{' '}
              <Tooltip text={FEATURE_TOOLTIPS.family_history_with_overweight} />
            </label>
            <select
              id="f-family"
              value={features.family_history_with_overweight}
              onChange={(e) =>
                onChange('family_history_with_overweight', e.target.value as 'yes' | 'no')
              }
              className={inputClass}
            >
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>

          <div>
            <label htmlFor="f-FAVC" className="block text-xs font-semibold text-slate-700 mb-1">
              High-Caloric Food (FAVC) <Tooltip text={FEATURE_TOOLTIPS.FAVC} />
            </label>
            <select
              id="f-FAVC"
              value={features.FAVC}
              onChange={(e) => onChange('FAVC', e.target.value as 'yes' | 'no')}
              className={inputClass}
            >
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <label htmlFor="f-FCVC">
                Vegetables (FCVC) <Tooltip text={FEATURE_TOOLTIPS.FCVC} />
              </label>
              <span className="font-mono text-teal-700">{features.FCVC} / 3</span>
            </div>
            <input
              id="f-FCVC"
              type="range"
              min={1}
              max={3}
              step={0.1}
              value={features.FCVC}
              onChange={(e) => onChange('FCVC', Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <label htmlFor="f-NCP">
                Main Meals (NCP) <Tooltip text={FEATURE_TOOLTIPS.NCP} />
              </label>
              <span className="font-mono text-teal-700">{features.NCP}</span>
            </div>
            <input
              id="f-NCP"
              type="range"
              min={1}
              max={6}
              step={0.5}
              value={features.NCP}
              onChange={(e) => onChange('NCP', Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="f-CAEC" className="block text-xs font-semibold text-slate-700 mb-1">
              Food Between Meals (CAEC) <Tooltip text={FEATURE_TOOLTIPS.CAEC} />
            </label>
            <select
              id="f-CAEC"
              value={features.CAEC}
              onChange={(e) => onChange('CAEC', e.target.value as V2FeaturesInput['CAEC'])}
              className={inputClass}
            >
              <option value="no">No</option>
              <option value="Sometimes">Sometimes</option>
              <option value="Frequently">Frequently</option>
              <option value="Always">Always</option>
            </select>
          </div>

          <div>
            <label htmlFor="f-SMOKE" className="block text-xs font-semibold text-slate-700 mb-1">
              Smoking (SMOKE) <Tooltip text={FEATURE_TOOLTIPS.SMOKE} />
            </label>
            <select
              id="f-SMOKE"
              value={features.SMOKE}
              onChange={(e) => onChange('SMOKE', e.target.value as 'yes' | 'no')}
              className={inputClass}
            >
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </div>
        </div>
      </fieldset>

      {/* Section C: Physical Activity & Lifestyle */}
      <fieldset className="border border-slate-200 rounded-xl p-5 bg-white space-y-4">
        <legend className="px-2 text-sm font-bold text-slate-900 flex items-center gap-2">
          <span>C. Water, Activity &amp; Lifestyle</span>
          {isLifestyleExcluded && <Badge variant="amber">Excluded in BMI-Only</Badge>}
        </legend>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <label htmlFor="f-CH2O">
                Daily Water (CH2O) <Tooltip text={FEATURE_TOOLTIPS.CH2O} />
              </label>
              <span className="font-mono text-teal-700">{features.CH2O} / 3</span>
            </div>
            <input
              id="f-CH2O"
              type="range"
              min={1}
              max={3}
              step={0.1}
              value={features.CH2O}
              onChange={(e) => onChange('CH2O', Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="f-SCC" className="block text-xs font-semibold text-slate-700 mb-1">
              Calorie Monitoring (SCC) <Tooltip text={FEATURE_TOOLTIPS.SCC} />
            </label>
            <select
              id="f-SCC"
              value={features.SCC}
              onChange={(e) => onChange('SCC', e.target.value as 'yes' | 'no')}
              className={inputClass}
            >
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <label htmlFor="f-FAF">
                Physical Activity (FAF) <Tooltip text={FEATURE_TOOLTIPS.FAF} />
              </label>
              <span className="font-mono text-teal-700">{features.FAF} / 3</span>
            </div>
            <input
              id="f-FAF"
              type="range"
              min={0}
              max={3}
              step={0.1}
              value={features.FAF}
              onChange={(e) => onChange('FAF', Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <label htmlFor="f-TUE">
                Tech Use Time (TUE) <Tooltip text={FEATURE_TOOLTIPS.TUE} />
              </label>
              <span className="font-mono text-teal-700">{features.TUE} / 2</span>
            </div>
            <input
              id="f-TUE"
              type="range"
              min={0}
              max={2}
              step={0.1}
              value={features.TUE}
              onChange={(e) => onChange('TUE', Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="f-CALC" className="block text-xs font-semibold text-slate-700 mb-1">
              Alcohol (CALC) <Tooltip text={FEATURE_TOOLTIPS.CALC} />
            </label>
            <select
              id="f-CALC"
              value={features.CALC}
              onChange={(e) => onChange('CALC', e.target.value as V2FeaturesInput['CALC'])}
              className={inputClass}
            >
              <option value="no">No</option>
              <option value="Sometimes">Sometimes</option>
              <option value="Frequently">Frequently</option>
              <option value="Always">Always</option>
            </select>
          </div>

          <div>
            <label htmlFor="f-MTRANS" className="block text-xs font-semibold text-slate-700 mb-1">
              Transportation (MTRANS) <Tooltip text={FEATURE_TOOLTIPS.MTRANS} />
            </label>
            <select
              id="f-MTRANS"
              value={features.MTRANS}
              onChange={(e) => onChange('MTRANS', e.target.value as V2FeaturesInput['MTRANS'])}
              className={inputClass}
            >
              <option value="Public_Transportation">Public Transportation</option>
              <option value="Automobile">Automobile</option>
              <option value="Walking">Walking</option>
              <option value="Bike">Bike</option>
              <option value="Motorbike">Motorbike</option>
            </select>
          </div>
        </div>
      </fieldset>
    </div>
  );
}
