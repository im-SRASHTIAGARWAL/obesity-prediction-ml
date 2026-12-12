from app.schemas import HealthInsight, PredictionRequest

CATEGORY_LABELS = {
    "Insufficient_Weight": "Insufficient Weight",
    "Normal_Weight": "Normal Weight",
    "Overweight_Level_I": "Overweight Level I",
    "Overweight_Level_II": "Overweight Level II",
    "Obesity_Type_I": "Obesity Type I",
    "Obesity_Type_II": "Obesity Type II",
    "Obesity_Type_III": "Obesity Type III",
}

OBESE_CLASSES = {"Obesity_Type_I", "Obesity_Type_II", "Obesity_Type_III"}


def get_bmi_reference_band(bmi: float) -> str:
    if bmi < 18.5:
        return "Underweight (< 18.5)"
    if bmi < 25.0:
        return "Normal range (18.5 – 24.9)"
    if bmi < 30.0:
        return "Overweight range (25.0 – 29.9)"
    if bmi < 35.0:
        return "Obesity Class I range (30.0 – 34.9)"
    if bmi < 40.0:
        return "Obesity Class II range (35.0 – 39.9)"
    return "Obesity Class III range (>= 40.0)"


def generate_educational_insights(
    req: PredictionRequest, bmi: float, predicted_class: str
) -> list[HealthInsight]:
    insights: list[HealthInsight] = []

    # Physical Activity (FAF)
    if req.FAF >= 2.0:
        insights.append(
            HealthInsight(
                title="Active Lifestyle",
                category="Physical Activity",
                status="positive",
                message="Your reported physical activity frequency is high (2–3+ days/week scale). Regular movement supports metabolic health and weight management.",
            )
        )
    elif req.FAF >= 1.0:
        insights.append(
            HealthInsight(
                title="Moderate Physical Activity",
                category="Physical Activity",
                status="neutral",
                message="You report moderate physical activity. Gradually increasing weekly aerobic or resistance activity can further support energy balance.",
            )
        )
    else:
        insights.append(
            HealthInsight(
                title="Low Physical Activity",
                category="Physical Activity",
                status="attention",
                message="Your reported physical activity is low. Incorporating short daily walks or structured exercise sessions is commonly associated with healthier weight profiles.",
            )
        )

    # Vegetable Intake (FCVC)
    if req.FCVC >= 2.5:
        insights.append(
            HealthInsight(
                title="Strong Vegetable Intake",
                category="Nutrition",
                status="positive",
                message="Frequent vegetable consumption provides dietary fiber and micronutrients while supporting satiety.",
            )
        )
    elif req.FCVC < 2.0:
        insights.append(
            HealthInsight(
                title="Increase Vegetable Variety",
                category="Nutrition",
                status="attention",
                message="Your vegetable consumption frequency is on the lower end of the scale. Adding vegetables to main meals helps increase fiber and fullness.",
            )
        )

    # High-caloric food & snacking
    if req.FAVC == "yes" and req.CAEC in ("Frequently", "Always"):
        insights.append(
            HealthInsight(
                title="Calorie-Dense Foods & Snacking",
                category="Eating Habits",
                status="attention",
                message="Frequent high-caloric food intake combined with frequent between-meal snacking can significantly increase daily energy intake.",
            )
        )
    elif req.FAVC == "yes":
        insights.append(
            HealthInsight(
                title="High-Caloric Food Frequency",
                category="Eating Habits",
                status="neutral",
                message="You reported frequent consumption of high-caloric foods. Balancing portion sizes and pairing with whole foods can help manage overall calorie density.",
            )
        )

    # Hydration (CH2O)
    if req.CH2O >= 2.0:
        insights.append(
            HealthInsight(
                title="Good Daily Hydration",
                category="Hydration",
                status="positive",
                message="Maintaining adequate daily water intake supports digestion, energy levels, and can help distinguish thirst from hunger.",
            )
        )
    else:
        insights.append(
            HealthInsight(
                title="Hydration Opportunity",
                category="Hydration",
                status="attention",
                message="Your daily water consumption is on the lower side. Replacing sugary beverages with water is a practical, evidence-informed habit.",
            )
        )

    # Screen Time & Transport
    if req.TUE >= 1.5 and req.MTRANS in ("Automobile", "Public_Transportation"):
        insights.append(
            HealthInsight(
                title="Sedentary Routine",
                category="Lifestyle",
                status="attention",
                message="Higher daily screen time combined with motorized transport reduces incidental daily movement. Short movement breaks or active commuting can help.",
            )
        )
    elif req.MTRANS in ("Walking", "Bike"):
        insights.append(
            HealthInsight(
                title="Active Commuting",
                category="Lifestyle",
                status="positive",
                message=f"Using {req.MTRANS.lower()} as your primary mode of transportation adds valuable daily physical activity.",
            )
        )

    # BMI contextual note
    insights.append(
        HealthInsight(
            title="BMI & Model Context",
            category="Biometrics",
            status="neutral",
            message=f"Your calculated BMI is {bmi:.2f} kg/m² ({get_bmi_reference_band(bmi)}). The model predicted '{CATEGORY_LABELS.get(predicted_class, predicted_class)}' by weighing height, weight, and all 14 lifestyle and dietary factors together.",
        )
    )

    return insights
