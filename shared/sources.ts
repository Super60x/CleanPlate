export interface OfficialSource {
  id: string;
  authority: string;
  topic: string;
  url: string;
}

export const OFFICIAL_SOURCES: OfficialSource[] = [
  {
    id: 'fda-allergens',
    authority: 'FDA',
    topic: 'Major Food Allergens (Top 9) Labeling & Guidance',
    url: 'https://www.fda.gov/food/food-labeling-nutrition/food-allergies',
  },
  {
    id: 'fda-mercury-fish',
    authority: 'FDA',
    topic: 'Advice About Eating Fish & Mercury Levels During Pregnancy',
    url: 'https://www.fda.gov/food/consumers/advice-about-eating-fish',
  },
  {
    id: 'eu-1169-2011',
    authority: 'EU 1169/2011',
    topic: 'EU Regulation No 1169/2011 — 14 Mandatory Food Allergens',
    url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011R1169',
  },
  {
    id: 'nhs-pregnancy',
    authority: 'NHS',
    topic: 'Foods to Avoid in Pregnancy (Soft Cheeses, Raw Foods, Caffeine)',
    url: 'https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/',
  },
  {
    id: 'nhs-period-nutrition',
    authority: 'NHS',
    topic: 'Menstrual Cycle Nutrition, Hydration & Bloating Guidance',
    url: 'https://www.nhs.uk/conditions/period-pain/',
  },
  {
    id: 'cdc-pregnancy-listeria',
    authority: 'CDC',
    topic: 'Preventing Listeria & Foodborne Illness During Pregnancy',
    url: 'https://www.cdc.gov/listeria/prevention/index.html',
  },
  {
    id: 'acog-pregnancy',
    authority: 'ACOG',
    topic: 'Nutrition During Pregnancy, Caffeine & Seafood Safety',
    url: 'https://www.acog.org/womens-health/faqs/nutrition-during-pregnancy',
  },
  {
    id: 'ada-nutrition',
    authority: 'ADA',
    topic: 'American Diabetes Association — Balanced Blood Sugar & Glycemic Guidance',
    url: 'https://diabetes.org/food-nutrition/eating-healthy',
  },
  {
    id: 'nih-ods-nutrients',
    authority: 'NIH',
    topic: 'NIH Office of Dietary Supplements — Iron, Magnesium & Omega-3 Fact Sheets',
    url: 'https://ods.od.nih.gov/factsheets/list-all/',
  },
];
