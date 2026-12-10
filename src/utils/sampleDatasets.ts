export interface SampleDatasetDescriptor {
  id: string;
  name: string;
  fileName: string;
  domain: string;
  summary: string;
  expectedParadigmHint: string;
  generateCsv: () => string;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateSaasChurnCsv(): string {
  const rand = seededRandom(4201);
  const headers = [
    'customer_id',
    'signup_date',
    'plan_tier',
    'billing_cycle',
    'tenure_months',
    'monthly_recurring_revenue',
    'active_seats',
    'weekly_active_ratio',
    'support_tickets_90d',
    'avg_ticket_resolution_hrs',
    'nps_score',
    'payment_failures_6m',
    'feedback_note',
    'churned',
  ];

  const plans = ['Starter', 'Growth', 'Scale', 'Enterprise'];
  const cycles = ['Monthly', 'Annual'];
  const notes = [
    'Smooth onboarding and strong analytics adoption across the revenue team.',
    'Reporting export speed slowed down after migrating quarterly datasets.',
    'Evaluating competitor pricing ahead of annual contract renewal.',
    'Support team resolved SSO configuration issue within two hours.',
    'Seat utilization dropped following department reorganization.',
    'Executive sponsor praised automated weekly KPI digests.',
  ];

  const rows: string[] = [headers.join(',')];
  const baseDate = new Date('2023-01-10').getTime();

  for (let i = 1; i <= 320; i++) {
    const planIdx = rand() < 0.35 ? 0 : rand() < 0.7 ? 1 : rand() < 0.9 ? 2 : 3;
    const plan = plans[planIdx];
    const cycle = planIdx >= 2 ? (rand() < 0.75 ? 'Annual' : 'Monthly') : rand() < 0.4 ? 'Annual' : 'Monthly';
    const tenure = Math.max(1, Math.round(rand() * 36));
    const baseMrr = [49, 199, 649, 1850][planIdx];
    const seats = Math.max(1, Math.round((planIdx + 1) * (2 + rand() * 8)));
    const mrr = Math.round(baseMrr * (0.85 + rand() * 0.6) + seats * 12);
    const weeklyRatio = Number(Math.min(1, Math.max(0.04, 0.25 + rand() * 0.72)).toFixed(3));
    const tickets = Math.floor(Math.pow(rand(), 2) * 14);
    const resHrs = rand() < 0.08 ? '' : Number((1.5 + rand() * 42 + tickets * 1.3).toFixed(1));
    const nps = rand() < 0.14 ? '' : Math.round(rand() * 10);
    const failures = rand() < 0.78 ? 0 : rand() < 0.93 ? 1 : Math.floor(2 + rand() * 3);
    const signup = new Date(baseDate + Math.floor(rand() * 750) * 86400000).toISOString().split('T')[0];

    const churnProb =
      0.06 +
      (cycle === 'Monthly' ? 0.16 : 0) +
      (weeklyRatio < 0.38 ? 0.28 : 0) +
      (tickets >= 6 ? 0.18 : 0) +
      (failures >= 1 ? 0.22 : 0) +
      (typeof nps === 'number' && nps <= 5 ? 0.14 : 0) -
      (tenure > 18 ? 0.1 : 0);
    const churned = rand() < Math.min(0.92, Math.max(0.03, churnProb)) ? 'Yes' : 'No';
    const note = rand() < 0.35 ? '' : `"${notes[Math.floor(rand() * notes.length)]}"`;

    rows.push(
      [
        `CUST-${String(10000 + i)}`,
        signup,
        plan,
        cycle,
        tenure,
        mrr,
        seats,
        weeklyRatio,
        tickets,
        resHrs,
        nps,
        failures,
        note,
        churned,
      ].join(',')
    );
  }
  // Inject 4 intentional duplicate rows to demonstrate duplicate detection
  rows.push(rows[12], rows[44], rows[108], rows[215]);
  return rows.join('\n');
}

function generateIndustrialTelemetryCsv(): string {
  const rand = seededRandom(8817);
  const headers = [
    'timestamp',
    'turbine_unit',
    'ambient_temp_c',
    'bearing_temp_c',
    'vibration_mm_s',
    'rpm',
    'oil_pressure_bar',
    'acoustic_db',
    'power_output_mw',
    'maintenance_hours_since_service',
    'anomaly_flag',
  ];

  const units = ['TURB-A1', 'TURB-A2', 'TURB-B1'];
  const rows: string[] = [headers.join(',')];
  const start = new Date('2026-01-01T00:00:00Z').getTime();

  for (let i = 0; i < 360; i++) {
    const ts = new Date(start + i * 3600 * 1000).toISOString().replace('.000Z', 'Z');
    const unit = units[i % units.length];
    const hourOfDay = i % 24;
    const seasonal = Math.sin((hourOfDay / 24) * Math.PI * 2);
    const ambient = Number((18 + seasonal * 6 + (rand() - 0.5) * 2.5).toFixed(2));
    const hrsSince = Math.round(120 + i * 1.4 + (i % 3) * 45);
    const isAnomaly = rand() < 0.045 || (i > 310 && rand() < 0.18);

    const bearingTemp = Number(
      (58 + ambient * 0.45 + hrsSince * 0.012 + (isAnomaly ? 18 + rand() * 14 : (rand() - 0.5) * 3)).toFixed(2)
    );
    const vibration = Number(
      (1.8 + hrsSince * 0.002 + (isAnomaly ? 4.2 + rand() * 3.8 : rand() * 0.9)).toFixed(3)
    );
    const rpm = Math.round(2985 + (rand() - 0.5) * 30 - (isAnomaly ? 140 * rand() : 0));
    const oilPressure =
      rand() < 0.06
        ? ''
        : Number((4.4 - (isAnomaly ? 1.1 + rand() * 0.6 : (rand() - 0.5) * 0.25)).toFixed(2));
    const acoustic = Number((74 + vibration * 2.4 + (rand() - 0.5) * 2).toFixed(1));
    const powerMw = Number(
      Math.max(12, 42.5 + seasonal * 3.1 - (isAnomaly ? 8.5 * rand() : (rand() - 0.5) * 1.4)).toFixed(2)
    );

    rows.push(
      [
        ts,
        unit,
        ambient,
        bearingTemp,
        vibration,
        rpm,
        oilPressure,
        acoustic,
        powerMw,
        hrsSince,
        isAnomaly ? 1 : 0,
      ].join(',')
    );
  }
  return rows.join('\n');
}

function generateRetailBasketSegmentationCsv(): string {
  const rand = seededRandom(5592);
  const headers = [
    'shopper_code',
    'region',
    'channel_preference',
    'orders_last_12m',
    'avg_order_value_usd',
    'total_annual_spend_usd',
    'days_since_last_order',
    'discount_redemption_rate',
    'return_rate',
    'categories_purchased',
    'loyalty_member',
    'email_open_rate',
  ];

  const regions = ['Northeast', 'Midwest', 'South', 'West', 'Pacific'];
  const channels = ['Mobile App', 'Web Desktop', 'In-Store', 'Omnichannel'];
  const rows: string[] = [headers.join(',')];

  for (let i = 1; i <= 280; i++) {
    // 4 latent behavioral personas (no explicit target column -> unsupervised / CLV regression)
    const persona = i % 4;
    const region = regions[Math.floor(rand() * regions.length)];
    const channel = channels[Math.floor(rand() * channels.length)];

    let orders = 4;
    let aov = 65;
    let recency = 40;
    let discountRate = 0.25;
    let returnRate = 0.08;
    let cats = 3;
    let loyalty = 'No';
    let emailOpen = 0.24;

    if (persona === 0) {
      // High-value VIP
      orders = Math.round(14 + rand() * 18);
      aov = Number((145 + rand() * 110).toFixed(2));
      recency = Math.round(2 + rand() * 18);
      discountRate = Number((0.05 + rand() * 0.15).toFixed(2));
      returnRate = Number((0.03 + rand() * 0.07).toFixed(2));
      cats = Math.round(5 + rand() * 5);
      loyalty = rand() < 0.9 ? 'Yes' : 'No';
      emailOpen = Number((0.45 + rand() * 0.4).toFixed(2));
    } else if (persona === 1) {
      // Deal hunters
      orders = Math.round(6 + rand() * 10);
      aov = Number((48 + rand() * 35).toFixed(2));
      recency = Math.round(15 + rand() * 45);
      discountRate = Number((0.62 + rand() * 0.35).toFixed(2));
      returnRate = Number((0.15 + rand() * 0.22).toFixed(2));
      cats = Math.round(2 + rand() * 4);
      loyalty = rand() < 0.55 ? 'Yes' : 'No';
      emailOpen = Number((0.35 + rand() * 0.35).toFixed(2));
    } else if (persona === 2) {
      // Dormant / At-risk
      orders = Math.round(1 + rand() * 4);
      aov = Number((55 + rand() * 50).toFixed(2));
      recency = Math.round(140 + rand() * 190);
      discountRate = Number((0.1 + rand() * 0.3).toFixed(2));
      returnRate = Number((0.05 + rand() * 0.18).toFixed(2));
      cats = Math.round(1 + rand() * 2);
      loyalty = rand() < 0.25 ? 'Yes' : 'No';
      emailOpen = Number((0.02 + rand() * 0.14).toFixed(2));
    } else {
      // Steady mid-tier
      orders = Math.round(5 + rand() * 8);
      aov = Number((80 + rand() * 55).toFixed(2));
      recency = Math.round(20 + rand() * 60);
      discountRate = Number((0.18 + rand() * 0.25).toFixed(2));
      returnRate = Number((0.06 + rand() * 0.1).toFixed(2));
      cats = Math.round(3 + rand() * 4);
      loyalty = rand() < 0.6 ? 'Yes' : 'No';
      emailOpen = Number((0.2 + rand() * 0.3).toFixed(2));
    }

    const totalSpend = Number((orders * aov * (0.94 + rand() * 0.12)).toFixed(2));
    const emailField = rand() < 0.09 ? '' : emailOpen;

    rows.push(
      [
        `SHP-${String(5000 + i)}`,
        region,
        channel,
        orders,
        aov,
        totalSpend,
        recency,
        discountRate,
        returnRate,
        cats,
        loyalty,
        emailField,
      ].join(',')
    );
  }
  return rows.join('\n');
}

export const SAMPLE_DATASETS: SampleDatasetDescriptor[] = [
  {
    id: 'saas-churn',
    name: 'B2B SaaS Subscription Churn',
    fileName: 'saas_subscription_churn.csv',
    domain: 'SaaS & Customer Retention',
    summary: '324 rows · 14 columns · Mixed tabular, text notes, missing NPS, duplicates, binary churn target',
    expectedParadigmHint: 'Imbalanced classification & retention drivers',
    generateCsv: generateSaasChurnCsv,
  },
  {
    id: 'industrial-telemetry',
    name: 'Turbine Sensor Time-Series Telemetry',
    fileName: 'turbine_sensor_telemetry.csv',
    domain: 'Industrial IoT & Predictive Maintenance',
    summary: '360 hourly rows · 11 columns · Temporal sensor readings, rare anomalies (4.5%), missing oil pressure',
    expectedParadigmHint: 'Time-series anomaly detection & forecasting',
    generateCsv: generateIndustrialTelemetryCsv,
  },
  {
    id: 'retail-segmentation',
    name: 'Omnichannel Retail Shopper Behavior',
    fileName: 'retail_shopper_behavior.csv',
    domain: 'Retail Analytics & CLV',
    summary: '280 rows · 12 columns · RFM behavioral metrics, correlated spend variables, no explicit label column',
    expectedParadigmHint: 'Unsupervised clustering & spend regression',
    generateCsv: generateRetailBasketSegmentationCsv,
  },
];
