import { createContext, useContext, useState, type ReactNode } from 'react';
import type {
  ModelId,
  ModelMode,
  V2ExplainResponse,
  V2FeaturesInput,
  V2PredictResponse,
  V2SimulateResponse,
} from '../types/api';
import { DEFAULT_FEATURES } from '../utils/features';

interface AssessmentContextValue {
  features: V2FeaturesInput;
  setFeatures: (next: V2FeaturesInput) => void;
  updateFeature: <K extends keyof V2FeaturesInput>(key: K, value: V2FeaturesInput[K]) => void;
  modelMode: ModelMode;
  setModelMode: (mode: ModelMode) => void;
  explainModelId: ModelId;
  setExplainModelId: (id: ModelId) => void;
  prediction: V2PredictResponse | null;
  setPrediction: (p: V2PredictResponse | null) => void;
  explanation: V2ExplainResponse | null;
  setExplanation: (e: V2ExplainResponse | null) => void;
  simulation: V2SimulateResponse | null;
  setSimulation: (s: V2SimulateResponse | null) => void;
}

const AssessmentContext = createContext<AssessmentContextValue | null>(null);

export function AssessmentProvider({ children }: { children: ReactNode }) {
  const [features, setFeaturesState] = useState<V2FeaturesInput>(DEFAULT_FEATURES);
  const [modelMode, setModelModeState] = useState<ModelMode>('compare_all');
  const [explainModelId, setExplainModelId] = useState<ModelId>('full_feature');
  const [prediction, setPrediction] = useState<V2PredictResponse | null>(null);
  const [explanation, setExplanation] = useState<V2ExplainResponse | null>(null);
  const [simulation, setSimulation] = useState<V2SimulateResponse | null>(null);

  // Clear stale prediction/explanation/simulation whenever underlying inputs change
  const setFeatures = (next: V2FeaturesInput) => {
    setFeaturesState(next);
    setPrediction(null);
    setExplanation(null);
    setSimulation(null);
  };

  const updateFeature = <K extends keyof V2FeaturesInput>(key: K, value: V2FeaturesInput[K]) => {
    setFeaturesState((prev) => ({ ...prev, [key]: value }));
    setPrediction(null);
    setExplanation(null);
    setSimulation(null);
  };

  const setModelMode = (mode: ModelMode) => {
    setModelModeState(mode);
    if (mode !== 'compare_all') {
      setExplainModelId(mode);
    }
    setPrediction(null);
  };

  return (
    <AssessmentContext.Provider
      value={{
        features,
        setFeatures,
        updateFeature,
        modelMode,
        setModelMode,
        explainModelId,
        setExplainModelId,
        prediction,
        setPrediction,
        explanation,
        setExplanation,
        simulation,
        setSimulation,
      }}
    >
      {children}
    </AssessmentContext.Provider>
  );
}

export function useAssessment() {
  const ctx = useContext(AssessmentContext);
  if (!ctx) throw new Error('useAssessment must be used inside AssessmentProvider');
  return ctx;
}
