from typing import Literal
from pydantic import BaseModel, Field


class PredictionRequest(BaseModel):
    Gender: Literal["Male", "Female"]
    Age: float = Field(..., ge=10, le=100, description="Age in years")
    Height: float = Field(..., ge=1.0, le=2.5, description="Height in meters")
    Weight: float = Field(..., ge=20.0, le=300.0, description="Weight in kilograms")
    family_history_with_overweight: Literal["yes", "no"]
    FAVC: Literal["yes", "no"]
    FCVC: float = Field(..., ge=1.0, le=3.0, description="Vegetable consumption frequency (1-3)")
    NCP: float = Field(..., ge=1.0, le=6.0, description="Number of main meals per day")
    CAEC: Literal["no", "Sometimes", "Frequently", "Always"]
    SMOKE: Literal["yes", "no"]
    CH2O: float = Field(..., ge=1.0, le=3.0, description="Daily water consumption (1-3)")
    SCC: Literal["yes", "no"]
    FAF: float = Field(..., ge=0.0, le=3.0, description="Physical activity frequency (0-3)")
    TUE: float = Field(..., ge=0.0, le=2.0, description="Technology use time (0-2)")
    CALC: Literal["no", "Sometimes", "Frequently", "Always"]
    MTRANS: Literal[
        "Public_Transportation",
        "Automobile",
        "Walking",
        "Motorbike",
        "Bike",
    ]


class ClassProbability(BaseModel):
    category: str
    label: str
    probability: float
    is_obese_group: bool


class HealthInsight(BaseModel):
    title: str
    category: str
    status: Literal["positive", "neutral", "attention"]
    message: str


class PredictionResponse(BaseModel):
    predicted_class: str
    predicted_label: str
    binary_classification: Literal["Obese", "Not Obese"]
    binary_explanation: str
    bmi: float
    bmi_reference_band: str
    confidence: float
    probabilities: list[ClassProbability]
    insights: list[HealthInsight]
    disclaimer: str
