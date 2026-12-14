/* Check-in+ · health history and family history lists (SAMPLE for the prototype)
 *
 * Patients choose conditions and surgeries from these lists instead of typing:
 * plain-language names first, with medical names as "also called" so either works
 * in search. This is a small illustrative subset, not a clinical reference.
 * A real system would use the standard problem-list vocabulary the clinic's
 * record system already uses (for example SNOMED CT).
 */
window.CHECKIN = window.CHECKIN || {};

CHECKIN.vocab = {
  note: 'Sample list for this prototype',

  conditions: [
    { id: 'afib', name: 'Atrial fibrillation', aka: ['AFib', 'Irregular heartbeat'] },
    { id: 'alzheimers', name: 'Alzheimer’s disease or dementia', aka: ['Dementia', 'Memory loss'] },
    { id: 'anxiety', name: 'Anxiety', aka: [] },
    { id: 'arthritis', name: 'Osteoarthritis', aka: ['Arthritis', 'Joint pain'] },
    { id: 'asthma', name: 'Asthma', aka: [] },
    { id: 'cancer_breast', name: 'Breast cancer', aka: ['Cancer'] },
    { id: 'cancer_colon', name: 'Colon cancer', aka: ['Colorectal cancer', 'Cancer'] },
    { id: 'cancer_lung', name: 'Lung cancer', aka: ['Cancer'] },
    { id: 'cancer_prostate', name: 'Prostate cancer', aka: ['Cancer'] },
    { id: 'cancer_skin', name: 'Skin cancer', aka: ['Melanoma', 'Cancer'] },
    { id: 'ckd', name: 'Kidney disease', aka: ['Chronic kidney disease', 'CKD'] },
    { id: 'copd', name: 'COPD', aka: ['Emphysema', 'Chronic bronchitis'] },
    { id: 'depression', name: 'Depression', aka: [] },
    { id: 'diabetes1', name: 'Type 1 diabetes', aka: ['Diabetes'] },
    { id: 'diabetes2', name: 'Type 2 diabetes', aka: ['Diabetes'] },
    { id: 'epilepsy', name: 'Seizures or epilepsy', aka: ['Epilepsy'] },
    { id: 'gerd', name: 'Acid reflux', aka: ['GERD', 'Heartburn'] },
    { id: 'glaucoma', name: 'Glaucoma', aka: [] },
    { id: 'heartattack', name: 'Heart attack', aka: ['Myocardial infarction'] },
    { id: 'heartdisease', name: 'Heart disease', aka: ['Coronary artery disease', 'CAD'] },
    { id: 'heartfailure', name: 'Heart failure', aka: ['Congestive heart failure', 'CHF'] },
    { id: 'highbp', name: 'High blood pressure', aka: ['Hypertension'] },
    { id: 'highchol', name: 'High cholesterol', aka: ['Hyperlipidemia'] },
    { id: 'hypothyroid', name: 'Underactive thyroid', aka: ['Hypothyroidism', 'Thyroid'] },
    { id: 'migraine', name: 'Migraine', aka: ['Headaches'] },
    { id: 'osteoporosis', name: 'Osteoporosis', aka: ['Bone loss'] },
    { id: 'parkinsons', name: 'Parkinson’s disease', aka: [] },
    { id: 'sleepapnea', name: 'Sleep apnea', aka: [] },
    { id: 'stroke', name: 'Stroke', aka: ['TIA', 'Mini-stroke'] },
    { id: 'tremor', name: 'Essential tremor', aka: ['Tremor', 'Shaking hands'] },
  ],

  surgeries: [
    { id: 'appendix', name: 'Appendix removal', aka: ['Appendectomy'] },
    { id: 'bypass', name: 'Heart bypass surgery', aka: ['CABG'] },
    { id: 'carpal', name: 'Carpal tunnel release', aka: ['Carpal tunnel surgery', 'Wrist surgery'], side: true },
    { id: 'cataract', name: 'Cataract surgery', aka: ['Eye surgery'], side: true },
    { id: 'csection', name: 'C-section', aka: ['Cesarean'] },
    { id: 'gallbladder', name: 'Gallbladder removal', aka: ['Cholecystectomy'] },
    { id: 'hernia', name: 'Hernia repair', aka: [] },
    { id: 'hip', name: 'Hip replacement', aka: ['Hip surgery'], side: true },
    { id: 'hysterectomy', name: 'Hysterectomy', aka: ['Uterus removal'] },
    { id: 'knee', name: 'Knee replacement', aka: ['Knee surgery'], side: true },
    { id: 'rotator', name: 'Rotator cuff repair', aka: ['Shoulder surgery'], side: true },
    { id: 'spine', name: 'Back or spine surgery', aka: ['Spinal fusion', 'Back surgery'] },
    { id: 'stent', name: 'Heart stent', aka: ['Angioplasty'] },
    { id: 'tonsils', name: 'Tonsil removal', aka: ['Tonsillectomy'] },
  ],

  /* Allergies: common medicine, material and food allergies */
  allergens: [
    { id: 'amoxicillin', name: 'Amoxicillin', aka: ['Penicillin-type antibiotic'] },
    { id: 'aspirin', name: 'Aspirin', aka: [] },
    { id: 'codeine', name: 'Codeine', aka: ['Opioids'] },
    { id: 'contrast', name: 'Contrast dye', aka: ['Iodine', 'X-ray dye'] },
    { id: 'eggs', name: 'Eggs', aka: [] },
    { id: 'ibuprofen', name: 'Ibuprofen', aka: ['Advil', 'Motrin', 'NSAIDs'] },
    { id: 'latex', name: 'Latex', aka: ['Rubber gloves'] },
    { id: 'milk', name: 'Milk', aka: ['Dairy'] },
    { id: 'peanuts', name: 'Peanuts', aka: [] },
    { id: 'penicillin', name: 'Penicillin', aka: [] },
    { id: 'pollen', name: 'Pollen', aka: ['Hay fever', 'Seasonal allergies'] },
    { id: 'shellfish', name: 'Shellfish', aka: ['Shrimp', 'Crab'] },
    { id: 'stings', name: 'Insect stings', aka: ['Bee stings', 'Wasp stings'] },
    { id: 'sulfa', name: 'Sulfa drugs', aka: ['Bactrim', 'Sulfamethoxazole'] },
    { id: 'tape', name: 'Medical tape', aka: ['Adhesive', 'Bandages'] },
    { id: 'treenuts', name: 'Tree nuts', aka: ['Almonds', 'Walnuts', 'Cashews'] },
  ],
  reactions: ['Rash or hives', 'Swelling', 'Trouble breathing', 'Upset stomach', 'Not sure'],

  sides: ['Left', 'Right', 'Both'],
  when: ['This year', '1–5 years ago', '5–10 years ago', 'More than 10 years ago', 'Not sure'],
  hospitalReasons: ['Surgery', 'Heart problem', 'Breathing problem', 'Infection', 'Injury or accident', 'Childbirth', 'Mental health', 'Something else'],

  /* Family history: the conditions most family-history forms ask about, as chips.
     Anything else can be searched from the conditions list. */
  familyCommon: ['heartdisease', 'heartattack', 'highbp', 'highchol', 'stroke', 'diabetes2', 'cancer_breast', 'cancer_colon', 'alzheimers', 'depression'],
  relatives: [
    { fid: 'family.mother', label: 'Mother' },
    { fid: 'family.father', label: 'Father' },
    { fid: 'family.siblings', label: 'Brothers or sisters' },
  ],
  tobacco: ['Never', 'Used to', 'Yes, now'],
  quit: ['Less than a year ago', '1–5 years ago', '5–10 years ago', 'More than 10 years ago'],
  alcohol: ['None', 'Weekends only', 'A few days a week', 'Most days', 'I’d rather not say'],
};
